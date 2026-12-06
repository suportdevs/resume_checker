"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertOctagon, AlertTriangle, ArrowRight, Check, CheckCircle2, ChevronDown, Copy, Eye, Lightbulb,
  Mail, MapPin, Phone, Printer, RotateCcw, Sparkles, X, Globe, Link2, Code2,
} from "lucide-react";
import type { AnalysisResponse, Issue, Severity } from "@/lib/api";
import { scoreColor } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages";

const SEV: Record<Severity, { label: MessageKey; icon: typeof AlertOctagon; cls: string; dot: string }> = {
  critical: { label: "rep.critical", icon: AlertOctagon, cls: "text-coral bg-coral/10 border-coral/25", dot: "bg-coral" },
  warning: { label: "rep.warning", icon: AlertTriangle, cls: "text-amber bg-amber/10 border-amber/25", dot: "bg-amber" },
  tip: { label: "rep.tip", icon: Lightbulb, cls: "text-sky bg-sky/10 border-sky/25", dot: "bg-sky" },
};

function ScoreRing({ score }: { score: number }) {
  const { t } = useT();
  const [shown, setShown] = useState(0);
  // count-up animation for the score number and ring
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 1100);
      setShown(Math.round(score * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [score]);
  const r = 70;
  const c = 2 * Math.PI * r;
  const color = scoreColor(score);
  return (
    <div className="relative h-48 w-48">
      <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90">
        <circle cx="90" cy="90" r={r} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="14" />
        <circle cx="90" cy="90" r={r} fill="none" stroke={color} strokeWidth="14" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c - (c * shown) / 100} style={{ filter: `drop-shadow(0 0 10px ${color}66)` }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-6xl font-bold tabular-nums" style={{ color }}>{shown}</span>
        <span className="text-xs uppercase tracking-widest text-mist">{t("rep.atsScore")}</span>
      </div>
    </div>
  );
}

