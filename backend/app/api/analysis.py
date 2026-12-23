import os
import tempfile
import json
import ast
import re
import urllib.request
import urllib.error

from fastapi import APIRouter, UploadFile, File, Form, HTTPException

from app.services.resume_parser import extract_resume_text
from app.services.skill_matcher import analyze_skills

router = APIRouter(prefix="/api", tags=["Resume Analysis"])

MAX_FILE_SIZE = 10 * 1024 * 1024


def get_resume_text(content: bytes, extension: str) -> str:
    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=extension) as temp_file:
            temp_file.write(content)
            temp_path = temp_file.name

        return extract_resume_text(temp_path)
    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)


def clean_text(value):
    if value is None:
        return ""
    if isinstance(value, (dict, list)):
        return json.dumps(value, ensure_ascii=False)
    return str(value).strip()


def clean_records(value, fields, fallback_field):
    if isinstance(value, str):
        value = [{fallback_field: value}] if value.strip() else []

    if not isinstance(value, list):
        return []

    records = []

    for item in value:
        if not isinstance(item, dict):
            continue

        record = {field: clean_text(item.get(field, "")) for field in fields}

        if any(record.values()):
            records.append(record)

    return records


def call_ollama(prompt: str, num_predict: int = 1400):
    payload = json.dumps({
        "model": "llama3.2:3b",
            "keep_alive": "30m",
        "prompt": prompt,
        "stream": False,
        "format": "json",
        "options": {
            "temperature": 0.2,
            "num_predict": num_predict
        }
    }).encode("utf-8")

    request = urllib.request.Request(
        "http://127.0.0.1:11434/api/generate",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST"
    )

    with urllib.request.urlopen(request, timeout=180) as response:
        result = json.loads(response.read().decode("utf-8"))

    return json.loads(result.get("response", "{}"))




def extract_resume_facts(text: str) -> dict:
    """Recover contact information directly from the original resume."""
    facts = {}

    email = re.search(
        r'[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}',
        text
    )
    if email:
        facts["email"] = email.group(0)

    linkedin = re.search(
        r'(?:https?://)?(?:www\.)?linkedin\.com/in/[A-Za-z0-9_%/-]+',
        text,
        re.IGNORECASE
    )
    if linkedin:
        facts["linkedin"] = linkedin.group(0).rstrip("/")

    phone = re.search(
        r'(?<!\d)(?:\+91[\s-]?)?[6-9]\d{9}(?!\d)',
        text
    )
    if phone:
        facts["phone"] = phone.group(0).strip()

    ignored = {
        "resume", "curriculum vitae", "professional summary",
        "career objective", "education", "skills", "experience",
        "projects", "contact", "personal details"
    }

    for line in text.splitlines()[:15]:
        line = line.strip()
        if not line or line.lower() in ignored:
            continue
        if "@" in line or "linkedin" in line.lower():
            continue
        if re.search(r'\d{7,}', line):
            continue
        if re.search(r'https?://|www\.', line, re.IGNORECASE):
            continue

        words = line.split()
        if 2 <= len(words) <= 5 and all(
            re.fullmatch(r"[A-Za-z][A-Za-z.'-]*", word)
            for word in words
        ):
            facts["name"] = line
            break

    return facts


def normalize_skill_text(value: str) -> str:
    """Split skills even when the AI accidentally joins their names."""
    if not value:
        return ""

    skills = [
        "artificial intelligence", "machine learning",
        "deep learning", "data analysis", "power bi",
        "rest api", "node.js", "javascript", "typescript",
        "postgresql", "mongodb", "tensorflow", "pytorch",
        "tailwind", "fastapi", "django", "flask",
        "kubernetes", "docker", "github", "python",
        "pandas", "numpy", "mysql", "excel", "azure",
        "react", "html", "css", "java", "git",
        "sql", "aws", "rag", "llm", "nlp"
    ]

    # Already separated: preserve the individual entries.
    if re.search(r'[,;\n]', value):
        parts = [
            part.strip()
            for part in re.split(r'[,;\n]+', value)
            if part.strip()
        ]
        return ", ".join(parts)

    normalized = re.sub(r'[^a-z0-9]', '', value.lower())
    tokens = sorted(
        [(re.sub(r'[^a-z0-9]', '', skill), skill) for skill in skills],
        key=lambda item: len(item[0]),
        reverse=True
    )

    best = [None] * (len(normalized) + 1)
    best[0] = []

    for index in range(len(normalized)):
        if best[index] is None:
            continue

        for token, original in tokens:
            if normalized.startswith(token, index):
                end = index + len(token)
                candidate = best[index] + [original]
                if best[end] is None or len(candidate) < len(best[end]):
                    best[end] = candidate

    if best[len(normalized)]:
        return ", ".join(best[len(normalized)])

    return value.strip()


