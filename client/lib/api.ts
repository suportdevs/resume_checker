import type { ResumeData } from "./resume";

export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export type Severity = "critical" | "warning" | "tip";

export interface Issue {
  id: string;
  category: string;
  severity: Severity;
  title: string;
  detail: string;
  fix: string;
}

export interface Keyword { term: string; count: number; type: "skill" | "keyword" }

export interface AnalysisResult {
  fileName: string;
  summary: {
    score: number;
    grade: "Excellent" | "Good" | "Fair" | "Needs Work";
    verdict: string;
    wordCount: number;
    pages: number | null;
    fileType: string;
    bulletCount: number;
    jobTitle: string | null;
    counts: Record<Severity, number>;
  };
  categories: { key: string; label: string; score: number; weight: number; description: string }[];
  issues: Issue[];
  strengths: string[];
  contact: Record<"email" | "phone" | "linkedin" | "github" | "website" | "location", string | null>;
  sections: { key: string; label: string; required: boolean; found: boolean; heading: string | null }[];
  keywords: { provided: boolean; matched: Keyword[]; missing: Keyword[]; matchRate: number | null; resumeSkills: string[] };
  content: {
    statementCount: number;
    actionVerbRate: number;
    quantifiedRate: number;
    weakPhrases: { phrase: string; count: number }[];
    buzzwords: string[];
    pronounCount: number;
    repeatedVerbs: { verb: string; count: number }[];
  };
  rewrites: { original: string; improved: string; reason: string }[];
  textPreview: string;
}

export interface AnalysisResponse { id: string | null; createdAt: string; saved: boolean; result: AnalysisResult }

export interface HistoryItem {
  id: string;
  file_name: string;
  job_title: string | null;
  score: number;
  grade: string;
  match_rate: number | null;
  created_at: string;
  user_email?: string | null;
}

export interface User { id: string; name: string; email: string; role: "user" | "admin"; createdAt: string }
export interface AdminUser extends User { resumeCount: number; scanCount: number }

export type Template = "modern" | "classic" | "minimal";
export interface Resume {
  id: string;
  title: string;
  template: Template;
  accent: string;
  data: ResumeData;
  last_score: number | null;
  created_at: string;
  updated_at: string;
}
export interface ResumeListItem extends Omit<Resume, "data"> { full_name: string | null; job_title: string | null }

export interface AdminStats {
  totals: { users: number; new_users_7d: number; resumes: number; scans: number; scans_7d: number; avg_score: number };
  daily: { day: string; scans: number }[];
  grades: { grade: string; count: number }[];
}
export interface AdminResume { id: string; title: string; template: string; last_score: number | null; updated_at: string; user_email: string; user_name: string }

const TOKEN_KEY = "resuscan_token";
export const getToken = () => (typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY));
export const setToken = (t: string | null) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

// Carries the HTTP status so callers can tell "token rejected" (401) from "server unreachable" (0).
export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

// Unified error handling: the API always returns { error } on failure. Adds the login token when present.
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && typeof init.body === "string") headers.set("Content-Type", "application/json");
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError("Cannot reach the server. Make sure the API is running on " + API_URL, 0);
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || `Request failed (${res.status})`, res.status);
  return data as T;
}
const json = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

// scans
export const analyze = (form: FormData) => request<AnalysisResponse>("/api/analyze", { method: "POST", body: form });
export const getReport = (id: string) => request<AnalysisResponse>(`/api/analyses/${id}`);
export const listReports = () => request<HistoryItem[]>("/api/analyses");
export const deleteReport = (id: string) => request<void>(`/api/analyses/${id}`, { method: "DELETE" });

// auth
export const register = (body: { name: string; email: string; password: string }) => request<{ token: string; user: User }>("/api/auth/register", json("POST", body));
export const login = (body: { email: string; password: string }) => request<{ token: string; user: User }>("/api/auth/login", json("POST", body));
export const me = () => request<{ user: User }>("/api/auth/me");
export const updateMe = (body: { name?: string; currentPassword?: string; newPassword?: string }) => request<{ user: User }>("/api/auth/me", json("PATCH", body));

// resumes
export const listResumes = () => request<ResumeListItem[]>("/api/resumes");
export const createResume = (body: Partial<Pick<Resume, "title" | "template" | "accent" | "data">>) => request<Resume>("/api/resumes", json("POST", body));
export const getResume = (id: string) => request<Resume>(`/api/resumes/${id}`);
export const updateResume = (id: string, body: Partial<Pick<Resume, "title" | "template" | "accent" | "data">>) => request<Resume>(`/api/resumes/${id}`, json("PUT", body));
export const duplicateResume = (id: string) => request<Resume>(`/api/resumes/${id}/duplicate`, { method: "POST" });
export const deleteResume = (id: string) => request<void>(`/api/resumes/${id}`, { method: "DELETE" });
export const analyzeResume = (id: string, body: { jobDescription: string; jobTitle: string }) => request<AnalysisResponse>(`/api/resumes/${id}/analyze`, json("POST", body));

export type DownloadFormat = "pdf" | "docx" | "txt";

// Fetch the file with the auth header (a plain <a href> can't send it), then save it
// under the server-provided filename.
export async function downloadResume(id: string, format: DownloadFormat) {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/resumes/${id}/download?format=${format}`, { headers: { Authorization: `Bearer ${getToken() ?? ""}` } });
  } catch {
    throw new ApiError("Cannot reach the server. Make sure the API is running on " + API_URL, 0);
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(data.error || `Download failed (${res.status})`, res.status);
  }
  const cd = res.headers.get("Content-Disposition") || "";
  const star = cd.match(/filename\*=UTF-8''([^;]+)/i);
  const plain = cd.match(/filename="([^"]+)"/i);
  const name = star ? decodeURIComponent(star[1]) : plain ? plain[1] : `resume.${format}`;
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000); // revoking immediately can cancel the download in some browsers
}

// admin
export const adminStats = () => request<AdminStats>("/api/admin/stats");
export const adminUsers = () => request<AdminUser[]>("/api/admin/users");
export const adminSetRole = (id: string, role: User["role"]) => request<User>(`/api/admin/users/${id}`, json("PATCH", { role }));
export const adminDeleteUser = (id: string) => request<void>(`/api/admin/users/${id}`, { method: "DELETE" });
export const adminAnalyses = () => request<HistoryItem[]>("/api/admin/analyses");
export const adminResumes = () => request<AdminResume[]>("/api/admin/resumes");
export const adminDeleteResume = (id: string) => request<void>(`/api/admin/resumes/${id}`, { method: "DELETE" });

// Reports are cached in sessionStorage so they still open when the DB is offline.
export const cacheReport = (id: string, data: AnalysisResponse) => sessionStorage.setItem(`report:${id}`, JSON.stringify(data));
export const readCachedReport = (id: string): AnalysisResponse | null => {
  const raw = sessionStorage.getItem(`report:${id}`);
  return raw ? JSON.parse(raw) : null;
};

// Fresh scans come from sessionStorage (instant, works without DB); older ones from the API.
export async function loadReport(id: string): Promise<AnalysisResponse> {
  const cached = readCachedReport(id);
  if (cached) return cached;
  if (id.startsWith("local-")) throw new Error("This report was not saved to the database and has expired. Please scan your resume again.");
  const data = await getReport(id);
  cacheReport(id, data);
  return data;
}

export const scoreColor = (s: number) => (s >= 85 ? "#c8f53c" : s >= 70 ? "#5cc8ff" : s >= 50 ? "#ffbf47" : "#ff6b5e");
