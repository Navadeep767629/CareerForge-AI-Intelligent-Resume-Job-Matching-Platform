import { useEffect, useState } from "react";
import {
  FileText, Download, User, BriefcaseBusiness, GraduationCap,
  Code2, FolderKanban, Sparkles, Eye, LoaderCircle,
  RefreshCw, AlertCircle, CheckCircle2, Plus, Trash2, Save, FolderOpen
} from "lucide-react";
import { loadResumeContext } from "./resumeStorage";
import type { SavedResumeContext } from "./resumeStorage";
import { getAnalysisHistory } from "./analysisHistory";

interface EducationRecord {
  qualification: string;
  institution: string;
  board: string;
  specialization: string;
  year: string;
  gradeType: string;
  grade: string;
  details: string;
}

interface ProjectRecord {
  title: string;
  technologies: string;
  description: string;
  contribution: string;
  link: string;
}

interface ResumeForm {
  name: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  dateOfBirth: string;
  placeOfBirth: string;
  nationality: string;
  languages: string;
  hobbies: string;
  summary: string;
  skills: string;
  experience: string;
}

const emptyForm: ResumeForm = {
  name: "", title: "", email: "", phone: "",
  location: "", linkedin: "",
  dateOfBirth: "", placeOfBirth: "", nationality: "",
  languages: "", hobbies: "", summary: "",
  skills: "", experience: ""
};

const newEducation = (): EducationRecord => ({
  qualification: "", institution: "", board: "",
  specialization: "", year: "", gradeType: "CGPA",
  grade: "", details: ""
});

const newProject = (): ProjectRecord => ({
  title: "", technologies: "", description: "",
  contribution: "", link: ""
});

function normalizeEducation(item: unknown): EducationRecord {
  const record = item && typeof item === "object"
    ? item as Record<string, unknown>
    : {};

  const value = (key: string) =>
    typeof record[key] === "string" ? record[key] as string : "";

  return {
    qualification: value("qualification"),
    institution: value("institution"),
    board: value("board"),
    specialization: value("specialization"),
    year: value("year"),
    gradeType: value("gradeType") || "CGPA",
    grade: value("grade"),
    details: value("details")
  };
}

function normalizeProject(item: unknown): ProjectRecord {
  const record = item && typeof item === "object"
    ? item as Record<string, unknown>
    : {};

  const value = (key: string) =>
    typeof record[key] === "string" ? record[key] as string : "";

  return {
    title: value("title"),
    technologies: value("technologies"),
    description: value("description"),
    contribution: value("contribution"),
    link: value("link")
  };
}

interface SavedResumeDraft {
  id: string;
  name: string;
  savedAt: string;
  form: ResumeForm;
  education: EducationRecord[];
  projects: ProjectRecord[];
}

const DRAFT_STORAGE_KEY = "careerpilot_resume_drafts";
const WORKING_DRAFT_KEY = "careerpilot_working_resume";

