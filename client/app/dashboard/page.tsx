"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Copy, FilePlus2, FileText, Loader2, MoreHorizontal, Pencil, ScanLine, Sparkles, Trash2, X } from "lucide-react";
import RequireAuth from "@/components/RequireAuth";
import DownloadMenu from "@/components/builder/DownloadMenu";
import { useAuth } from "@/lib/auth";
import {
  createResume, deleteResume, duplicateResume, listReports, listResumes, scoreColor,
  type HistoryItem, type ResumeListItem,
} from "@/lib/api";
import { emptyResume, sampleResume } from "@/lib/resume";

const timeAgo = (iso: string) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(iso).toLocaleDateString();
};

function ResumeCard({ r, onDuplicate, onDelete }: { r: ResumeListItem; onDuplicate: () => void; onDelete: () => void }) {
  const [menu, setMenu] = useState(false);
  return (
    <div className="card group relative flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:border-white/15">
      {/* mini "paper" thumbnail in the resume's accent color */}
      <Link href={`/builder/${r.id}`} className="relative block h-44 overflow-hidden bg-ink-800/60 p-5">
        <div className="mx-auto h-full w-[70%] rounded-t-md bg-white p-3 shadow-xl transition group-hover:scale-[1.03]">
          <div className="h-2 w-1/2 rounded" style={{ background: r.accent }} />
          <div className="mt-1 h-1 w-1/3 rounded bg-neutral-300" />
          {[0, 1, 2].map((k) => (
            <div key={k} className="mt-3">
              <div className="h-1 w-1/4 rounded" style={{ background: r.template === "classic" ? "#333" : r.accent }} />
              <div className="mt-1.5 h-0.5 w-full rounded bg-neutral-200" />
              <div className="mt-1 h-0.5 w-5/6 rounded bg-neutral-200" />
              <div className="mt-1 h-0.5 w-4/6 rounded bg-neutral-200" />
            </div>
          ))}
        </div>
        {r.last_score !== null && (
          <span className="absolute right-3 top-3 rounded-lg px-2 py-1 font-mono text-xs font-bold" style={{ background: "#07080ccc", color: scoreColor(r.last_score) }}>
            ATS {r.last_score}
          </span>
        )}
      </Link>
      <div className="flex items-start gap-2 p-4">
        <Link href={`/builder/${r.id}`} className="min-w-0 flex-1">
          <p className="truncate font-medium group-hover:text-lime">{r.title}</p>
          <p className="truncate text-xs text-mist">{r.job_title || r.full_name || "No title yet"} · {r.template} · {timeAgo(r.updated_at)}</p>
        </Link>
        <DownloadMenu resumeId={r.id} variant="compact" onError={(m) => alert(m)} />
        <div className="relative">
          <button onClick={() => setMenu(!menu)} onBlur={() => setTimeout(() => setMenu(false), 150)} className="rounded-lg p-1.5 text-mist hover:bg-white/5 hover:text-white" aria-label="More actions">
            <MoreHorizontal size={18} />
          </button>
          {menu && (
            <div className="card menu-solid absolute bottom-full right-0 z-10 mb-1 w-40 p-1 text-sm shadow-2xl">
              <Link href={`/builder/${r.id}`} className="flex items-center gap-2 rounded-md px-2.5 py-2 hover:bg-white/5"><Pencil size={14} /> Edit</Link>
              <button onMouseDown={onDuplicate} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 hover:bg-white/5"><Copy size={14} /> Duplicate</button>
              <button onMouseDown={onDelete} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-coral hover:bg-coral/10"><Trash2 size={14} /> Delete</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Dashboard() {
  const { user } = useAuth();
  const router = useRouter();
  const [resumes, setResumes] = useState<ResumeListItem[] | null>(null);
  const [scans, setScans] = useState<HistoryItem[]>([]);
  const [error, setError] = useState("");
  const [picker, setPicker] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    listResumes().then(setResumes).catch((e: Error) => setError(e.message));
    listReports().then(setScans).catch(() => setScans([]));
  }, []);

  async function create(kind: "blank" | "sample") {
    setCreating(true);
    try {
      const data = kind === "sample" ? sampleResume(user!.name, user!.email) : emptyResume(user!.name, user!.email);
      const r = await createResume({ title: kind === "sample" ? "My Resume (example)" : "Untitled resume", data });
      router.push(`/builder/${r.id}`);
    } catch (e) {
      setError((e as Error).message);
    }
    // Next keeps visited pages alive (state preserved), so reset or the modal reappears on "back".
    setCreating(false);
    setPicker(false);
  }

  async function duplicate(id: string) {
    try {
      const r = await duplicateResume(id);
      setResumes((l) => [{ ...r, full_name: r.data.personal?.fullName ?? null, job_title: r.data.personal?.title ?? null }, ...(l ?? [])]);
    } catch (e) { setError((e as Error).message); }
  }

  async function remove(id: string) {
    if (!confirm("Delete this resume permanently?")) return;
    const prev = resumes;
    setResumes((l) => l?.filter((r) => r.id !== id) ?? null);
    try { await deleteResume(id); } catch (e) { setResumes(prev); setError((e as Error).message); }
  }

  const best = scans.length ? Math.max(...scans.map((s) => s.score)) : null;
  const avg = scans.length ? Math.round(scans.reduce((a, s) => a + s.score, 0) / scans.length) : null;

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end fade-up">
        <div>
          <p className="mb-2 font-mono text-xs uppercase tracking-[.2em] text-lime">Dashboard</p>
          <h1 className="font-display text-4xl font-bold tracking-tight">Hi, {user!.name.split(" ")[0]} 👋</h1>
          <p className="mt-1 text-mist">Build, tailor and score your resumes in one place.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/#check" className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm hover:bg-white/5"><ScanLine size={16} /> Scan a file</Link>
          <button onClick={() => setPicker(true)} className="inline-flex items-center gap-2 rounded-xl bg-lime px-4 py-2.5 text-sm font-semibold text-ink-950 hover:bg-lime-soft"><FilePlus2 size={16} /> New resume</button>
        </div>
      </div>

      <div className="mb-10 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Resumes", resumes?.length ?? "–", "#c8f53c"],
          ["ATS scans", scans.length, "#8f7cff"],
          ["Best score", best ?? "–", best !== null ? scoreColor(best) : "#9aa3b8"],
          ["Average score", avg ?? "–", avg !== null ? scoreColor(avg) : "#9aa3b8"],
        ].map(([l, v, c]) => (
          <div key={l as string} className="card p-5">
            <p className="text-xs uppercase tracking-wider text-mist">{l}</p>
            <p className="mt-2 font-display text-3xl font-bold" style={{ color: c as string }}>{v}</p>
          </div>
        ))}
      </div>

      {error && <p className="mb-4 rounded-xl border border-coral/30 bg-coral/10 px-4 py-3 text-sm text-coral">{error}</p>}

      <h2 className="mb-4 font-display text-xl font-semibold">My resumes</h2>
      {resumes === null ? (
        <div className="flex justify-center py-16"><Loader2 className="animate-spin text-lime" /></div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <button onClick={() => setPicker(true)} className="flex min-h-64 flex-col items-center justify-center rounded-[1.25rem] border-2 border-dashed border-white/10 text-mist transition hover:border-lime/50 hover:text-lime">
            <FilePlus2 size={28} />
            <p className="mt-3 font-medium">Create new resume</p>
            <p className="text-xs">ATS-friendly templates</p>
          </button>
          {resumes.map((r) => <ResumeCard key={r.id} r={r} onDuplicate={() => duplicate(r.id)} onDelete={() => remove(r.id)} />)}
        </div>
      )}

      <div className="mb-4 mt-12 flex items-center justify-between">
        <h2 className="font-display text-xl font-semibold">Recent scans</h2>
        {scans.length > 0 && <Link href="/history" className="text-sm text-mist hover:text-lime">View all →</Link>}
      </div>
      {scans.length === 0 ? (
        <p className="card p-8 text-center text-sm text-mist">No scans yet. Run an ATS check from the builder or <Link href="/#check" className="text-lime">upload a file</Link>.</p>
      ) : (
        <div className="space-y-2">
          {scans.slice(0, 5).map((s) => (
            <Link key={s.id} href={`/report/${s.id}`} className="card group flex items-center gap-4 p-3.5 hover:border-white/15">
              <span className="grid h-11 w-11 place-items-center rounded-lg font-display font-bold" style={{ background: `${scoreColor(s.score)}1a`, color: scoreColor(s.score) }}>{s.score}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium group-hover:text-lime">{s.file_name}</p>
                <p className="truncate text-xs text-mist">{timeAgo(s.created_at)} · {s.grade}{s.match_rate !== null && ` · ${s.match_rate}% match`}</p>
              </div>
              <ArrowUpRight size={16} className="text-white/30" />
            </Link>
          ))}
        </div>
      )}

      {picker && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => !creating && setPicker(false)}>
          <div className="card w-full max-w-xl p-6 fade-up" style={{ animationDuration: ".25s" }} onClick={(e) => e.stopPropagation()}>
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold">Start a new resume</h2>
              <button onClick={() => setPicker(false)} className="rounded-lg p-1.5 text-mist hover:bg-white/5"><X size={18} /></button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <button disabled={creating} onClick={() => create("blank")} className="rounded-xl border border-white/10 p-5 text-left transition hover:border-lime/50 hover:bg-lime/5 disabled:opacity-50">
                <FileText className="text-lime" />
                <p className="mt-3 font-semibold">Blank resume</p>
                <p className="mt-1 text-sm text-mist">Start from scratch with guided sections.</p>
              </button>
              <button disabled={creating} onClick={() => create("sample")} className="rounded-xl border border-white/10 p-5 text-left transition hover:border-violet/50 hover:bg-violet/5 disabled:opacity-50">
                <Sparkles className="text-violet" />
                <p className="mt-3 font-semibold">Start from example</p>
                <p className="mt-1 text-sm text-mist">A high-scoring sample you can edit.</p>
              </button>
            </div>
            {creating && <p className="mt-4 flex items-center justify-center gap-2 text-sm text-mist"><Loader2 size={15} className="animate-spin" /> Creating…</p>}
          </div>
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return <RequireAuth><Dashboard /></RequireAuth>;
}
