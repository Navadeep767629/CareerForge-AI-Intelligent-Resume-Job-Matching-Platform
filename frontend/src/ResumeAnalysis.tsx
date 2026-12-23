import { useRef, useState } from "react";
import { saveAnalysis } from "./analysisHistory";
import { saveResumeContext } from "./resumeStorage";
import {
  UploadCloud,
  FileText,
  Sparkles,
  Target,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  X,
  BrainCircuit,
  ShieldCheck,
} from "lucide-react";

interface AnalysisResult {
  score: number;
  resume_skills: string[];
  required_skills: string[];
  matched_skills: string[];
  missing_skills: string[];
}

export default function ResumeAnalysis() {
  const [file, setFile] = useState<File | null>(null);
  const [jobDescription, setJobDescription] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [aiSuggestions, setAiSuggestions] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function handleAnalyze() {
    if (!file || !jobDescription.trim()) {
      setError("Please upload your resume and enter a job description.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);

    const formData = new FormData();
    formData.append("resume", file);
    formData.append("job_description", jobDescription);

    try {
      await saveResumeContext(file, jobDescription);
      const response = await fetch("http://127.0.0.1:8000/api/analyze", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Resume analysis failed.");
      }

      setResult(data.analysis);

      saveAnalysis({
        id: crypto.randomUUID(),
        filename: file.name,
        score: data.analysis.score,
        matchedSkills: data.analysis.matched_skills,
        missingSkills: data.analysis.missing_skills,
        resumeSkills: data.analysis.resume_skills,
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }


  async function handleAiSuggestions() {
    if (!file || !jobDescription.trim()) {
      setError("Please upload your resume and enter a job description first.");
      return;
    }

    setAiLoading(true);
    setError("");
    setAiSuggestions("");

    const formData = new FormData();
    formData.append("resume", file);
    formData.append("job_description", jobDescription);

    try {
      const response = await fetch("http://127.0.0.1:8000/api/ai-suggestions", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to generate suggestions.");
      }

      setAiSuggestions(data.suggestions);
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI request failed.");
    } finally {
      setAiLoading(false);
    }
  }
  function handleFile(selectedFile?: File) {
    if (!selectedFile) return;

    const validExtension = /\.(pdf|docx)$/i.test(selectedFile.name);

    if (!validExtension) {
      setError("Please select a PDF or DOCX file.");
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      setError("File size must be 10 MB or less.");
      return;
    }

    setFile(selectedFile);
    setError("");
    setResult(null);
  }

  return (
    <div className="resume-page">
      <section className="resume-hero">
        <div className="resume-hero-content">
          <div className="resume-hero-label">
            <Sparkles size={15} /> AI-POWERED CAREER TOOLS
          </div>
          <h1>Discover your career potential.</h1>
          <p>
            Upload your resume, add a job description, and discover how your
            skills align with your next opportunity.
          </p>
          <div className="resume-hero-points">
            <span><CheckCircle2 size={16} /> Skill matching</span>
            <span><CheckCircle2 size={16} /> Gap identification</span>
            <span><CheckCircle2 size={16} /> Instant results</span>
          </div>
        </div>
        <div className="resume-hero-art">
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
          <div className="hero-art-icon"><BrainCircuit size={66} /></div>
          <div className="floating-chip chip-top"><Sparkles size={15} /> Smart analysis</div>
          <div className="floating-chip chip-bottom"><Target size={15} /> Career match</div>
        </div>
      </section>

      <div className="resume-section-heading">
        <div>
          <span className="resume-eyebrow">LET'S GET STARTED</span>
          <h2>Analyze your resume</h2>
          <p>Complete both steps below to generate your skill matching report.</p>
        </div>
        <div className="resume-step-indicator">
          <span>01</span> Upload <i /> <span>02</span> Analyze
        </div>
      </div>

      <div className="resume-form-grid">
        <section className="resume-card upload-card">
          <div className="resume-card-heading">
            <div className="resume-card-icon purple-icon"><FileText size={21} /></div>
            <div>
              <h3>Upload your resume</h3>
              <p>Your professional profile starts here.</p>
            </div>
          </div>

          <div
            className={`resume-dropzone ${file ? "has-file" : ""}`}
            onClick={() => fileInput.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFile(e.dataTransfer.files[0]);
            }}
          >
            <input
              ref={fileInput}
              type="file"
              accept=".pdf,.docx"
              hidden
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            {file ? (
              <>
                <div className="upload-symbol file-symbol"><FileText size={30} /></div>
                <strong>{file.name}</strong>
                <span>{(file.size / 1024 / 1024).toFixed(2)} MB · Ready to analyze</span>
                <button
                  className="remove-file"
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFile(null);
                    setResult(null);
                    if (fileInput.current) fileInput.current.value = "";
                  }}
                >
                  <X size={15} /> Remove file
                </button>
              </>
            ) : (
              <>
                <div className="upload-symbol"><UploadCloud size={34} /></div>
                <strong>Drop your resume here</strong>
                <span>or click to browse files</span>
                <small>PDF or DOCX · Maximum 10 MB</small>
              </>
            )}
          </div>

          <div className="upload-security">
            <ShieldCheck size={17} />
            <span>Files are processed for analysis and not stored by this demo.</span>
          </div>
        </section>

        <section className="resume-card description-card">
          <div className="resume-card-heading">
            <div className="resume-card-icon teal-icon"><Target size={21} /></div>
            <div>
              <h3>Job description</h3>
              <p>Tell us about the role you want.</p>
            </div>
          </div>

          <label className="resume-field-label" htmlFor="job-description">
            PASTE JOB DESCRIPTION
          </label>
          <textarea
            id="job-description"
            className="resume-textarea"
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste the complete job description here...

Example:
We are looking for a Python Developer with experience in Python, FastAPI, SQL, React and REST APIs..."
          />
          <div className="description-footer">
            <span>{jobDescription.length} characters</span>
            <span><Sparkles size={14} /> More details help identify more skills.</span>
          </div>
        </section>
      </div>

      {error && (
        <div className="resume-error">
          <AlertCircle size={19} /> {error}
        </div>
      )}

      <div className="resume-action-row">
        <div className="resume-action-note">
          <BrainCircuit size={20} />
          <span><strong>Ready for insights?</strong><br />Your analysis will appear below.</span>
        </div>
        <button
          className="analyze-button"
          onClick={handleAnalyze}
          disabled={loading}
        >
          {loading ? (
            <><LoaderCircle className="spin-icon" size={19} /> Analyzing resume...</>
          ) : (
            <><Sparkles size={19} /> Analyze my resume <span>?</span></>
          )}
        </button>
      </div>

      {result && (
        <section className="ai-suggestions-card">
          <div className="ai-suggestions-heading">
            <div>
              <span className="resume-eyebrow">POWERED BY LLAMA 3.2</span>
              <h3><BrainCircuit size={22} /> Your personal AI career coach</h3>
              <p>Get personalized feedback based on your resume and target job.</p>
            </div>
            <button
              className="ai-suggestions-button"
              onClick={handleAiSuggestions}
              disabled={aiLoading}
            >
              {aiLoading ? (
                <><LoaderCircle className="spin-icon" size={18} /> Generating...</>
              ) : (
                <><Sparkles size={18} /> Get AI Suggestions</>
              )}
            </button>
          </div>

          {aiSuggestions && (
            <div className="ai-suggestions-output">
              <div className="ai-output-label">
                <Sparkles size={17} /> AI Career Recommendations
              </div>
              <pre>{aiSuggestions}</pre>
            </div>
          )}

          <p className="ai-privacy-note">
            <ShieldCheck size={15} />
            Generated locally using Ollama. Review suggestions before updating your resume.
          </p>
        </section>
      )}
      {result && (
        <section className="results-section">
          <div className="results-heading">
            <div>
              <span className="resume-eyebrow">YOUR ANALYSIS REPORT</span>
              <h2>Here's your career match.</h2>
              <p>Explore the skills detected in your resume against this job description.</p>
            </div>
            <div className="results-success"><CheckCircle2 size={17} /> Analysis complete</div>
          </div>

          <div className="result-score-card">
            <div
              className="result-score-circle"
              style={{ background: `conic-gradient(#7867f5 ${result.score * 3.6}deg, #e9e8f4 0deg)` }}
            >
              <div className="result-score-inner">
                <strong>{result.score}%</strong>
                <span>Skill match</span>
              </div>
            </div>
            <div className="result-score-description">
              <span className="resume-eyebrow">YOUR MATCH OVERVIEW</span>
              <h3>{result.score >= 75 ? "Strong keyword alignment!" : result.score >= 45 ? "You're making progress!" : "Room to strengthen your profile."}</h3>
              <p>
                We detected {result.matched_skills.length} matching skills out of{" "}
                {result.required_skills.length} skills identified in the job description.
              </p>
              <div className="score-legend">
                <span><i className="legend-purple" /> Matched skills</span>
                <span><i className="legend-grey" /> Not detected</span>
              </div>
            </div>
          </div>

          <div className="result-stats-grid">
            <div className="result-stat">
              <div className="result-stat-icon green-icon"><CheckCircle2 size={20} /></div>
              <span>Matched skills</span>
              <strong>{result.matched_skills.length}</strong>
            </div>
            <div className="result-stat">
              <div className="result-stat-icon orange-icon"><AlertCircle size={20} /></div>
              <span>Skills not detected</span>
              <strong>{result.missing_skills.length}</strong>
            </div>
            <div className="result-stat">
              <div className="result-stat-icon purple-icon"><Sparkles size={20} /></div>
              <span>Resume skills</span>
              <strong>{result.resume_skills.length}</strong>
            </div>
          </div>

          <div className="result-skills-grid">
            <div className="skills-panel matched-panel">
              <div className="skills-panel-heading">
                <div className="result-stat-icon green-icon"><CheckCircle2 size={20} /></div>
                <div><h3>Matched skills</h3><p>Found in both your resume and the job description.</p></div>
              </div>
              <div className="skill-tags">
                {result.matched_skills.length ? result.matched_skills.map((skill) => (
                  <span className="skill-tag matched-tag" key={skill}><CheckCircle2 size={13} /> {skill}</span>
                )) : <p className="no-skills">No matching skills detected yet.</p>}
              </div>
            </div>

            <div className="skills-panel missing-panel">
              <div className="skills-panel-heading">
                <div className="result-stat-icon orange-icon"><AlertCircle size={20} /></div>
                <div><h3>Skills not detected</h3><p>Present in the job description but not detected in your resume.</p></div>
              </div>
              <div className="skill-tags">
                {result.missing_skills.length ? result.missing_skills.map((skill) => (
                  <span className="skill-tag missing-tag" key={skill}>{skill}</span>
                )) : <p className="no-skills">All identified job skills were detected!</p>}
              </div>
            </div>
          </div>

          <div className="all-skills-panel">
            <h3><Sparkles size={18} /> Skills detected in your resume</h3>
            <div className="skill-tags">
              {result.resume_skills.map((skill) => (
                <span className="skill-tag neutral-tag" key={skill}>{skill}</span>
              ))}
            </div>
          </div>

          <div className="analysis-disclaimer">
            <AlertCircle size={18} />
            <p><strong>How to read this report:</strong> This is an initial keyword-based comparison. A skill marked "not detected" may still be part of your experience if it is described using different words. The score is not a complete measure of job suitability.</p>
          </div>
        </section>
      )}
    </div>
  );
}






