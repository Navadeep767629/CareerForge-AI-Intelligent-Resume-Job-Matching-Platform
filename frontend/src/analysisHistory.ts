export interface AnalysisHistoryItem {
  id: string;
  filename: string;
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  resumeSkills: string[];
  createdAt: string;
}

const STORAGE_KEY = "careerpilot_analysis_history";

export function getAnalysisHistory(): AnalysisHistoryItem[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

export function saveAnalysis(item: AnalysisHistoryItem): void {
  const history = getAnalysisHistory();
  history.unshift(item);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(0, 50)));

  window.dispatchEvent(new Event("careerpilot-history-updated"));
}
