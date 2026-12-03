"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Database, FileText, Loader2, Search, Trash2 } from "lucide-react";
import { deleteReport, listReports, scoreColor, type HistoryItem } from "@/lib/api";
import RequireAuth from "@/components/RequireAuth";

export default function HistoryPage() {
  return <RequireAuth><History /></RequireAuth>;
}

function History() {
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    listReports().then(setItems).catch((e: Error) => setError(e.message));
  }, []);

  const filtered = useMemo(
    () => (items ?? []).filter((i) => `${i.file_name} ${i.job_title ?? ""}`.toLowerCase().includes(q.toLowerCase())),
    [items, q]
  );

  async function remove(id: string) {
    if (!confirm("Delete this report permanently?")) return;
    const prev = items;
    setItems((list) => list?.filter((i) => i.id !== id) ?? null); // optimistic
    try { await deleteReport(id); } catch (e) { setItems(prev); alert((e as Error).message); }
  }

  const best = items?.length ? Math.max(...items.map((i) => i.score)) : null;

  return (
    <div className="mx-auto max-w-5xl px-5 py-12">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 font-mono text-xs uppercase tracking-[.2em] text-lime">History</p>
          <h1 className="font-display text-4xl font-bold tracking-tight">Your scans</h1>
          {best !== null && <p className="mt-1 text-sm text-mist">{items!.length} reports · best score <span style={{ color: scoreColor(best) }}>{best}</span></p>}
        </div>
        {!!items?.length && (
          <div className="relative w-full sm:w-72">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by file or job…"
              className="w-full rounded-xl border border-white/10 bg-ink-800/60 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-lime/50" />
          </div>
        )}
      </div>

      {error ? (
        <div className="card flex flex-col items-center p-10 text-center">
          <Database className="mb-3 text-amber" />
          <p className="font-semibold">Couldn&apos;t load history</p>
          <p className="mt-1 max-w-md text-sm text-mist">{error}</p>
        </div>
      ) : items === null ? (
        <div className="flex justify-center py-20"><Loader2 className="animate-spin text-lime" /></div>
      ) : items.length === 0 ? (
        <div className="card flex flex-col items-center p-12 text-center">
          <FileText className="mb-3 text-white/30" size={32} />
          <p className="font-semibold">No scans yet</p>
          <p className="mt-1 text-sm text-mist">Your reports will appear here after your first scan.</p>
          <Link href="/#check" className="mt-5 rounded-xl bg-lime px-5 py-2.5 text-sm font-semibold text-ink-950">Scan a resume</Link>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((i) => (
            <div key={i.id} className="card group flex items-center gap-4 p-4 transition hover:border-white/15">
              <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl font-display text-xl font-bold" style={{ background: `${scoreColor(i.score)}1a`, color: scoreColor(i.score) }}>
                {i.score}
              </div>
              <Link href={`/report/${i.id}`} className="min-w-0 flex-1">
                <p className="truncate font-medium group-hover:text-lime">{i.file_name}</p>
                <p className="truncate text-xs text-mist">
                  {new Date(i.created_at).toLocaleString()} · {i.grade}
                  {i.job_title && <> · {i.job_title}</>}
                  {i.match_rate !== null && <> · {i.match_rate}% keyword match</>}
                </p>
              </Link>
              <button onClick={() => remove(i.id)} aria-label="Delete report" className="rounded-lg p-2 text-white/30 hover:bg-coral/10 hover:text-coral">
                <Trash2 size={17} />
              </button>
              <Link href={`/report/${i.id}`} aria-label="Open report" className="rounded-lg p-2 text-white/30 hover:bg-white/5 hover:text-white">
                <ArrowUpRight size={17} />
              </Link>
            </div>
          ))}
          {filtered.length === 0 && <p className="py-10 text-center text-sm text-mist">No reports match “{q}”.</p>}
        </div>
      )}
    </div>
  );
}