function IssueCard({ issue, defaultOpen }: { issue: Issue; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const { t } = useT();
  const s = SEV[issue.severity];
  const Icon = s.icon;
  return (
    <div className="card overflow-hidden">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-4 p-4 text-left">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg border ${s.cls}`}><Icon size={17} /></span>
        <div className="min-w-0 flex-1">
          <p className="font-medium">{issue.title}</p>
          <p className="text-xs capitalize text-mist">{t(s.label)} · {issue.category}</p>
        </div>
        <ChevronDown size={18} className={`shrink-0 text-mist transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-white/5 px-4 pb-4 pt-3 text-sm sm:pl-[4.25rem]">
          <p className="text-mist">{issue.detail}</p>
          <div className="flex gap-2.5 rounded-xl bg-lime/[.07] p-3 text-lime-soft">
            <Sparkles size={16} className="mt-0.5 shrink-0 text-lime" />
            <p><span className="font-semibold text-lime">{t("rep.howToFix")}</span>{issue.fix}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  const { t } = useT();
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}
      className="no-print inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-mist hover:border-lime/40 hover:text-lime"
    >
      {done ? <Check size={13} /> : <Copy size={13} />} {done ? t("rep.copied") : t("rep.copy")}
    </button>
  );
}

const TABS = ["Fixes", "Keywords", "Rewrites", "Details"] as const;
const TAB_LABEL: Record<(typeof TABS)[number], MessageKey> = { Fixes: "rep.tabFixes", Keywords: "rep.tabKeywords", Rewrites: "rep.tabRewrites", Details: "rep.tabDetails" };

export default function Report({ data }: { data: AnalysisResponse }) {
  const r = data.result;
  const { t } = useT();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Fixes");
  const [filter, setFilter] = useState<Severity | "all">("all");
  const issues = r.issues.filter((i) => filter === "all" || i.severity === filter);
  const color = scoreColor(r.summary.score);

  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      {/* header */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end fade-up">
        <div>
          <p className="mb-2 font-mono text-xs uppercase tracking-[.2em] text-lime">{t("rep.eyebrow")}</p>
          <h1 className="max-w-2xl truncate font-display text-3xl font-bold tracking-tight sm:text-4xl">{r.fileName}</h1>
          <p className="mt-1 text-sm text-mist">
            {new Date(data.createdAt).toLocaleString()} {r.summary.jobTitle && <>· {t("rep.target")} <span className="text-white">{r.summary.jobTitle}</span></>}
            {!data.saved && <span className="ml-2 rounded bg-amber/10 px-1.5 py-0.5 text-xs text-amber">{t("rep.notSaved")}</span>}
          </p>
        </div>
        <div className="no-print flex gap-2">
          <button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm hover:bg-white/5">
            <Printer size={16} /> {t("rep.savePdf")}
          </button>
          <Link href="/#check" className="inline-flex items-center gap-2 rounded-xl bg-lime px-4 py-2.5 text-sm font-semibold text-ink-950 hover:bg-lime-soft">
            <RotateCcw size={16} /> {t("rep.rescan")}
          </Link>
        </div>
      </div>

      {/* overview */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="card relative overflow-hidden p-6 fade-up">
          <div className="absolute -right-24 -top-24 h-64 w-64 rounded-full opacity-20 blur-3xl" style={{ background: color }} />
          <div className="flex flex-col items-center gap-6 sm:flex-row lg:flex-col xl:flex-row">
            <ScoreRing score={r.summary.score} />
            <div className="flex-1 text-center sm:text-left lg:text-center xl:text-left">
              <span className="inline-block rounded-full px-3 py-1 text-sm font-semibold" style={{ background: `${color}1f`, color }}>{r.summary.grade}</span>
              <p className="mt-3 text-sm leading-relaxed text-mist">{r.summary.verdict}</p>
              <div className="mt-5 flex justify-center gap-2 sm:justify-start lg:justify-center xl:justify-start">
                {(["critical", "warning", "tip"] as Severity[]).map((s) => (
                  <div key={s} className="rounded-xl bg-white/[.04] px-3 py-2 text-center">
                    <p className="font-display text-xl font-bold">{r.summary.counts[s]}</p>
                    <p className="flex items-center gap-1 text-[11px] text-mist"><span className={`h-1.5 w-1.5 rounded-full ${SEV[s].dot}`} />{t(SEV[s].label)}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="card p-6 fade-up" style={{ animationDelay: ".08s" }}>
          <h2 className="mb-5 font-display text-lg font-semibold">{t("rep.breakdown")}</h2>
          <div className="space-y-4">
            {r.categories.map((c) => (
              <div key={c.key} title={c.description}>
                <div className="mb-1.5 flex items-baseline justify-between text-sm">
                  <span>{c.label} <span className="text-xs text-white/35">· {t("rep.weight", { n: c.weight })}</span></span>
                  <span className="font-mono font-semibold" style={{ color: scoreColor(c.score) }}>{c.score}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/[.06]">
                  <div className="h-full rounded-full transition-[width] duration-1000" style={{ width: `${c.score}%`, background: scoreColor(c.score) }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {r.strengths.length > 0 && (
        <div className="card mt-4 p-6 fade-up" style={{ animationDelay: ".12s" }}>
          <h2 className="mb-4 font-display text-lg font-semibold">{t("rep.strengths")}</h2>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {r.strengths.map((s) => (
              <li key={s} className="flex gap-2.5 text-sm"><CheckCircle2 size={17} className="mt-0.5 shrink-0 text-lime" /> {s}</li>
            ))}
          </ul>
        </div>
      )}

      {/* tabs */}
      <div className="no-print sticky top-16 z-30 -mx-5 mt-10 border-b border-white/5 bg-ink-950/80 px-5 backdrop-blur-xl">
        <div className="flex gap-1 overflow-x-auto">
          {TABS.map((x) => (
            <button key={x} onClick={() => setTab(x)} className={`relative whitespace-nowrap px-4 py-3.5 text-sm font-medium transition ${tab === x ? "text-white" : "text-mist hover:text-white"}`}>
              {t(TAB_LABEL[x])}
              {x === "Fixes" && <span className="ml-1.5 rounded-full bg-white/10 px-1.5 text-xs">{r.issues.length}</span>}
              {x === "Rewrites" && r.rewrites.length > 0 && <span className="ml-1.5 rounded-full bg-white/10 px-1.5 text-xs">{r.rewrites.length}</span>}
              {tab === x && <span className="absolute inset-x-3 -bottom-px h-0.5 rounded bg-lime" />}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        {tab === "Fixes" && (
          <div className="fade-up">
            <div className="mb-4 flex flex-wrap gap-2">
              {(["all", "critical", "warning", "tip"] as const).map((f) => (
                <button key={f} onClick={() => setFilter(f)} className={`rounded-full border px-3.5 py-1.5 text-xs capitalize transition ${filter === f ? "border-lime/50 bg-lime/10 text-lime" : "border-white/10 text-mist hover:text-white"}`}>
                  {f === "all" ? `${t("rep.all")} (${r.issues.length})` : `${t(SEV[f].label)} (${r.summary.counts[f]})`}
                </button>
              ))}
            </div>
            <div className="space-y-2.5">
              {issues.map((i, idx) => <IssueCard key={i.id} issue={i} defaultOpen={idx < 3 && i.severity !== "tip"} />)}
              {issues.length === 0 && <p className="card p-8 text-center text-mist">{t("rep.nothing")}</p>}
            </div>
          </div>
        )}

        {tab === "Keywords" && (
          <div className="fade-up space-y-4">
            {r.keywords.provided ? (
              <>
                <div className="card flex flex-col items-center gap-6 p-6 sm:flex-row">
                  <div className="text-center">
                    <p className="font-display text-5xl font-bold" style={{ color: scoreColor(r.keywords.matchRate ?? 0) }}>{r.keywords.matchRate}%</p>
                    <p className="text-xs uppercase tracking-widest text-mist">{t("rep.keywordMatch")}</p>
                  </div>
                  <p className="text-sm text-mist sm:border-l sm:border-white/10 sm:pl-6">
                    {t("rep.kwFound1")}<b className="text-white">{r.keywords.matched.length + r.keywords.missing.length}</b>{t("rep.kwFound2")}<b className="text-lime">{r.keywords.matched.length}</b>{t("rep.kwFound3")}
                  </p>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="card p-6">
                    <h3 className="mb-4 flex items-center gap-2 font-semibold"><X size={17} className="text-coral" /> {t("rep.missing", { n: r.keywords.missing.length })}</h3>
                    <div className="flex flex-wrap gap-2">
                      {r.keywords.missing.map((k) => (
                        <span key={k.term} className="rounded-lg border border-coral/25 bg-coral/[.08] px-2.5 py-1 text-sm text-coral">
                          {k.term}{k.count > 1 && <span className="ml-1 text-xs opacity-60">×{k.count}</span>}
                        </span>
                      ))}
                      {r.keywords.missing.length === 0 && <p className="text-sm text-mist">{t("rep.noneMissing")}</p>}
                    </div>
                  </div>
                  <div className="card p-6">
                    <h3 className="mb-4 flex items-center gap-2 font-semibold"><Check size={17} className="text-lime" /> {t("rep.matched", { n: r.keywords.matched.length })}</h3>
                    <div className="flex flex-wrap gap-2">
                      {r.keywords.matched.map((k) => (
                        <span key={k.term} className="rounded-lg border border-lime/25 bg-lime/[.08] px-2.5 py-1 text-sm text-lime">{k.term}</span>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="card p-8 text-center">
                <Sparkles className="mx-auto mb-3 text-violet" />
                <h3 className="font-display text-xl font-semibold">{t("rep.tailoredTitle")}</h3>
                <p className="mx-auto mt-2 max-w-md text-sm text-mist">{t("rep.tailoredText")}</p>
                <Link href="/#check" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">{t("rep.addJd")} <ArrowRight size={16} /></Link>
              </div>
            )}
            <div className="card p-6">
              <h3 className="mb-1 font-semibold">{t("rep.skillsDetected", { n: r.keywords.resumeSkills.length })}</h3>
              <p className="mb-4 text-xs text-mist">{t("rep.skillsSub")}</p>
              <div className="flex flex-wrap gap-2">
                {r.keywords.resumeSkills.map((s) => <span key={s} className="rounded-lg bg-white/[.06] px-2.5 py-1 text-sm">{s}</span>)}
                {r.keywords.resumeSkills.length === 0 && <p className="text-sm text-mist">{t("rep.noSkills")}</p>}
              </div>
            </div>
          </div>
        )}

        {tab === "Rewrites" && (
          <div className="fade-up space-y-3">
            <p className="text-sm text-mist">{t("rep.rewritesIntro1")} <span className="text-lime">{t("rep.rewritesHint")}</span> {t("rep.rewritesIntro2")}</p>
            {r.rewrites.map((w, i) => (
              <div key={i} className="card p-5">
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl bg-coral/[.06] p-4">
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-coral">{t("rep.before")}</p>
                    <p className="text-sm text-white/70 line-through decoration-coral/40">{w.original}</p>
                  </div>
                  <div className="rounded-xl bg-lime/[.06] p-4">
                    <div className="mb-1.5 flex items-center justify-between">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-lime">{t("rep.after")}</p>
                      <CopyButton text={w.improved} />
                    </div>
                    <p className="text-sm">{w.improved.split(/(\[[^\]]+\])/).map((part, j) => part.startsWith("[") ? <span key={j} className="text-lime">{part}</span> : part)}</p>
                  </div>
                </div>
                <p className="mt-3 flex gap-2 text-xs text-mist"><Lightbulb size={14} className="shrink-0 text-amber" /> {w.reason}</p>
              </div>
            ))}
            {r.rewrites.length === 0 && <p className="card p-8 text-center text-mist">{t("rep.noRewrites")}</p>}
            <div className="card p-6">
              <h3 className="mb-2 font-semibold">{t("rep.formulaTitle")}</h3>
              <p className="font-mono text-sm text-lime-soft">{t("rep.formula")}</p>
              <p className="mt-2 text-sm text-mist">e.g. “<span className="text-white">Redesigned</span> the checkout flow <span className="text-white">using React and A/B testing</span>, <span className="text-white">increasing conversion by 18%</span>.”</p>
            </div>
          </div>
        )}

        {tab === "Details" && (
          <div className="fade-up grid gap-4 md:grid-cols-2">
            <div className="card p-6">
              <h3 className="mb-4 font-semibold">{t("rep.sections")}</h3>
              <ul className="space-y-2.5">
                {r.sections.map((s) => (
                  <li key={s.key} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2.5">
                      {s.found ? <CheckCircle2 size={17} className="text-lime" /> : <X size={17} className={s.required ? "text-coral" : "text-white/25"} />}
                      {s.label}
                    </span>
                    <span className="text-xs text-mist">{s.found ? `“${s.heading}”` : s.required ? t("rep.required") : t("rep.optional")}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="card p-6">
              <h3 className="mb-4 font-semibold">{t("rep.contact")}</h3>
              <ul className="space-y-2.5 text-sm">
                {([
                  ["email", Mail, "rep.email"], ["phone", Phone, "rep.phone"], ["linkedin", Link2, "rep.linkedin"],
                  ["location", MapPin, "rep.location"], ["github", Code2, "rep.github"], ["website", Globe, "rep.portfolio"],
                ] as const).map(([k, Icon, label]) => (
                  <li key={k} className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2.5"><Icon size={16} className={r.contact[k] ? "text-lime" : "text-white/25"} /> {t(label)}</span>
                    <span className={`truncate text-xs ${r.contact[k] ? "text-white/80" : "text-white/30"}`}>{r.contact[k] ?? t("rep.notFound")}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="card p-6 md:col-span-2">
              <h3 className="mb-4 font-semibold">{t("rep.stats")}</h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  [t("rep.words"), r.summary.wordCount, t("rep.wordsHint")],
                  [t("rep.bullets"), r.summary.bulletCount, t("rep.bulletsHint")],
                  [t("rep.verbs"), `${r.content.actionVerbRate}%`, t("rep.verbsHint")],
                  [t("rep.numbers"), `${r.content.quantifiedRate}%`, t("rep.numbersHint")],
                ].map(([l, v, hint]) => (
                  <div key={l as string} className="rounded-xl bg-white/[.04] p-4">
                    <p className="font-display text-2xl font-bold">{v}</p>
                    <p className="text-sm">{l}</p>
                    <p className="text-xs text-mist">{hint}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="card p-6 md:col-span-2">
              <h3 className="mb-1 flex items-center gap-2 font-semibold"><Eye size={17} className="text-violet" /> {t("rep.atsSees")}</h3>
              <p className="mb-4 text-xs text-mist">{t("rep.atsSeesSub")}</p>
              <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl bg-ink-950/70 p-4 font-mono text-xs leading-relaxed text-white/70">{r.textPreview || t("rep.noText")}</pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
