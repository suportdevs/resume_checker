import Link from "next/link";
import { FilePlus2, FileSearch, Gauge, KeyRound, ListChecks, PenLine, ShieldCheck } from "lucide-react";
import Analyzer from "@/components/Analyzer";

const FEATURES = [
  { icon: Gauge, title: "ATS score out of 100", text: "A weighted score across six categories that real applicant tracking systems care about." },
  { icon: KeyRound, title: "Job keyword match", text: "Paste a job post and see exactly which skills and keywords your resume is missing." },
  { icon: PenLine, title: "Bullet rewrites", text: "Weak lines like “Responsible for…” are rewritten into achievement-driven bullets." },
  { icon: FileSearch, title: "Parseability check", text: "Detects scanned PDFs, icon fonts, columns and tables that scramble ATS parsing." },
  { icon: ListChecks, title: "Prioritized fixes", text: "Every issue is ranked critical, warning or tip, with a concrete how-to-fix." },
  { icon: ShieldCheck, title: "Private by design", text: "Runs on your own server. Files are read in memory and never written to disk." },
];

const STEPS = [
  { n: "01", title: "Upload", text: "Drop a PDF or DOCX, or paste plain text." },
  { n: "02", title: "Add the job", text: "Optionally paste the job description you're targeting." },
  { n: "03", title: "Fix & re-scan", text: "Apply the suggestions and watch your score climb." },
];

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="grid-lines absolute inset-0 -z-10" />
        <div className="mx-auto max-w-6xl px-5 pb-10 pt-16 text-center sm:pt-24">
          <div className="fade-up mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-mist">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-lime" /> Free ATS check · no sign-up · instant results
          </div>
          <h1 className="fade-up mx-auto max-w-4xl font-display text-5xl font-bold leading-[1.02] tracking-tight sm:text-7xl" style={{ animationDelay: ".05s" }}>
            See your resume the way <span className="text-gradient">the robots do.</span>
          </h1>
          <p className="fade-up mx-auto mt-6 max-w-2xl text-lg text-mist" style={{ animationDelay: ".1s" }}>
            Get an instant ATS compatibility score, find missing keywords for your target job, and get line-by-line suggestions to land more interviews.
          </p>
        </div>
        <div id="check" className="scroll-mt-24 px-5 pb-24" style={{ animationDelay: ".15s" }}>
          <Analyzer />
        </div>
      </section>

      <section className="border-t border-white/5 py-24">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 lg:grid-cols-2">
          <div>
            <p className="mb-3 font-mono text-xs uppercase tracking-[.2em] text-violet">Resume builder</p>
            <h2 className="font-display text-4xl font-bold tracking-tight">No resume yet? Build one that passes the first time.</h2>
            <p className="mt-4 text-mist">Fill in guided sections and watch a live preview update as you type. Pick from three ATS-safe templates, get writing tips on every bullet, then check your score in one click before downloading a clean PDF.</p>
            <ul className="mt-6 space-y-2.5 text-sm">
              {["Live A4 preview with Modern, Classic and Minimal templates", "Autosaves as you type, plus unlimited resumes and copies", "Bullet tips: weak phrases and missing numbers flagged as you type", "One-click ATS check with your target job description"].map((x) => (
                <li key={x} className="flex gap-2.5"><ListChecks size={17} className="mt-0.5 shrink-0 text-lime" /> {x}</li>
              ))}
            </ul>
            <Link href="/register" className="mt-8 inline-flex items-center gap-2 rounded-xl bg-violet px-5 py-3 font-semibold text-white hover:opacity-90">
              <FilePlus2 size={18} /> Build my resume, free
            </Link>
          </div>
          {/* decorative mock of the builder */}
          <div className="card relative p-5">
            <div className="grid grid-cols-[1fr_1.2fr] gap-4">
              <div className="space-y-2.5">
                {["Personal details", "Experience", "Education", "Skills"].map((s, i) => (
                  <div key={s} className={`rounded-lg border p-3 text-xs ${i === 1 ? "border-lime/40 bg-lime/5 text-lime" : "border-white/5 text-mist"}`}>{s}</div>
                ))}
                <div className="rounded-lg bg-white/5 p-3 text-[11px] text-amber">2/4 bullets have numbers</div>
              </div>
              <div className="rounded-lg bg-white p-4">
                <div className="h-3 w-2/3 rounded bg-blue-600" />
                <div className="mt-1.5 h-1.5 w-1/3 rounded bg-neutral-300" />
                {[0, 1, 2].map((k) => (
                  <div key={k} className="mt-4">
                    <div className="h-1.5 w-1/4 rounded bg-blue-600" />
                    <div className="mt-2 h-1 w-full rounded bg-neutral-200" />
                    <div className="mt-1 h-1 w-5/6 rounded bg-neutral-200" />
                    <div className="mt-1 h-1 w-3/4 rounded bg-neutral-200" />
                  </div>
                ))}
              </div>
            </div>
            <span className="absolute -right-3 -top-3 rounded-xl bg-lime px-3 py-1.5 font-mono text-sm font-bold text-ink-950 shadow-xl">ATS 92</span>
          </div>
        </div>
      </section>

      <section id="how" className="scroll-mt-20 border-t border-white/5 py-24">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mb-14 max-w-2xl">
            <p className="mb-3 font-mono text-xs uppercase tracking-[.2em] text-lime">How it works</p>
            <h2 className="font-display text-4xl font-bold tracking-tight">Three steps to a resume that gets through.</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="card p-6">
                <span className="font-mono text-sm text-lime">{s.n}</span>
                <h3 className="mt-6 font-display text-2xl font-semibold">{s.title}</h3>
                <p className="mt-2 text-mist">{s.text}</p>
              </div>
            ))}
          </div>

          <div className="mt-20 grid gap-px overflow-hidden rounded-2xl border border-white/5 bg-white/5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="group bg-ink-900 p-7 transition hover:bg-ink-800">
                <Icon className="text-white/50 transition group-hover:text-lime" size={22} />
                <h3 className="mt-5 font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-mist">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