export default function ResumeBuilder() {
  const [form, setForm] = useState<ResumeForm>(emptyForm);
  const [education, setEducation] = useState<EducationRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [resumeContext, setResumeContext] = useState<SavedResumeContext | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [generated, setGenerated] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [savedDrafts, setSavedDrafts] = useState<SavedResumeDraft[]>([]);
  const [selectedDraftId, setSelectedDraftId] = useState("");
  const [autoSaveStatus, setAutoSaveStatus] = useState("Auto-save is ready");
  const [lastAutoSaved, setLastAutoSaved] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setSavedDrafts(parsed);
        }
      }

      const working = localStorage.getItem(WORKING_DRAFT_KEY);
      if (working) {
        const parsed = JSON.parse(working);

        if (parsed && parsed.form && typeof parsed.form === "object") {
          setForm({ ...emptyForm, ...parsed.form });
          setEducation(Array.isArray(parsed.education) ? parsed.education : []);
          setProjects(Array.isArray(parsed.projects) ? parsed.projects : []);
          setGenerated(true);
          setLastAutoSaved(parsed.savedAt || "");
          setAutoSaveStatus("Restored your previous working draft");
        }
      }
    } catch {
      setNotice("Saved drafts could not be loaded from this browser.");
    }
  }, []);

  // Automatically save the working resume after the user stops editing.
  useEffect(() => {
    if (!generated) return;

    setAutoSaveStatus("Saving changes...");

    const timer = window.setTimeout(() => {
      try {
        const workingDraft = {
          form,
          education,
          projects,
          savedAt: new Date().toISOString()
        };

        localStorage.setItem(
          WORKING_DRAFT_KEY,
          JSON.stringify(workingDraft)
        );

        setLastAutoSaved(workingDraft.savedAt);
        setAutoSaveStatus("All changes saved automatically");
      } catch {
        setAutoSaveStatus("Auto-save failed. Please use Save Draft.");
      }
    }, 800);

    return () => window.clearTimeout(timer);
  }, [form, education, projects, generated]);

  function update(field: keyof ResumeForm, value: string) {
    setForm(previous => ({ ...previous, [field]: value }));
  }

  function updateEducation(index: number, field: keyof EducationRecord, value: string) {
    setEducation(previous => previous.map((item, i) =>
      i === index ? { ...item, [field]: value } : item
    ));
  }

  function updateProject(index: number, field: keyof ProjectRecord, value: string) {
    setProjects(previous => previous.map((item, i) =>
      i === index ? { ...item, [field]: value } : item
    ));
  }

  function addEducation() {
    setEducation(previous => [...previous, newEducation()]);
  }

  function addProject() {
    setProjects(previous => [...previous, newProject()]);
  }

  async function generateDraft(context: SavedResumeContext) {
    setLoading(true);
    setError("");
    setNotice("");

    const formData = new FormData();
    formData.append("resume", context.file);
    formData.append("job_description", context.jobDescription);

    try {
      const response = await fetch("http://127.0.0.1:8000/api/resume-draft", {
        method: "POST",
        body: formData
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to generate your resume.");
      }

      const draft = data.draft || {};
      const history = getAnalysisHistory();
      const jobText = context.jobDescription.toLowerCase();

      const splitSkills = (value: unknown): string[] => {
        if (Array.isArray(value)) {
          return value.filter((item): item is string => typeof item === "string");
        }
        return typeof value === "string"
          ? value.split(/[,;\n]/).map(item => item.trim()).filter(Boolean)
          : [];
      };

      const previousProfileSkills = history.flatMap(item => [
        ...item.matchedSkills,
        ...item.resumeSkills
      ]);

      const allCandidateSkills = Array.from(new Set([
        ...splitSkills(draft.skills),
        ...previousProfileSkills
      ]));

      const relevantSkills = allCandidateSkills.filter(skill =>
        jobText.includes(skill.toLowerCase())
      );

      const finalSkills = relevantSkills.length > 0
        ? relevantSkills
        : allCandidateSkills.slice(0, 12);

      const educationForSummary = Array.isArray(draft.education)
        ? draft.education
        : [];

      const educationSummaryText = educationForSummary
        .map((item: Partial<EducationRecord>) =>
          `${item.qualification || ""} ${item.specialization || ""} ${item.details || ""}`
        )
        .join(" ")
        .toLowerCase();

      const isCoreRole = /\b(core|electronics|electrical|embedded|vlsi|circuit|telecom|communication|hardware|instrumentation)\b/i.test(jobText);

      const isEceGraduate = /\b(ece|electronics and communication|electronics|electrical and electronics)\b/i.test(educationSummaryText);

      const targetRole = typeof draft.title === "string" && draft.title.trim()
        ? draft.title.trim()
        : "the target role";

      const skillPhrase = finalSkills.slice(0, 5).join(", ");

      let tailoredSummary = "";

      if (isCoreRole && isEceGraduate) {
        tailoredSummary = `Recent Electronics and Communication Engineering (ECE) graduate seeking an opportunity in ${targetRole}. Brings academic knowledge and practical skills${skillPhrase ? ` in ${skillPhrase}` : ""}, with an interest in applying technical knowledge to real-world engineering challenges.`;
      } else if (isCoreRole) {
        tailoredSummary = `Recent engineering graduate seeking an opportunity in ${targetRole}. Offers a foundation in technical concepts${skillPhrase ? ` and relevant skills in ${skillPhrase}` : ""}, with an interest in learning and contributing to engineering projects.`;
      } else {
        tailoredSummary = `Recent graduate seeking an opportunity in ${targetRole}. Brings a foundation of academic knowledge and practical skills${skillPhrase ? ` including ${skillPhrase}` : ""}, with an eagerness to learn, contribute and grow professionally.`;
      }

      setForm(previous => ({
        ...previous,
        ...Object.fromEntries(
          Object.entries(draft).filter(
            ([, value]) => typeof value === "string" && value.trim() !== ""
          )
        ),
        skills: finalSkills.join(", "),
        summary: tailoredSummary
      }));

      // Preserve existing AI-extracted education text.
      const educationText = typeof draft.education === "string"
        ? draft.education.trim() : "";

      setEducation(
        Array.isArray(draft.education)
          ? draft.education.map(normalizeEducation)
          : educationText
            ? [{ ...newEducation(), details: educationText }]
            : []
      );

      // Preserve existing AI-extracted project text.
      const projectText = typeof draft.projects === "string"
        ? draft.projects.trim() : "";

      setProjects(
        Array.isArray(draft.projects)
          ? draft.projects.map(normalizeProject)
          : projectText
            ? [{ ...newProject(), description: projectText }]
            : []
      );

      setGenerated(true);
      setNotice("Your AI resume draft is ready. Review and edit every section before downloading.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    async function loadPreviousResume() {
      try {
        const context = await loadResumeContext();

        if (context) {
          setResumeContext(context);
        }

        const working = localStorage.getItem(WORKING_DRAFT_KEY);
        let hasUsefulSavedDraft = false;

        if (working) {
          const parsed = JSON.parse(working);

          if (parsed && parsed.form) {
            const formValues = [
              parsed.form.name,
              parsed.form.email,
              parsed.form.phone,
              parsed.form.linkedin,
              parsed.form.experience,
              parsed.form.skills
            ];

            const usefulValues = formValues.filter(value =>
              typeof value === "string" &&
              value.trim() !== "" &&
              !["your name", "your professional title"].includes(value.trim().toLowerCase())
            );

            hasUsefulSavedDraft =
              usefulValues.length >= 2 ||
              (Array.isArray(parsed.education) && parsed.education.length > 0) ||
              (Array.isArray(parsed.projects) && parsed.projects.length > 0);
          }
        }

        if (context && !hasUsefulSavedDraft) {
          await generateDraft(context);
        } else if (!context && !hasUsefulSavedDraft) {
          setNotice("No previous upload found. Enter your details manually or upload a resume in Resume Analysis.");
        }
      } catch {
        setError("Could not access your saved resume. You can still enter your details manually.");
      }
    }

    void loadPreviousResume();
  }, []);

  function saveResumeDraft() {
    if (!form.name.trim()) {
      setError("Enter your name before saving this resume.");
      return;
    }

    try {
      const draft: SavedResumeDraft = {
        id: Date.now().toString(),
        name: draftName.trim() || form.name.trim() + " - Resume",
        savedAt: new Date().toISOString(),
        form: { ...form },
        education: education.map(item => ({ ...item })),
        projects: projects.map(item => ({ ...item }))
      };

      const updated = [
        draft,
        ...savedDrafts.filter(item => item.name !== draft.name)
      ].slice(0, 20);

      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(updated));
      setSavedDrafts(updated);
      setSelectedDraftId(draft.id);
      setDraftName("");
      setError("");
      setNotice("Your resume draft has been saved in this browser.");
    } catch {
      setError("Could not save the draft. Your browser storage may be full.");
    }
  }

  function loadResumeDraft() {
    const draft = savedDrafts.find(item => item.id === selectedDraftId);

    if (!draft) {
      setError("Select a saved draft first.");
      return;
    }

    setForm({ ...emptyForm, ...draft.form });
    setEducation(Array.isArray(draft.education) ? draft.education : []);
    setProjects(Array.isArray(draft.projects) ? draft.projects : []);
    setGenerated(true);
    setError("");
    setNotice(`Loaded "${draft.name}" successfully.`);
  }

  function deleteResumeDraft() {
    if (!selectedDraftId) {
      setError("Select a saved draft first.");
      return;
    }

    const updated = savedDrafts.filter(item => item.id !== selectedDraftId);

    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(updated));
      setSavedDrafts(updated);
      setSelectedDraftId("");
      setError("");
      setNotice("Selected resume draft deleted.");
    } catch {
      setError("Could not update saved drafts.");
    }
  }

  function printResume() {
    if (!form.name.trim()) {
      setError("Please enter your name before downloading your resume.");
      return;
    }

    setError("");
    window.print();
  }

  const skills = form.skills.split(/[,;\n]/).map(s => s.trim()).filter(Boolean);

  return (
    <div className="resume-builder-page">
      <section className="builder-hero">
        <div>
          <span className="builder-eyebrow"><Sparkles size={15} /> AI RESUME STUDIO</span>
          <h1>Your experience. Your next opportunity.</h1>
          <p>Create a job-tailored resume with editable projects, education, marks and skills.</p>
        </div>
        <div className="builder-hero-icon"><FileText size={58} /></div>
      </section>

      <div className="builder-ai-status">
        {loading ? (
          <>
            <LoaderCircle className="spin-icon" size={20} />
            <div><strong>Creating your tailored resume...</strong><span>Reading your previous resume and matching it to the target job.</span></div>
          </>
        ) : generated ? (
          <>
            <CheckCircle2 size={21} />
            <div><strong>AI draft generated successfully</strong><span>Review every field. You can change or remove any suggestion.</span></div>
          </>
        ) : (
          <>
            <AlertCircle size={21} />
            <div><strong>Resume information</strong><span>{notice || "Enter your details or upload a resume from Resume Analysis first."}</span></div>
          </>
        )}
      </div>

      {error && <div className="resume-error"><AlertCircle size={18} /> {error}</div>}

      <div className="builder-toolbar">
        <div>
          <span className="builder-eyebrow">YOUR INFORMATION</span>
          <h2>Review your resume details</h2>
          <p>All fields are editable. AI suggestions are not final until you approve them.</p>
        </div>
        <button className="builder-regenerate-button" onClick={() => resumeContext && generateDraft(resumeContext)} disabled={!resumeContext || loading}>
          {loading ? <LoaderCircle className="spin-icon" size={17} /> : <RefreshCw size={17} />}
          Regenerate AI draft
        </button>
      </div>

      <section className="builder-draft-panel">
        <div className="builder-draft-heading">
          <div>
            <strong><FolderOpen size={18} /> Saved resume drafts</strong>
            <span>{savedDrafts.length} draft(s) saved in this browser</span>
          </div>
          <div className="builder-draft-local">
            <span>{autoSaveStatus}</span>
            {lastAutoSaved && (
              <small>
                Last saved: {new Date(lastAutoSaved).toLocaleTimeString()}
              </small>
            )}
          </div>
        </div>

        <div className="builder-draft-controls">
          <input
            value={draftName}
            onChange={e => setDraftName(e.target.value)}
            placeholder="Draft name (optional)"
            aria-label="Draft name"
          />

          <button type="button" onClick={saveResumeDraft} className="builder-save-button">
            <Save size={16} /> Save Draft
          </button>

          <select
            value={selectedDraftId}
            onChange={e => setSelectedDraftId(e.target.value)}
            aria-label="Choose a saved resume draft"
          >
            <option value="">Choose saved draft</option>
            {savedDrafts.map(draft => (
              <option key={draft.id} value={draft.id}>
                {draft.name} — {new Date(draft.savedAt).toLocaleDateString()}
              </option>
            ))}
          </select>

          <button type="button" onClick={loadResumeDraft} className="builder-load-button" disabled={!selectedDraftId}>
            <FolderOpen size={16} /> Load
          </button>

          <button type="button" onClick={deleteResumeDraft} className="builder-delete-button" disabled={!selectedDraftId}>
            <Trash2 size={16} /> Delete
          </button>
        </div>
      </section>

      {!resumeContext && !loading && (
        <div className="builder-source-note">
          Upload a PDF or DOCX resume and enter a job description in Resume Analysis to generate an automatic draft.
        </div>
      )}

      <div className="builder-layout">
        <section className="builder-editor">

          <div className="builder-form-section">
            <h3><User size={18} /> Personal information</h3>
            <div className="builder-input-grid">
              <label>Full name<input value={form.name} onChange={e => update("name", e.target.value)} placeholder="Your full name" /></label>
              <label>Professional title<input value={form.title} onChange={e => update("title", e.target.value)} placeholder="Target professional title" /></label>
              <label>Email<input type="email" value={form.email} onChange={e => update("email", e.target.value)} placeholder="Your email" /></label>
              <label>Phone<input value={form.phone} onChange={e => update("phone", e.target.value)} placeholder="Your phone number" /></label>
              <label>Location<input value={form.location} onChange={e => update("location", e.target.value)} placeholder="City, Country" /></label>
              <label>LinkedIn / Portfolio<input value={form.linkedin} onChange={e => update("linkedin", e.target.value)} placeholder="Your profile URL" /></label>
              <label>Date of Birth<input type="date" value={form.dateOfBirth} onChange={e => update("dateOfBirth", e.target.value)} /></label>
              <label>Place of Birth<input value={form.placeOfBirth} onChange={e => update("placeOfBirth", e.target.value)} placeholder="City, State" /></label>
              <label>Nationality<input value={form.nationality} onChange={e => update("nationality", e.target.value)} placeholder="Your nationality" /></label>
              <label>Languages Known<input value={form.languages} onChange={e => update("languages", e.target.value)} placeholder="English, Kannada, Hindi" /></label>
              <label>Hobbies and Interests<input value={form.hobbies} onChange={e => update("hobbies", e.target.value)} placeholder="Reading, sports, music" /></label>
            </div>
          </div>

          <div className="builder-form-section">
            <h3><Sparkles size={18} /> Professional summary <span className="ai-field-tag">AI SUGGESTION · EDITABLE</span></h3>
            <label>Tailored introduction<textarea rows={5} value={form.summary} onChange={e => update("summary", e.target.value)} placeholder="Your professional summary..." /></label>
          </div>

          <div className="builder-form-section">
            <h3><Code2 size={18} /> Skills <span className="ai-field-tag">EDITABLE</span></h3>
            <label>Relevant skills<textarea rows={4} value={form.skills} onChange={e => update("skills", e.target.value)} placeholder="Python, React, SQL..." /></label>
          </div>

          <div className="builder-form-section">
            <h3><BriefcaseBusiness size={18} /> Experience</h3>
            <label>Work history and achievements<textarea rows={8} value={form.experience} onChange={e => update("experience", e.target.value)} placeholder="Your work experience..." /></label>
          </div>

          <div className="builder-form-section">
            <div className="builder-repeat-heading">
              <h3><GraduationCap size={18} /> Education</h3>
              <button type="button" className="builder-add-button" onClick={addEducation}><Plus size={16} /> Add Education</button>
            </div>
            <p className="builder-section-help">Add your degree, Intermediate / 12th and SSLC / 10th separately.</p>

            {education.length === 0 && <div className="builder-empty-record">No education records yet. Click Add Education to enter your qualifications.</div>}

            {education.map((item, index) => (
              <div className="builder-repeat-card" key={index}>
                <div className="builder-repeat-card-heading">
                  <strong>Education {index + 1}</strong>
                  <button type="button" className="builder-remove-button" onClick={() => setEducation(previous => previous.filter((_, i) => i !== index))}><Trash2 size={16} /> Remove</button>
                </div>
                <div className="builder-input-grid">
                  <label>Qualification<input value={item.qualification} onChange={e => updateEducation(index, "qualification", e.target.value)} placeholder="B.Tech / Intermediate / SSLC" /></label>
                  <label>College / School<input value={item.institution} onChange={e => updateEducation(index, "institution", e.target.value)} placeholder="Institution name" /></label>
                  <label>University / Board<input value={item.board} onChange={e => updateEducation(index, "board", e.target.value)} placeholder="University or education board" /></label>
                  <label>Branch / Specialization<input value={item.specialization} onChange={e => updateEducation(index, "specialization", e.target.value)} placeholder="Computer Science, MPC..." /></label>
                  <label>Year of passing<input value={item.year} onChange={e => updateEducation(index, "year", e.target.value)} placeholder="2026" /></label>
                  <label>Grade type<select value={item.gradeType} onChange={e => updateEducation(index, "gradeType", e.target.value)}><option value="CGPA">CGPA</option><option value="Percentage">Percentage</option><option value="Marks">Marks</option></select></label>
                  <label>{item.gradeType === "CGPA" ? "CGPA" : item.gradeType === "Percentage" ? "Percentage" : "Marks obtained"}<input value={item.grade} onChange={e => updateEducation(index, "grade", e.target.value)} placeholder={item.gradeType === "CGPA" ? "8.5 / 10" : item.gradeType === "Percentage" ? "85%" : "850"} /></label>
                  {item.gradeType === "Marks" && <label>Total marks<input value={item.details} onChange={e => updateEducation(index, "details", e.target.value)} placeholder="1000" /></label>}
                </div>
                {item.gradeType !== "Marks" && <label>Additional details<textarea rows={2} value={item.details} onChange={e => updateEducation(index, "details", e.target.value)} placeholder="Relevant education details, distinctions, etc." /></label>}
              </div>
            ))}
          </div>

          <div className="builder-form-section">
            <div className="builder-repeat-heading">
              <h3><FolderKanban size={18} /> Projects</h3>
              <button type="button" className="builder-add-button" onClick={addProject}><Plus size={16} /> Add Project</button>
            </div>
            <p className="builder-section-help">Add multiple academic, personal, internship or professional projects.</p>

            {projects.length === 0 && <div className="builder-empty-record">No projects added yet. Click Add Project to create your first project.</div>}

            {projects.map((item, index) => (
              <div className="builder-repeat-card" key={index}>
                <div className="builder-repeat-card-heading">
                  <strong>Project {index + 1}</strong>
                  <button type="button" className="builder-remove-button" onClick={() => setProjects(previous => previous.filter((_, i) => i !== index))}><Trash2 size={16} /> Remove</button>
                </div>
                <div className="builder-input-grid">
                  <label>Project title<input value={item.title} onChange={e => updateProject(index, "title", e.target.value)} placeholder="AI Job Application Intelligence" /></label>
                  <label>Technologies used<input value={item.technologies} onChange={e => updateProject(index, "technologies", e.target.value)} placeholder="Python, React, FastAPI..." /></label>
                  <label className="builder-full-field">GitHub / Project link<input value={item.link} onChange={e => updateProject(index, "link", e.target.value)} placeholder="https://github.com/..." /></label>
                </div>
                <label>Project description<textarea rows={3} value={item.description} onChange={e => updateProject(index, "description", e.target.value)} placeholder="What does this project do? What problem does it solve?" /></label>
                <label>Your role and contributions<textarea rows={3} value={item.contribution} onChange={e => updateProject(index, "contribution", e.target.value)} placeholder="Describe what you personally developed or contributed..." /></label>
              </div>
            ))}
          </div>

          <button className="builder-download-button" onClick={printResume}>
            <Download size={18} /> Download reviewed resume as PDF
          </button>
          <p className="builder-hint">Choose "Save as PDF" in the browser print window.</p>
        </section>

        <section className="builder-preview-panel">
          <div className="preview-toolbar">
            <div><Eye size={18} /> Live resume preview</div>
            <span>JOB-TAILORED TEMPLATE</span>
          </div>

          <article className="resume-paper">
            <header className="paper-header">
              <h1>{form.name || "Your Name"}</h1>
              <h2>{form.title || "Your Professional Title"}</h2>
              <div className="paper-contact">
                {[form.email, form.phone, form.location, form.linkedin].filter(Boolean).join(" | ") || "Email | Phone | Location | LinkedIn"}
              </div>
            </header>

            {(form.dateOfBirth || form.placeOfBirth || form.nationality || form.languages || form.hobbies) && (
              <section className="paper-section">
                <h3>PERSONAL DETAILS</h3>
                <div className="paper-personal-details">
                  {form.dateOfBirth && <p><strong>Date of Birth:</strong> {form.dateOfBirth}</p>}
                  {form.placeOfBirth && <p><strong>Place of Birth:</strong> {form.placeOfBirth}</p>}
                  {form.nationality && <p><strong>Nationality:</strong> {form.nationality}</p>}
                  {form.languages && <p><strong>Languages:</strong> {form.languages}</p>}
                  {form.hobbies && <p><strong>Hobbies:</strong> {form.hobbies}</p>}
                </div>
              </section>
            )}

            {form.summary && <section className="paper-section"><h3>PROFESSIONAL SUMMARY</h3><p>{form.summary}</p></section>}

            {skills.length > 0 && <section className="paper-section"><h3>SKILLS</h3><div className="paper-skills">{skills.map((skill, index) => <span key={`${skill}-${index}`}>{skill}</span>)}</div></section>}

            {form.experience && <section className="paper-section"><h3>EXPERIENCE</h3><p className="paper-multiline">{form.experience}</p></section>}

            {education.some(e => Object.values(e).some(v => v.trim())) && (
              <section className="paper-section">
                <h3>EDUCATION</h3>
                {education.map((item, index) => (
                  <div className="paper-record paper-education-record" key={index}>
                    <strong>{item.qualification || "Education"}</strong>
                    <p>
                      {[
                        item.institution,
                        item.specialization,
                        item.board,
                        item.year,
                        item.grade ? `${item.gradeType}: ${item.grade}${item.gradeType === "Marks" && item.details ? ` / ${item.details}` : item.gradeType === "Percentage" && !item.grade.includes("%") ? "%" : ""}` : ""
                      ].filter(Boolean).join(" | ")}
                    </p>
                    {item.gradeType !== "Marks" && item.details && <p>{item.details}</p>}
                  </div>
                ))}
              </section>
            )}

            {projects.some(p => Object.values(p).some(v => v.trim())) && (
              <section className="paper-section">
                <h3>PROJECTS</h3>
                {projects.map((item, index) => (
                  <div className="paper-record" key={index}>
                    <strong>{item.title || `Project ${index + 1}`}</strong>
                    {item.technologies && <p><b>Technologies:</b> {item.technologies}</p>}
                    {item.description && <p className="paper-multiline">{item.description}</p>}
                    {item.contribution && <p className="paper-multiline"><b>Contribution:</b> {item.contribution}</p>}
                    {item.link && <p>{item.link}</p>}
                  </div>
                ))}
              </section>
            )}

            {!form.summary && !skills.length && !form.experience && !education.length && !projects.length && (
              <div className="paper-placeholder"><FileText size={35} /><p>Your generated resume will appear here.</p></div>
            )}
          </article>

          <div className="preview-tip">
            <Sparkles size={17} />
            <span><strong>Your approval matters:</strong> Check all AI-generated details, correct mistakes and remove anything that does not reflect your real experience.</span>
          </div>
        </section>
      </div>
    </div>
  );
}