def normalize_education_records(records: list) -> list:
    """Correct common grade-field formatting mistakes."""
    for record in records:
        grade_type = record.get("gradeType", "").strip()
        grade = record.get("grade", "").strip()

        combined = (grade_type + " " + grade).strip()

        if re.search(r'cgpa|gpa', combined, re.IGNORECASE):
            record["gradeType"] = "CGPA"
            match = re.search(r'\d+(?:\.\d+)?(?:\s*/\s*\d+)?', grade or combined)
            if match:
                record["grade"] = match.group(0).replace(" ", "")
        elif "%" in combined or re.search(r'percentage', combined, re.IGNORECASE):
            record["gradeType"] = "Percentage"
            match = re.search(r'\d+(?:\.\d+)?\s*%', grade or combined)
            if match:
                record["grade"] = match.group(0).replace(" ", "")
        elif re.search(r'marks', combined, re.IGNORECASE):
            record["gradeType"] = "Marks"
        else:
            record["gradeType"] = ""

    return records

@router.post("/analyze")
async def analyze_resume(
    resume: UploadFile = File(...),
    job_description: str = Form(...)
):
    extension = os.path.splitext(resume.filename or "")[1].lower()

    if extension not in [".pdf", ".docx"]:
        raise HTTPException(status_code=400, detail="Only PDF and DOCX files are supported.")

    if not job_description.strip():
        raise HTTPException(status_code=400, detail="Job description cannot be empty.")

    content = await resume.read()

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File size must be 10 MB or less.")

    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        resume_text = get_resume_text(content, extension)
        result = analyze_skills(resume_text, job_description)

        return {
            "filename": resume.filename,
            "resume_text_length": len(resume_text),
            "analysis": result
        }

    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except Exception:
        raise HTTPException(status_code=500, detail="Unable to analyze this resume.")


@router.post("/ai-suggestions")
async def ai_suggestions(
    resume: UploadFile = File(...),
    job_description: str = Form(...)
):
    extension = os.path.splitext(resume.filename or "")[1].lower()

    if extension not in [".pdf", ".docx"]:
        raise HTTPException(status_code=400, detail="Only PDF and DOCX files are supported.")

    if not job_description.strip():
        raise HTTPException(status_code=400, detail="Job description cannot be empty.")

    content = await resume.read()

    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File size must be 10 MB or less.")

    try:
        resume_text = get_resume_text(content, extension)

        prompt = f"""
You are an experienced professional resume coach.

Analyze the candidate's resume against the job description.

RESUME:
{resume_text[:12000]}

JOB DESCRIPTION:
{job_description[:3000]}

Provide these sections:
1. RESUME STRENGTHS
2. IMPROVEMENT SUGGESTIONS - five practical improvements
3. MISSING SKILLS - do not tell the candidate to claim skills they do not have
4. BETTER RESUME BULLET POINTS - up to three, without invented achievements or numbers
5. INTERVIEW PREPARATION - five relevant questions

Keep the response clear, professional and useful for a fresher.
"""

        payload = json.dumps({
            "model": "llama3.2:3b",
            "keep_alive": "30m",
            "prompt": prompt,
            "stream": False,
            "options": {
                "temperature": 0.3,
                "num_predict": 850
            }
        }).encode("utf-8")

        request = urllib.request.Request(
            "http://127.0.0.1:11434/api/generate",
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST"
        )

        with urllib.request.urlopen(request, timeout=180) as response:
            result = json.loads(response.read().decode("utf-8"))

        return {"suggestions": result.get("response", "No suggestions generated.")}

    except urllib.error.URLError:
        raise HTTPException(status_code=503, detail="Cannot connect to Ollama. Please make sure Ollama is running.")
    except TimeoutError:
        raise HTTPException(status_code=504, detail="AI response timed out. Please try again.")
    except Exception:
        raise HTTPException(status_code=500, detail="Unable to generate AI suggestions.")



