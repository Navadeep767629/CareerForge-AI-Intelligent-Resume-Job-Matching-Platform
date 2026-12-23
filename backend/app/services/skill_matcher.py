
import re

SKILLS = [
    "python", "java", "javascript", "typescript", "react",
    "node.js", "fastapi", "django", "flask", "sql",
    "mysql", "postgresql", "mongodb", "machine learning",
    "deep learning", "artificial intelligence", "rag",
    "llm", "nlp", "pandas", "numpy", "tensorflow",
    "pytorch", "docker", "kubernetes", "aws", "azure",
    "git", "github", "html", "css", "tailwind",
    "rest api", "data analysis", "power bi", "excel"
]


def find_skills(text: str) -> list[str]:
    text = text.lower()
    found = []

    for skill in SKILLS:
        pattern = r"(?<!\w)" + re.escape(skill) + r"(?!\w)"

        if re.search(pattern, text):
            found.append(skill)

    return found


def analyze_skills(resume_text: str, job_description: str) -> dict:
    resume_skills = set(find_skills(resume_text))
    required_skills = set(find_skills(job_description))

    matched = sorted(resume_skills & required_skills)
    missing = sorted(required_skills - resume_skills)

    if required_skills:
        score = round(len(matched) / len(required_skills) * 100)
    else:
        score = 0

    return {
        "score": score,
        "resume_skills": sorted(resume_skills),
        "required_skills": sorted(required_skills),
        "matched_skills": matched,
        "missing_skills": missing
    }
