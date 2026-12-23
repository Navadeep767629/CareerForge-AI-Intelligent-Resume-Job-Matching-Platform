import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  FileSearch,
  FileText,
  BriefcaseBusiness,
  Settings,
  Bell,
  Search,
  ArrowUpRight,
  Sparkles,
  CheckCircle2,
  Target,
  TrendingUp,
  Menu,
  X,
} from "lucide-react";

import "./App.css";
import ResumeAnalysis from "./ResumeAnalysis";
import ResumeBuilder from "./ResumeBuilder";
import { getAnalysisHistory } from "./analysisHistory";
import type { AnalysisHistoryItem } from "./analysisHistory";

const menuItems = [
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "Resume Analysis", icon: FileSearch },
  { label: "Resume Builder", icon: FileText },
  { label: "Career Insights", icon: BriefcaseBusiness },
];

function App() {
  const [active, setActive] = useState("Dashboard");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [history, setHistory] = useState<AnalysisHistoryItem[]>([]);

  useEffect(() => {
    const refreshHistory = () => setHistory(getAnalysisHistory());

    refreshHistory();

    window.addEventListener("careerpilot-history-updated", refreshHistory);
    window.addEventListener("storage", refreshHistory);

    return () => {
      window.removeEventListener("careerpilot-history-updated", refreshHistory);
      window.removeEventListener("storage", refreshHistory);
    };
  }, []);

  const totalAnalyses = history.length;

  const averageScore = totalAnalyses
    ? Math.round(history.reduce((sum, item) => sum + item.score, 0) / totalAnalyses)
    : 0;

  const allSkills = new Set(history.flatMap((item) => item.resumeSkills));
  const allMissingSkills = new Set(history.flatMap((item) => item.missingSkills));

  const totalSkills = allSkills.size;
  const improvementCount = allMissingSkills.size;

  const readiness = averageScore;

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon"><Sparkles size={21} /></div>
          <div>
            <h2>CareerPilot</h2>
            <span>AI Career Intelligence</span>
          </div>
          <button className="close-menu" onClick={() => setMobileMenu(false)}>
            <X size={20} />
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="navigation">
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.label}
                className={`nav-item ${active === item.label ? "active" : ""}`}
                onClick={() => {
                  setActive(item.label);
                  setMobileMenu(false);
                }}
              >
                <Icon size={19} />
                <span>{item.label}</span>
                {item.label === "Resume Analysis" && <span className="nav-dot" />}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><Sparkles size={18} /></div>
            <h4>Your career, upgraded.</h4>
            <p>Turn your experience into your next opportunity.</p>
            <button onClick={() => setActive("Career Insights")}>
              Explore insights <ArrowUpRight size={15} />
            </button>
          </div>

          <button className="nav-item settings-item" onClick={() => setActive("Settings")}>
            <Settings size={19} /><span>Settings</span>
          </button>

          <div className="profile">
            <div className="avatar">CP</div>
            <div className="profile-info">
              <strong>Job Seeker</strong>
              <span>Free workspace</span>
            </div>
            <span className="profile-menu">•••</span>
          </div>
        </div>
      </aside>

      {mobileMenu && (
        <div className="mobile-overlay" onClick={() => setMobileMenu(false)} />
      )}

      <main className="main-content">
        <header className="topbar">
          <button className="menu-toggle" onClick={() => setMobileMenu(true)}>
            <Menu size={22} />
          </button>

          <div className="breadcrumb">
            Workspace <span>/</span> <strong>{active}</strong>
          </div>

          <div className="topbar-actions">
            <div className="status-pill"><span /> All systems operational</div>
            <button className="icon-button" aria-label="Search">
              <Search size={19} />
            </button>
            <button className="icon-button notification" aria-label="Notifications">
              <Bell size={19} /><i />
            </button>
            <div className="top-avatar">CP</div>
          </div>
        </header>

        <div className="page-content">
          {active === "Resume Builder" ? (
            <ResumeBuilder />
          ) : active === "Resume Analysis" ? (
            <ResumeAnalysis />
          ) : active === "Dashboard" ? (
            <>
              <section className="welcome-section">
                <div>
                  <div className="eyebrow">
                    <Sparkles size={14} /> YOUR CAREER COMMAND CENTER
                  </div>
                  <h1>Welcome to CareerPilot.</h1>
                  <p>Track your resume performance and prepare for your next opportunity.</p>
                </div>

                <button className="primary-button" onClick={() => setActive("Resume Analysis")}>
                  <Sparkles size={17} /> New analysis
                </button>
              </section>

              <section className="stats-grid">
                <div className="stat-card">
                  <div className="stat-top">
                    <span>Resumes analyzed</span>
                    <FileSearch size={19} />
                  </div>
                  <div className="stat-value">{totalAnalyses.toString().padStart(2, "0")}</div>
                  <div className="stat-foot">Your completed analyses</div>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Average match score</span>
                    <Target size={19} />
                  </div>
                  <div className="stat-value">
                    {averageScore}<span className="stat-unit">/100</span>
                  </div>
                  <div className="stat-foot">Across completed analyses</div>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Skills identified</span>
                    <Sparkles size={19} />
                  </div>
                  <div className="stat-value">{totalSkills.toString().padStart(2, "0")}</div>
                  <div className="stat-foot">Unique skills in your resumes</div>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Improvement areas</span>
                    <TrendingUp size={19} />
                  </div>
                  <div className="stat-value">{improvementCount.toString().padStart(2, "0")}</div>
                  <div className="stat-foot">Unique skills not detected</div>
                </div>
              </section>

              <section className="panel my-skills-panel">
                <div className="activity-heading">
                  <div>
                    <div className="eyebrow">YOUR PROFESSIONAL PROFILE</div>
                    <h2>My Skills</h2>
                    <p>Skills detected from your completed resume analyses.</p>
                  </div>
                  <button onClick={() => setActive("Resume Analysis")}>
                    Update profile <ArrowUpRight size={15} />
                  </button>
                </div>

                {allSkills.size > 0 ? (
                  <div className="dashboard-skill-tags">
                    {Array.from(allSkills).sort().map((skill) => (
                      <span key={skill}><CheckCircle2 size={13} /> {skill}</span>
                    ))}
                  </div>
                ) : (
                  <div className="skills-empty">
                    <Sparkles size={22} />
                    <strong>Your skills will appear here.</strong>
                    <p>Upload a resume and complete an analysis to build your skills profile.</p>
                    <button onClick={() => setActive("Resume Analysis")}>Analyze my resume</button>
                  </div>
                )}
              </section>
              <section className="content-grid">
                <div className="panel analysis-panel">
                  <div className="panel-heading">
                    <div>
                      <div className="eyebrow">GET STARTED</div>
                      <h2>Analyze a job opportunity</h2>
                      <p>Discover how well your resume aligns with your next role.</p>
                    </div>
                    <div className="heading-icon"><FileSearch size={22} /></div>
                  </div>

                  <div
                    className="upload-area"
                    onClick={() => setActive("Resume Analysis")}
                  >
                    <div className="upload-icon"><FileText size={23} /></div>
                    <h3>Upload your resume</h3>
                    <p>Start a new analysis with your resume and a job description.</p>
                    <small>PDF or DOCX · Maximum 10 MB</small>
                  </div>

                  <div className="analysis-bottom">
                    <div><CheckCircle2 size={16} /> Private browser-based history</div>
                    <button onClick={() => setActive("Resume Analysis")}>
                      Continue <ArrowUpRight size={16} />
                    </button>
                  </div>
                </div>

                <div className="panel insights-panel">
                  <div className="panel-heading">
                    <div>
                      <div className="eyebrow">YOUR PROGRESS</div>
                      <h2>Career readiness</h2>
                      <p>Based on your average skill match score.</p>
                    </div>
                    <div className="heading-icon"><TrendingUp size={22} /></div>
                  </div>

                  <div className="readiness-score">
                    <div className="score-circle">
                      <div>
                        <strong>{readiness}</strong>
                        <span>out of 100</span>
                      </div>
                    </div>
                    <div className="score-description">
                      <span className="score-label">
                        {totalAnalyses ? "YOUR AVERAGE SCORE" : "AWAITING FIRST ANALYSIS"}
                      </span>
                      <h3>{totalAnalyses ? "Your progress so far." : "Your journey starts here."}</h3>
                      <p>
                        {totalAnalyses
                          ? "Continue improving your resume alignment with each opportunity."
                          : "Complete your first resume analysis to see your career metrics."}
                      </p>
                    </div>
                  </div>

                  <div className="progress-list">
                    <div className="progress-item">
                      <div><span>Average match score</span><strong>{averageScore}%</strong></div>
                      <div className="progress-track">
                        <span style={{ width: `${averageScore}%` }} />
                      </div>
                    </div>

                    <div className="progress-item">
                      <div><span>Skills identified</span><strong>{totalSkills}</strong></div>
                      <div className="progress-track">
                        <span style={{ width: `${Math.min(totalSkills * 5, 100)}%` }} />
                      </div>
                    </div>

                    <div className="progress-item">
                      <div><span>Improvement areas</span><strong>{improvementCount}</strong></div>
                      <div className="progress-track">
                        <span style={{ width: `${Math.min(improvementCount * 5, 100)}%` }} />
                      </div>
                    </div>
                  </div>

                  <div className="insight-note">
                    <Target size={16} />
                    Metrics are calculated from your saved analysis history. They are not a professional employability assessment.
                  </div>
                </div>
              </section>

              <section className="panel activity-panel">
                <div className="activity-heading">
                  <div>
                    <div className="eyebrow">APPLICATION TRACKER</div>
                    <h2>Recent analyses</h2>
                  </div>
                  <button onClick={() => setActive("Resume Analysis")}>
                    New analysis <ArrowUpRight size={15} />
                  </button>
                </div>

                {history.length > 0 ? (
                  <div className="history-list">
                    {history.slice(0, 5).map((item) => (
                      <div className="history-row" key={item.id}>
                        <div className="history-file-icon"><FileText size={20} /></div>
                        <div className="history-details">
                          <strong>{item.filename}</strong>
                          <span>
                            {new Date(item.createdAt).toLocaleString()} · {item.matchedSkills.length} matched skills
                          </span>
                        </div>
                        <div className="history-score">{item.score}%</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">
                    <div className="empty-icon"><BriefcaseBusiness size={22} /></div>
                    <strong>Your next opportunity starts here.</strong>
                    <p>Your completed resume analyses will appear here.</p>
                    <button onClick={() => setActive("Resume Analysis")}>
                      Start your first analysis <ArrowUpRight size={15} />
                    </button>
                  </div>
                )}
              </section>

              <footer className="footer">
                <span>CareerPilot <span className="footer-dot">•</span> AI Career Intelligence</span>
                <span>Built to help you move forward.</span>
              </footer>
            </>
          ) : (
            <section className="welcome-section">
              <div>
                <div className="eyebrow"><Sparkles size={14} /> CAREERPILOT WORKSPACE</div>
                <h1>{active}</h1>
                <p>This section is being prepared for a future update.</p>
              </div>
              <button className="primary-button" onClick={() => setActive("Resume Analysis")}>
                <Sparkles size={17} /> Start resume analysis
              </button>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;