@router.post("/resume-draft")
async def generate_resume_draft(
    resume: UploadFile = File(...),
    job_description: str = Form(...)
):
    extension = os.path.splitext(resume.filename or "")[1].lower()

    if extension not in [".pdf", ".docx"]:
        raise HTTPException(status_code=400, detail="Only PDF and DOCX files are supported.")

    if not job_description.strip():
        raise HTTPException(status_code=400, detail="A job description is required.")

    content = await resume.read()

    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File size must be 10 MB or less.")

    try:
        resume_text = get_resume_text(content, extension)

        prompt = f"""
You are an expert professional resume writer and information extractor.

Create a truthful, job-targeted resume using ONLY information found in the
candidate's original resume.

STRICT RULES:
- Never invent names, contact details, qualifications, institutions, dates,
  marks, CGPA, employers, achievements, metrics or experience.
- Do not add skills merely because they appear in the job description.
- Improve grammar and professional wording without changing facts.
- Extract EVERY education entry separately, including SSLC, PUC and degree.
- Never combine two education qualifications into one record.
- qualification must contain only the course or qualification name.
- institution must contain only the actual school or college name.
- board must contain only the university or education board name.
- specialization must contain only the branch or stream.
- year must contain only the passing year or study period.
- gradeType must be CGPA, Percentage, Marks or empty.
- grade must contain only the actual score, preserving its original value.
- Never copy qualification into institution or institution into board.
- Never put marks, CGPA or percentages inside institution or board.
- Extract EVERY project separately.
- Extract ALL work experience entries from the original resume.
- Include internships, industrial training, employment, freelance work and professional roles.
- For each experience, preserve job title, company name, location, dates and responsibilities.
- Format experience as readable text with separate entries and line breaks.
- Do not confuse academic projects with employment experience.
- Never invent work experience or achievements.
- If the original resume contains no work experience or internships, return an empty string.
- Preserve all original education details, marks, boards and passing years.
- Include SSLC, secondary school and higher secondary education if present.
- Return skills as separate names divided by commas, for example: Python, Git, React.
- Never join different skill names together.
- If information is missing, use an empty string.
- Return ONLY valid JSON. No Markdown or explanations.

Return exactly this JSON structure:

{{
  "name": "",
  "title": "",
  "email": "",
  "phone": "",
  "location": "",
  "linkedin": "",
  "summary": "",
  "skills": "",
  "experience": "",
  "education": [
    {{
      "qualification": "",
      "institution": "",
      "board": "",
      "specialization": "",
      "year": "",
      "gradeType": "",
      "grade": "",
      "details": ""
    }}
  ],
  "projects": [
    {{
      "title": "",
      "technologies": "",
      "description": "",
      "contribution": "",
      "link": ""
    }}
  ]
}}

For gradeType, use only CGPA, Percentage, Marks, or an empty string.
Do not create empty education or project entries if the resume contains none.

RESUME:
{resume_text[:12000]}

TARGET JOB DESCRIPTION:
{job_description[:3000]}
"""

        payload = json.dumps({
            "model": "llama3.2:3b",
            "keep_alive": "30m",
            "prompt": prompt,
            "stream": False,
            "format": "json",
            "options": {
                "temperature": 0.1,
                "num_predict": 2200
            }
        }).encode("utf-8")

        request = urllib.request.Request(
            "http://127.0.0.1:11434/api/generate",
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST"
        )

        with urllib.request.urlopen(request, timeout=180) as response:
            result = json.loads(response.read().decode("utf-8"))

        draft = json.loads(result.get("response", "{}"))

        if not isinstance(draft, dict):
            raise json.JSONDecodeError("AI response must be a JSON object", "", 0)

        def clean_records(value, fields, legacy_field):
            if isinstance(value, str):
                value = [{legacy_field: value}] if value.strip() else []

            if isinstance(value, dict):
                value = [value]

            if not isinstance(value, list):
                return []

            records = []

            for item in value:
                if not isinstance(item, dict):
                    continue

                record = {
                    field: str(item.get(field, "") or "").strip()
                    for field in fields
                }

                if any(record.values()):
                    records.append(record)

            return records

        allowed_fields = [
            "name", "title", "email", "phone", "location",
            "linkedin", "summary", "skills", "experience"
        ]

        def format_experience(value):
            if isinstance(value, str):
                raw = value.strip()

                if raw.startswith("[") or raw.startswith("{"):
                    try:
                        value = json.loads(raw)
                    except json.JSONDecodeError:
                        try:
                            value = ast.literal_eval(raw)
                        except (ValueError, SyntaxError):
                            return raw
                else:
                    return raw

            if isinstance(value, dict):
                value = [value]

            if not isinstance(value, list):
                return str(value or "").strip()

            entries = []

            for item in value:
                if isinstance(item, str):
                    if item.strip():
                        entries.append(item.strip())
                    continue

                if not isinstance(item, dict):
                    continue

                title = item.get("title") or item.get("job_title") or item.get("position") or ""
                company = item.get("company") or item.get("employer") or ""
                location = item.get("location") or ""
                dates = item.get("dates") or item.get("duration") or ""

                heading = " — ".join(
                    str(x).strip() for x in [title, company] if x
                )
                metadata = " | ".join(
                    str(x).strip() for x in [location, dates] if x
                )

                responsibilities = (
                    item.get("responsibilities")
                    or item.get("description")
                    or ""
                )

                if isinstance(responsibilities, list):
                    responsibilities = "\n".join(
                        str(x) for x in responsibilities
                    )

                block = heading

                if metadata:
                    block += ("\n" if block else "") + metadata

                if responsibilities:
                    block += ("\n" if block else "") + str(
                        responsibilities
                    ).strip()

                if block.strip():
                    entries.append(block.strip())

            return "\n\n".join(
                f"{index}. {entry}"
                for index, entry in enumerate(entries, start=1)
            )
        cleaned_draft = {
            field: str(draft.get(field, "") or "")
            for field in allowed_fields
        }
        cleaned_draft["experience"] = format_experience(
            draft.get("experience", "")
        )

        # Recover missing contact details from the original resume text.
        extracted_facts = extract_resume_facts(resume_text)
        for field, value in extracted_facts.items():
            if not cleaned_draft.get(field):
                cleaned_draft[field] = value

        # Correct joined skill names and malformed education grades.
        cleaned_draft["skills"] = normalize_skill_text(
            cleaned_draft.get("skills", "")
        )
        cleaned_draft["education"] = clean_records(
            draft.get("education", []),
            [
                "qualification", "institution", "board",
                "specialization", "year", "gradeType",
                "grade", "details"
            ],
            "details"
        )

        cleaned_draft["education"] = normalize_education_records(
            cleaned_draft["education"]
        )
        cleaned_draft["projects"] = clean_records(
            draft.get("projects", []),
            [
                "title", "technologies", "description",
                "contribution", "link"
            ],
            "description"
        )

        return {
            "draft": cleaned_draft,
            "source_filename": resume.filename,
            "message": "AI resume draft generated. Review every section before downloading."
        }

    except json.JSONDecodeError:
        raise HTTPException(
            status_code=502,
            detail="The AI returned an invalid resume draft. Please try again."
        )
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except urllib.error.URLError:
        raise HTTPException(
            status_code=503,
            detail="Cannot connect to Ollama. Please make sure Ollama is running."
        )
    except TimeoutError:
        raise HTTPException(
            status_code=504,
            detail="Resume generation timed out. Please try again."
        )
    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Unable to generate the resume draft."
        )









