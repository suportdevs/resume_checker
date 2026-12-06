"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, FileText, Loader2, ScanLine, Search, Shield, ShieldOff, Trash2, TrendingUp, Users } from "lucide-react";
import RequireAuth from "@/components/RequireAuth";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages";
import {
  adminAnalyses, adminDeleteResume, adminDeleteUser, adminResumes, adminSetRole, adminStats, adminUsers, deleteReport, scoreColor,
  type AdminResume, type AdminStats, type AdminUser, type HistoryItem,
} from "@/lib/api";

const TABS = ["Overview", "Users", "Resumes", "Scans"] as const;
const TAB_LABEL: Record<(typeof TABS)[number], MessageKey> = { Overview: "adm.overview", Users: "adm.users", Resumes: "adm.resumes", Scans: "adm.scans" };
const GRADES = ["Excellent", "Good", "Fair", "Needs Work"];
const GRADE_SCORE: Record<string, number> = { Excellent: 90, Good: 75, Fair: 60, "Needs Work": 30 };

// Single-series bar chart: one hue, no legend, rounded data-ends, hover tooltip per bar.
function DailyChart({ daily }: { daily: AdminStats["daily"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const { t } = useT();
  const max = Math.max(1, ...daily.map((d) => d.scans));
  const fmt = (day: string) => new Date(day + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return (
    <div>
      <div className="relative flex h-48 items-end gap-[2px] border-b border-white/10">
        {/* recessive gridline at the max value */}
        <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-white/[.06]" />
        <span className="pointer-events-none absolute -top-2 right-0 bg-ink-800 pl-1 text-[10px] text-white/35">{max}</span>
        {daily.map((d, i) => (
          <div key={d.day} className="relative flex h-full flex-1 items-end justify-center" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <div className="w-full max-w-7 rounded-t-[4px] transition-colors" style={{ height: `${(d.scans / max) * 100}%`, minHeight: d.scans ? 3 : 0, background: hover === i ? "#e4ff8f" : "#c8f53c" }} />
            {hover === i && (
              <div className="pointer-events-none absolute bottom-full z-10 mb-2 whitespace-nowrap rounded-lg border border-white/10 bg-ink-950 px-2.5 py-1.5 text-xs shadow-xl">
                <p className="text-mist">{fmt(d.day)}</p>
                <p className="font-semibold text-white">{t("adm.scanCount", { n: d.scans })}</p>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-white/35">
        <span>{daily[0] && fmt(daily[0].day)}</span>
        <span>{t("adm.today")}</span>
      </div>
    </div>
  );
}

function Admin() {
  const { user } = useAuth();
  const { t: tr } = useT();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [resumes, setResumes] = useState<AdminResume[] | null>(null);
  const [scans, setScans] = useState<HistoryItem[] | null>(null);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");

  const fail = (e: Error) => setError(e.message);
  useEffect(() => {
    adminStats().then(setStats).catch(fail);
    adminUsers().then(setUsers).catch(fail);
    adminResumes().then(setResumes).catch(fail);
    adminAnalyses().then(setScans).catch(fail);
  }, []);

  const match = (...fields: (string | null | undefined)[]) => fields.join(" ").toLowerCase().includes(q.toLowerCase());
  const fUsers = useMemo(() => users?.filter((u) => match(u.name, u.email)) ?? [], [users, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const fResumes = useMemo(() => resumes?.filter((r) => match(r.title, r.user_email, r.user_name)) ?? [], [resumes, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const fScans = useMemo(() => scans?.filter((s) => match(s.file_name, s.user_email, s.job_title)) ?? [], [scans, q]); // eslint-disable-line react-hooks/exhaustive-deps

  async function toggleRole(u: AdminUser) {
    const role = u.role === "admin" ? "user" : "admin";
    if (!confirm(tr(role === "admin" ? "adm.grantConfirm" : "adm.revokeConfirm", { email: u.email }))) return;
    try {
      await adminSetRole(u.id, role);
      setUsers((l) => l?.map((x) => (x.id === u.id ? { ...x, role } : x)) ?? null);
    } catch (e) { fail(e as Error); }
  }
  async function removeUser(u: AdminUser) {
    if (!confirm(tr("adm.deleteUserConfirm", { email: u.email, r: u.resumeCount, s: u.scanCount }))) return;
    try {
      await adminDeleteUser(u.id);
      setUsers((l) => l?.filter((x) => x.id !== u.id) ?? null);
      setResumes((l) => l?.filter((r) => r.user_email !== u.email) ?? null);
      setScans((l) => l?.filter((s) => s.user_email !== u.email) ?? null);
    } catch (e) { fail(e as Error); }
  }
  async function removeResume(r: AdminResume) {
    if (!confirm(tr("adm.deleteResumeConfirm", { title: r.title, email: r.user_email }))) return;
    try { await adminDeleteResume(r.id); setResumes((l) => l?.filter((x) => x.id !== r.id) ?? null); } catch (e) { fail(e as Error); }
  }
  async function removeScan(s: HistoryItem) {
    if (!confirm(tr("adm.deleteScanConfirm", { name: s.file_name }))) return;
    try { await deleteReport(s.id); setScans((l) => l?.filter((x) => x.id !== s.id) ?? null); } catch (e) { fail(e as Error); }
  }

  const t = stats?.totals;
  const gradeTotal = stats?.grades.reduce((a, g) => a + g.count, 0) || 0;
  const th = "px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-mist";
  const td = "px-4 py-3";
  const spinner = <div className="flex justify-center py-16"><Loader2 className="animate-spin text-lime" /></div>;

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 flex items-center gap-1.5 font-mono text-xs uppercase tracking-[.2em] text-lime"><Shield size={13} /> {tr("adm.eyebrow")}</p>
          <h1 className="font-display text-4xl font-bold tracking-tight">{tr("adm.title")}</h1>
        </div>
        {tab !== "Overview" && (
          <div className="relative w-full sm:w-72">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("adm.search")}
              className="w-full rounded-xl border border-white/10 bg-ink-800/60 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-lime/50" />
          </div>
        )}
      </div>

      <div className="mb-6 flex gap-1 overflow-x-auto border-b border-white/5">
        {TABS.map((x) => (
          <button key={x} onClick={() => { setTab(x); setQ(""); }} className={`relative whitespace-nowrap px-4 py-3 text-sm font-medium ${tab === x ? "text-white" : "text-mist hover:text-white"}`}>
            {tr(TAB_LABEL[x])}
            {x === "Users" && users && <span className="ml-1.5 rounded-full bg-white/10 px-1.5 text-xs">{users.length}</span>}
            {x === "Resumes" && resumes && <span className="ml-1.5 rounded-full bg-white/10 px-1.5 text-xs">{resumes.length}</span>}
            {x === "Scans" && scans && <span className="ml-1.5 rounded-full bg-white/10 px-1.5 text-xs">{scans.length}</span>}
            {tab === x && <span className="absolute inset-x-3 -bottom-px h-0.5 rounded bg-lime" />}
          </button>
        ))}
      </div>

      {error && <p className="mb-4 rounded-xl border border-coral/30 bg-coral/10 px-4 py-3 text-sm text-coral">{error}</p>}

      {tab === "Overview" && (!t ? spinner : (
        <div className="fade-up space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { icon: Users, label: tr("adm.users"), value: t.users, sub: tr("adm.thisWeek", { n: t.new_users_7d }) },
              { icon: FileText, label: tr("adm.resumesBuilt"), value: t.resumes, sub: tr("adm.acrossUsers") },
              { icon: ScanLine, label: tr("adm.atsScans"), value: t.scans, sub: tr("adm.thisWeek", { n: t.scans_7d }) },
              { icon: TrendingUp, label: tr("adm.avgScore"), value: t.avg_score, sub: tr("adm.allScans"), color: t.scans ? scoreColor(t.avg_score) : undefined },
            ].map(({ icon: Icon, label, value, sub, color }) => (
              <div key={label} className="card p-5">
                <div className="flex items-center justify-between text-mist"><span className="text-xs uppercase tracking-wider">{label}</span><Icon size={16} /></div>
                <p className="mt-2 font-display text-3xl font-bold" style={{ color }}>{value}</p>
                <p className="text-xs text-mist">{sub}</p>
              </div>
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="card p-6">
              <h2 className="font-semibold">{tr("adm.perDay")}</h2>
              <p className="mb-6 text-xs text-mist">{tr("adm.last14")}</p>
              <DailyChart daily={stats!.daily} />
            </div>
            <div className="card p-6">
              <h2 className="font-semibold">{tr("adm.grades")}</h2>
              <p className="mb-5 text-xs text-mist">{tr("adm.gradesSub")}</p>
              <div className="space-y-4">
                {GRADES.map((g) => {
                  const count = stats!.grades.find((x) => x.grade === g)?.count ?? 0;
                  const pct = gradeTotal ? Math.round((count / gradeTotal) * 100) : 0;
                  return (
                    <div key={g}>
                      <div className="mb-1.5 flex justify-between text-sm"><span>{g}</span><span className="text-mist">{count} · {pct}%</span></div>
                      <div className="h-2 rounded-full bg-white/[.06]"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: scoreColor(GRADE_SCORE[g]) }} /></div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ))}

      {tab === "Users" && (!users ? spinner : (
        <div className="card overflow-x-auto fade-up">
          <table className="w-full min-w-[700px] text-sm">
            <thead className="border-b border-white/5"><tr><th className={th}>{tr("adm.user")}</th><th className={th}>{tr("adm.role")}</th><th className={th}>{tr("adm.resumes")}</th><th className={th}>{tr("adm.scans")}</th><th className={th}>{tr("adm.joined")}</th><th className={th} /></tr></thead>
            <tbody className="divide-y divide-white/5">
              {fUsers.map((u) => (
                <tr key={u.id} className="hover:bg-white/[.02]">
                  <td className={td}>
                    <div className="flex items-center gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-violet/20 font-semibold text-violet">{u.name[0]?.toUpperCase()}</span>
                      <div className="min-w-0"><p className="truncate font-medium">{u.name}{u.id === user!.id && <span className="ml-1.5 text-xs text-mist">{tr("adm.you")}</span>}</p><p className="truncate text-xs text-mist">{u.email}</p></div>
                    </div>
                  </td>
                  <td className={td}>
                    <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${u.role === "admin" ? "bg-lime/10 text-lime" : "bg-white/5 text-mist"}`}>{u.role}</span>
                  </td>
                  <td className={td}>{u.resumeCount}</td>
                  <td className={td}>{u.scanCount}</td>
                  <td className={`${td} text-mist`}>{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td className={`${td} text-right`}>
                    {u.id !== user!.id && (
                      <div className="flex justify-end gap-1">
                        <button onClick={() => toggleRole(u)} title={u.role === "admin" ? tr("adm.removeAdmin") : tr("adm.makeAdmin")} className="rounded-lg p-2 text-white/40 hover:bg-white/5 hover:text-lime">
                          {u.role === "admin" ? <ShieldOff size={16} /> : <Shield size={16} />}
                        </button>
                        <button onClick={() => removeUser(u)} title={tr("adm.deleteUser")} className="rounded-lg p-2 text-white/40 hover:bg-coral/10 hover:text-coral"><Trash2 size={16} /></button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {fUsers.length === 0 && <p className="p-8 text-center text-sm text-mist">{tr("adm.noUsers")}</p>}
        </div>
      ))}

      {tab === "Resumes" && (!resumes ? spinner : (
        <div className="card overflow-x-auto fade-up">
          <table className="w-full min-w-[700px] text-sm">
            <thead className="border-b border-white/5"><tr><th className={th}>{tr("adm.resume")}</th><th className={th}>{tr("adm.owner")}</th><th className={th}>{tr("adm.template")}</th><th className={th}>{tr("adm.lastAts")}</th><th className={th}>{tr("adm.updated")}</th><th className={th} /></tr></thead>
            <tbody className="divide-y divide-white/5">
              {fResumes.map((r) => (
                <tr key={r.id} className="hover:bg-white/[.02]">
                  <td className={`${td} font-medium`}>{r.title}</td>
                  <td className={td}><p>{r.user_name}</p><p className="text-xs text-mist">{r.user_email}</p></td>
                  <td className={`${td} capitalize text-mist`}>{r.template}</td>
                  <td className={td}>{r.last_score !== null ? <span className="font-mono font-semibold" style={{ color: scoreColor(r.last_score) }}>{r.last_score}</span> : <span className="text-white/30">–</span>}</td>
                  <td className={`${td} text-mist`}>{new Date(r.updated_at).toLocaleDateString()}</td>
                  <td className={`${td} text-right`}>
                    <button onClick={() => removeResume(r)} title={tr("adm.deleteResume")} className="rounded-lg p-2 text-white/40 hover:bg-coral/10 hover:text-coral"><Trash2 size={16} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {fResumes.length === 0 && <p className="p-8 text-center text-sm text-mist">{tr("adm.noResumes")}</p>}
        </div>
      ))}

      {tab === "Scans" && (!scans ? spinner : (
        <div className="card overflow-x-auto fade-up">
          <table className="w-full min-w-[700px] text-sm">
            <thead className="border-b border-white/5"><tr><th className={th}>{tr("adm.score")}</th><th className={th}>{tr("adm.file")}</th><th className={th}>{tr("adm.user")}</th><th className={th}>{tr("adm.match")}</th><th className={th}>{tr("adm.date")}</th><th className={th} /></tr></thead>
            <tbody className="divide-y divide-white/5">
              {fScans.map((s) => (
                <tr key={s.id} className="hover:bg-white/[.02]">
                  <td className={td}><span className="font-mono font-semibold" style={{ color: scoreColor(s.score) }}>{s.score}</span> <span className="text-xs text-mist">{s.grade}</span></td>
                  <td className={td}><p className="max-w-56 truncate">{s.file_name}</p>{s.job_title && <p className="max-w-56 truncate text-xs text-mist">{s.job_title}</p>}</td>
                  <td className={`${td} text-mist`}>{s.user_email ?? <span className="text-white/30">{tr("adm.guest")}</span>}</td>
                  <td className={`${td} text-mist`}>{s.match_rate !== null ? `${s.match_rate}%` : "–"}</td>
                  <td className={`${td} text-mist`}>{new Date(s.created_at).toLocaleString()}</td>
                  <td className={`${td} text-right`}>
                    <div className="flex justify-end gap-1">
                      <Link href={`/report/${s.id}`} title={tr("adm.openReport")} className="rounded-lg p-2 text-white/40 hover:bg-white/5 hover:text-white"><ArrowUpRight size={16} /></Link>
                      <button onClick={() => removeScan(s)} title={tr("adm.deleteScan")} className="rounded-lg p-2 text-white/40 hover:bg-coral/10 hover:text-coral"><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {fScans.length === 0 && <p className="p-8 text-center text-sm text-mist">{tr("adm.noScans")}</p>}
        </div>
      ))}
    </div>
  );
}

export default function AdminPage() {
  return <RequireAuth admin><Admin /></RequireAuth>;
}
