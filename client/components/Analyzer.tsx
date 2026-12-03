"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Briefcase, Check, FileText, Loader2, UploadCloud, X, ClipboardType, AlertCircle } from "lucide-react";
import { analyze, cacheReport } from "@/lib/api";

const ACCEPT = ".pdf,.docx,.txt";
const MAX_MB = 5;
const STEPS = ["Extracting text like an ATS would", "Detecting sections & contact info", "Scoring impact and wording", "Matching keywords", "Writing your suggestions"];

export default function Analyzer() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"file" | "text">("file");
  const [file, setFile] = useState<File | null>(null);
  const [resumeText, setResumeText] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [jd, setJd] = useState("");
  const [drag, setDrag] = useState(false);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");

  // Cosmetic progress steps; the real request usually finishes in < 1s.
  useEffect(() => {
    if (!loading) return;
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 450);
    return () => clearInterval(t);
  }, [loading]);

  function pick(f: File | undefined) {
    setError("");
    if (!f) return;
    const ext = f.name.split(".").pop()?.toLowerCase();
    if (!ext || !["pdf", "docx", "txt"].includes(ext)) return setError("Please upload a PDF, DOCX or TXT file.");
    if (f.size > MAX_MB * 1024 * 1024) return setError(`File is too large (max ${MAX_MB} MB).`);
    setFile(f);
  }

  const canSubmit = mode === "file" ? !!file : resumeText.trim().length > 50;

  async function submit() {
    if (!canSubmit || loading) return;
    setError("");
    setStep(0);
    setLoading(true);
    const form = new FormData();
    if (mode === "file" && file) form.append("resume", file);
    else form.append("resumeText", resumeText);
    form.append("jobDescription", jd);
    form.append("jobTitle", jobTitle);
    try {
      const started = Date.now();
      const data = await analyze(form);
      // let the scan animation breathe a moment so the transition doesn't feel jarring
      await new Promise((r) => setTimeout(r, Math.max(0, 1600 - (Date.now() - started))));
      const id = data.id ?? `local-${Date.now()}`;
      cacheReport(id, { ...data, id });
      router.push(`/report/${id}`);
      // page state survives navigation; without this "back" shows a never-ending scan
      setLoading(false);
      setFile(null);
    } catch (e) {
      setError((e as Error).message);
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="card mx-auto flex max-w-xl flex-col items-center px-8 py-12 text-center fade-up">
        <div className="relative mb-8 h-36 w-28 overflow-hidden rounded-lg border border-white/10 bg-ink-800 p-3">
          {[80, 55, 70, 40, 65, 50, 75, 45].map((w, i) => (
            <div key={i} className="mb-2 h-1.5 rounded bg-white/15" style={{ width: `${w}%` }} />
          ))}
          <div className="scan-line absolute left-0 right-0 h-0.5 bg-lime shadow-[0_0_16px_4px_rgba(200,245,60,.6)]" />
        </div>
        <h3 className="font-display text-2xl font-semibold">Scanning your resume…</h3>
        <ul className="mt-6 w-full max-w-xs space-y-2.5 text-left text-sm">
          {STEPS.map((s, i) => (
            <li key={s} className={`flex items-center gap-2.5 transition ${i <= step ? "text-white" : "text-white/30"}`}>
              {i < step ? <Check size={16} className="text-lime" /> : i === step ? <Loader2 size={16} className="animate-spin text-lime" /> : <span className="h-4 w-4 rounded-full border border-white/20" />}
              {s}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="card mx-auto max-w-4xl p-2 fade-up">
      <div className="grid gap-2 md:grid-cols-2">
        {/* Left: resume */}
        <div className="rounded-2xl bg-ink-900/60 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold">1. Your resume</h3>
            <div className="flex rounded-lg bg-ink-800 p-0.5 text-xs">
              {(["file", "text"] as const).map((m) => (
                <button key={m} onClick={() => setMode(m)} className={`rounded-md px-3 py-1.5 transition ${mode === m ? "bg-ink-600 text-white" : "text-mist hover:text-white"}`}>
                  {m === "file" ? "Upload" : "Paste text"}
                </button>
              ))}
            </div>
          </div>

          {mode === "file" ? (
            file ? (
              <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-lime/30 bg-lime/5 p-6 text-center">
                <FileText className="mb-3 text-lime" size={36} />
                <p className="max-w-full truncate font-medium">{file.name}</p>
                <p className="mt-1 text-xs text-mist">{(file.size / 1024).toFixed(0)} KB · ready to scan</p>
                <button onClick={() => setFile(null)} className="mt-4 inline-flex items-center gap-1 text-xs text-mist hover:text-coral">
                  <X size={14} /> Remove
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}
                className={`group flex h-56 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${drag ? "border-lime bg-lime/10" : "border-white/10 hover:border-white/25 hover:bg-white/[.02]"}`}
              >
                <span className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-white/5 transition group-hover:scale-110 group-hover:bg-lime group-hover:text-ink-950">
                  <UploadCloud size={22} />
                </span>
                <p className="font-medium">Drop your resume here</p>
                <p className="mt-1 text-sm text-mist">or <span className="text-lime underline underline-offset-4">browse files</span></p>
                <p className="mt-4 text-xs text-white/40">PDF, DOCX or TXT · up to {MAX_MB} MB</p>
              </button>
            )
          ) : (
            <div className="relative">
              <ClipboardType size={16} className="pointer-events-none absolute left-3 top-3 text-white/30" />
              <textarea
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                placeholder="Paste the full text of your resume…"
                className="h-56 w-full resize-none rounded-xl border border-white/10 bg-ink-800/60 p-3 pl-9 text-sm outline-none placeholder:text-white/30 focus:border-lime/50"
              />
            </div>
          )}
          <input ref={inputRef} type="file" accept={ACCEPT} hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
        </div>

        {/* Right: job */}
        <div className="rounded-2xl bg-ink-900/60 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold">2. Target job</h3>
            <span className="rounded-full bg-violet/15 px-2.5 py-1 text-xs text-violet">Optional · recommended</span>
          </div>
          <div className="relative mb-2">
            <Briefcase size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
            <input
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="Job title, e.g. Frontend Developer"
              className="w-full rounded-xl border border-white/10 bg-ink-800/60 py-2.5 pl-9 pr-3 text-sm outline-none placeholder:text-white/30 focus:border-violet/60"
            />
          </div>
          <textarea
            value={jd}
            onChange={(e) => setJd(e.target.value)}
            placeholder="Paste the job description to see which keywords you're missing…"
            className="h-[10.6rem] w-full resize-none rounded-xl border border-white/10 bg-ink-800/60 p-3 text-sm outline-none placeholder:text-white/30 focus:border-violet/60"
          />
        </div>
      </div>

      {error && (
        <div className="mx-3 mt-3 flex items-center gap-2 rounded-xl border border-coral/30 bg-coral/10 px-4 py-3 text-sm text-coral">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      <div className="flex flex-col items-center justify-between gap-3 px-4 py-4 sm:flex-row">
        <p className="text-xs text-mist">🔒 Files are processed in memory and never stored.</p>
        <button
          onClick={submit}
          disabled={!canSubmit}
          className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-lime px-6 py-3 font-semibold text-ink-950 transition hover:bg-lime-soft disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
        >
          Scan my resume <ArrowRight size={18} className="transition group-hover:translate-x-0.5" />
        </button>
      </div>
    </div>
  );
}
