"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle, ArrowDown, ArrowLeft, ArrowUp, Briefcase, Check, ChevronDown, CloudOff, Eye, FileText,
  FolderGit2, GraduationCap, Loader2, Award, Plus, ScanLine, Sparkles, Trash2, User, Wrench, X, PenLine,
} from "lucide-react";
import { analyzeResume, cacheReport, getResume, updateResume, type Resume, type Template } from "@/lib/api";
import {
  ACCENTS, newCertification, newEducation, newExperience, newProject, normalize,
  type ResumeData,
} from "@/lib/resume";
import ResumePreview from "./ResumePreview";
import DownloadMenu from "./DownloadMenu";
import { useT } from "@/lib/i18n";

type ListKey = "experience" | "education" | "projects" | "certifications";
type SaveState = "saved" | "dirty" | "saving" | "error";

const TEMPLATES = [
  { key: "modern", label: "b.modern" },
  { key: "classic", label: "b.classic" },
  { key: "minimal", label: "b.minimal" },
] as const satisfies readonly { key: Template; label: string }[];
const SKILL_SUGGESTIONS = ["Communication", "Leadership", "Problem Solving", "Project Management", "Excel", "SQL", "Python", "JavaScript", "React", "Git", "Agile", "Data Analysis"];
const WEAK = /^(responsible for|worked on|helped|assisted|involved in|participated in|duties included|tasked with)\b/i;

const input = "w-full rounded-lg border border-white/10 bg-ink-900/70 px-3 py-2 text-sm outline-none placeholder:text-white/25 focus:border-lime/50";
const label = "mb-1 block text-xs font-medium text-mist";

function Field({ label: l, value, onChange, placeholder, type = "text", className = "" }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string; className?: string }) {
  return (
    <label className={className}>
      <span className={label}>{l}</span>
      <input type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={input} />
    </label>
  );
}

// Live writing feedback for bullet textareas, mirroring the server's ATS checks.
function BulletHints({ text }: { text: string }) {
  const { t } = useT();
  const lines = text.split("\n").map((l) => l.replace(/^[•\-*]\s*/, "").trim()).filter(Boolean);
  if (!lines.length) return <p className="mt-1.5 text-xs text-white/35">{t("b.tipEmpty")}</p>;
  const withNumbers = lines.filter((l) => /\d/.test(l.replace(/\b(19|20)\d{2}\b/g, ""))).length;
  const weak = lines.filter((l) => WEAK.test(l)).length;
  return (
    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs">
      <span className={withNumbers / lines.length >= 0.5 ? "text-lime" : "text-amber"}>{t("b.withNumbers", { a: withNumbers, b: lines.length })}</span>
      {weak > 0 && <span className="text-coral">{t("b.weak", { n: weak })}</span>}
    </div>
  );
}

function Section({ icon: Icon, title, open, onToggle, children, count }: { icon: typeof User; title: string; open: boolean; onToggle: () => void; children: React.ReactNode; count?: number }) {
  return (
    <div className="card overflow-hidden">
      <button onClick={onToggle} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/5 text-lime"><Icon size={16} /></span>
        <span className="flex-1 font-medium">{title}{count !== undefined && <span className="ml-2 text-xs text-mist">{count}</span>}</span>
        <ChevronDown size={17} className={`text-mist transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="space-y-3 border-t border-white/5 p-4">{children}</div>}
    </div>
  );
}

function ItemControls({ i, total, onMove, onRemove }: { i: number; total: number; onMove: (dir: -1 | 1) => void; onRemove: () => void }) {
  const { t } = useT();
  const btn = "rounded-md p-1.5 text-white/40 hover:bg-white/5 hover:text-white disabled:opacity-20 disabled:hover:bg-transparent";
  return (
    <div className="flex items-center gap-0.5">
      <button className={btn} disabled={i === 0} onClick={() => onMove(-1)} aria-label={t("b.moveUp")}><ArrowUp size={14} /></button>
      <button className={btn} disabled={i === total - 1} onClick={() => onMove(1)} aria-label={t("b.moveDown")}><ArrowDown size={14} /></button>
      <button className="rounded-md p-1.5 text-white/40 hover:bg-coral/10 hover:text-coral" onClick={onRemove} aria-label={t("b.remove")}><Trash2 size={14} /></button>
    </div>
  );
}

export default function Builder() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { t } = useT();
  const [resume, setResume] = useState<Resume | null>(null);
  const [data, setData] = useState<ResumeData | null>(null);
  const [loadError, setLoadError] = useState("");
  const [save, setSave] = useState<SaveState>("saved");
  const [open, setOpen] = useState<string>("personal");
  const [skillDraft, setSkillDraft] = useState("");
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [atsOpen, setAtsOpen] = useState(false);
  const [ats, setAts] = useState({ jobTitle: "", jobDescription: "", busy: false, error: "" });

  const previewBox = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.7);
  const firstLoad = useRef(true);

  useEffect(() => {
    getResume(id)
      .then((r) => { setResume(r); setData(normalize(r.data)); })
      .catch((e: Error) => setLoadError(e.message));
  }, [id]);

  // Fit the 794px-wide A4 paper into the preview column.
  useLayoutEffect(() => {
    const el = previewBox.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setScale(Math.min(1, (entry.contentRect.width - 8) / 794)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [data !== null, mobileView]); // eslint-disable-line react-hooks/exhaustive-deps

  const persist = useCallback(async () => {
    if (!resume || !data) return;
    setSave("saving");
    try {
      await updateResume(resume.id, { title: resume.title, template: resume.template, accent: resume.accent, data });
      setSave("saved");
    } catch {
      setSave("error");
    }
  }, [resume, data]);

  // Latest unsaved payload. Lets us flush on in-app navigation, where the debounce
  // timer would otherwise be cancelled on unmount and the last ~1s of edits lost.
  const pending = useRef<{ id: string; body: Parameters<typeof updateResume>[1] } | null>(null);

  // Debounced autosave ~1s after the last edit. Skips the initial load.
  useEffect(() => {
    if (!resume || !data) return;
    if (firstLoad.current) { firstLoad.current = false; return; }
    setSave("dirty");
    pending.current = { id: resume.id, body: { title: resume.title, template: resume.template, accent: resume.accent, data } };
    const t = setTimeout(() => { pending.current = null; persist(); }, 1000);
    return () => clearTimeout(t);
  }, [resume, data, persist]);

  // Flush on unmount (e.g. clicking "back to dashboard" right after typing).
  useEffect(() => () => {
    const p = pending.current;
    if (p) updateResume(p.id, p.body).catch(() => {});
  }, []);

  // Warn before closing the tab with unsaved edits.
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => { if (save === "dirty" || save === "saving") e.preventDefault(); };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [save]);

  if (loadError) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-5 py-32 text-center">
        <FileText size={40} className="mb-4 text-coral" />
        <h1 className="font-display text-2xl font-bold">{t("b.notFound")}</h1>
        <p className="mt-2 text-mist">{loadError}</p>
        <Link href="/dashboard" className="mt-6 rounded-xl bg-lime px-5 py-2.5 font-semibold text-ink-950">{t("common.backDashboard")}</Link>
      </div>
    );
  }
  if (!resume || !data) return <div className="flex justify-center py-40"><Loader2 className="animate-spin text-lime" size={32} /></div>;

  // ---- immutable update helpers ----
  const setMeta = (patch: Partial<Pick<Resume, "title" | "template" | "accent">>) => setResume({ ...resume, ...patch });
  const setPersonal = (k: keyof ResumeData["personal"], v: string) => setData({ ...data, personal: { ...data.personal, [k]: v } });
  function setItem<K extends ListKey>(k: K, i: number, patch: Partial<ResumeData[K][number]>) {
    setData({ ...data!, [k]: data![k].map((it, j) => (j === i ? { ...it, ...patch } : it)) });
  }
  function addItem<K extends ListKey>(k: K, item: ResumeData[K][number]) { setData({ ...data!, [k]: [...data![k], item] }); }
  function removeItem(k: ListKey, i: number) { setData({ ...data!, [k]: data![k].filter((_, j) => j !== i) }); }
  function moveItem(k: ListKey, i: number, dir: -1 | 1) {
    const list = [...data![k]];
    [list[i], list[i + dir]] = [list[i + dir], list[i]];
    setData({ ...data!, [k]: list });
  }
  const addSkills = (raw: string) => {
    const next = raw.split(",").map((s) => s.trim()).filter(Boolean).filter((s) => !data.skills.some((x) => x.toLowerCase() === s.toLowerCase()));
    if (next.length) setData({ ...data, skills: [...data.skills, ...next] });
    setSkillDraft("");
  };
  const toggle = (k: string) => setOpen(open === k ? "" : k);

  function downloadPdf() {
    // The browser's "Save as PDF" uses document.title as the default filename.
    const prev = document.title;
    document.title = (data!.personal.fullName || resume!.title).replace(/[^\w\s-]/g, "").trim() + " - Resume";
    window.print();
    document.title = prev;
  }

  // Save right now (skipping the debounce) so server-side actions see the latest edits.
  async function flushSave() {
    await updateResume(resume!.id, { title: resume!.title, template: resume!.template, accent: resume!.accent, data: data! });
    pending.current = null;
    setSave("saved");
  }

  async function runAts() {
    setAts((s) => ({ ...s, busy: true, error: "" }));
    try {
      await flushSave(); // score the latest edits
      const r = await analyzeResume(resume!.id, { jobTitle: ats.jobTitle, jobDescription: ats.jobDescription });
      cacheReport(r.id!, r);
      router.push(`/report/${r.id}`);
      // page state survives navigation; close the modal so "back" returns to the editor
      setAtsOpen(false);
      setAts((s) => ({ ...s, busy: false }));
    } catch (e) {
      setAts((s) => ({ ...s, busy: false, error: (e as Error).message }));
    }
  }

  const status = {
    saved: <span className="flex items-center gap-1.5 text-lime"><Check size={14} /> {t("b.saved")}</span>,
    dirty: <span className="flex items-center gap-1.5 text-mist"><PenLine size={14} /> {t("b.editing")}</span>,
    saving: <span className="flex items-center gap-1.5 text-mist"><Loader2 size={14} className="animate-spin" /> {t("b.saving")}</span>,
    error: <button onClick={persist} className="flex items-center gap-1.5 text-coral"><CloudOff size={14} /> {t("b.saveFailed")}</button>,
  }[save];

  return (
    <div className="resume-builder-root mx-auto max-w-[1500px] px-4 pb-16">
      {/* toolbar */}
      <div className="no-print sticky top-16 z-30 -mx-4 mb-5 border-b border-white/5 bg-ink-950/85 px-4 py-3 backdrop-blur-xl">
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/dashboard" className="rounded-lg p-2 text-mist hover:bg-white/5 hover:text-white" aria-label={t("common.backDashboard")}><ArrowLeft size={18} /></Link>
          <input value={resume.title} onChange={(e) => setMeta({ title: e.target.value })} aria-label={t("b.resumeName")}
            className="min-w-0 max-w-60 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1.5 font-display text-lg font-semibold outline-none hover:border-white/10 focus:border-lime/50" />
          <div className="text-xs">{status}</div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg bg-ink-800 p-0.5 text-xs">
              {TEMPLATES.map((tp) => (
                <button key={tp.key} onClick={() => setMeta({ template: tp.key })} className={`rounded-md px-3 py-1.5 ${resume.template === tp.key ? "bg-ink-600 text-white" : "text-mist hover:text-white"}`}>{t(tp.label)}</button>
              ))}
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-ink-800 px-2 py-1.5">
              {ACCENTS.map((c) => (
                <button key={c} onClick={() => setMeta({ accent: c })} aria-label={`Accent ${c}`}
                  className={`h-5 w-5 rounded-full border-2 transition ${resume.accent === c ? "scale-110 border-white" : "border-transparent"}`} style={{ background: c }} />
              ))}
            </div>
            <button onClick={() => setAtsOpen(true)} className="inline-flex items-center gap-2 rounded-lg border border-violet/40 bg-violet/10 px-3.5 py-2 text-sm font-medium text-violet hover:bg-violet/20">
              <ScanLine size={16} /> {t("b.atsCheck")}
            </button>
            <DownloadMenu resumeId={resume.id} beforeDownload={flushSave} onPrint={downloadPdf} onError={(m) => alert(m)} />
          </div>
        </div>
        <div className="mt-3 flex rounded-lg bg-ink-800 p-0.5 text-sm lg:hidden">
          {(["edit", "preview"] as const).map((v) => (
            <button key={v} onClick={() => setMobileView(v)} className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 capitalize ${mobileView === v ? "bg-ink-600" : "text-mist"}`}>
              {v === "edit" ? <PenLine size={14} /> : <Eye size={14} />} {v === "edit" ? t("b.edit") : t("b.preview")}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* ---------- editor ---------- */}
        <div className={`no-print space-y-3 ${mobileView === "preview" ? "hidden lg:block" : ""}`}>
          <Section icon={User} title={t("b.personal")} open={open === "personal"} onToggle={() => toggle("personal")}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("b.fullName")} value={data.personal.fullName} onChange={(v) => setPersonal("fullName", v)} placeholder="Jane Doe" />
              <Field label={t("b.jobTitle")} value={data.personal.title} onChange={(v) => setPersonal("title", v)} placeholder="Product Designer" />
              <Field label={t("b.email")} type="email" value={data.personal.email} onChange={(v) => setPersonal("email", v)} placeholder="jane@email.com" />
              <Field label={t("b.phone")} value={data.personal.phone} onChange={(v) => setPersonal("phone", v)} placeholder="+1 555 123 4567" />
              <Field label={t("b.location")} value={data.personal.location} onChange={(v) => setPersonal("location", v)} placeholder="City, Country" />
              <Field label={t("b.linkedin")} value={data.personal.linkedin} onChange={(v) => setPersonal("linkedin", v)} placeholder="linkedin.com/in/janedoe" />
              <Field label={t("b.website")} className="sm:col-span-2" value={data.personal.website} onChange={(v) => setPersonal("website", v)} placeholder="github.com/janedoe" />
            </div>
          </Section>

          <Section icon={Sparkles} title={t("b.summary")} open={open === "summary"} onToggle={() => toggle("summary")}>
            <textarea value={data.personal.summary} onChange={(e) => setPersonal("summary", e.target.value)} rows={4}
              placeholder={t("b.summaryPh")}
              className={`${input} resize-y`} />
            <p className="text-xs text-white/35">{t("b.summaryWords", { n: data.personal.summary.split(/\s+/).filter(Boolean).length })}</p>
          </Section>

          <Section icon={Briefcase} title={t("b.experience")} count={data.experience.length} open={open === "experience"} onToggle={() => toggle("experience")}>
            {data.experience.map((e, i) => (
              <div key={e.id} className="rounded-xl border border-white/5 bg-ink-900/40 p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <p className="truncate text-sm font-medium">{e.role || e.company || t("b.position", { n: i + 1 })}</p>
                  <ItemControls i={i} total={data.experience.length} onMove={(d) => moveItem("experience", i, d)} onRemove={() => removeItem("experience", i)} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={t("b.jobTitle")} value={e.role} onChange={(v) => setItem("experience", i, { role: v })} placeholder="Software Engineer" />
                  <Field label={t("b.company")} value={e.company} onChange={(v) => setItem("experience", i, { company: v })} placeholder="Acme Inc." />
                  <Field label={t("b.start")} value={e.start} onChange={(v) => setItem("experience", i, { start: v })} placeholder="Jan 2022" />
                  <div>
                    <Field label={t("b.end")} value={e.current ? "" : e.end} onChange={(v) => setItem("experience", i, { end: v })} placeholder={e.current ? t("b.present") : "Mar 2024"} />
                    <label className="mt-1.5 flex items-center gap-2 text-xs text-mist">
                      <input type="checkbox" checked={e.current} onChange={(ev) => setItem("experience", i, { current: ev.target.checked })} className="accent-lime" /> {t("b.currentJob")}
                    </label>
                  </div>
                  <Field label={t("b.location")} className="sm:col-span-2" value={e.location} onChange={(v) => setItem("experience", i, { location: v })} placeholder={t("b.locationRemote")} />
                  <label className="sm:col-span-2">
                    <span className={label}>{t("b.achievements")}</span>
                    <textarea rows={5} value={e.description} onChange={(ev) => setItem("experience", i, { description: ev.target.value })}
                      placeholder={"Led redesign of checkout, increasing conversion by 18%\nBuilt REST APIs serving 1M+ requests/day"} className={`${input} resize-y`} />
                    <BulletHints text={e.description} />
                  </label>
                </div>
              </div>
            ))}
            <button onClick={() => addItem("experience", newExperience())} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 py-2.5 text-sm text-mist hover:border-lime/50 hover:text-lime">
              <Plus size={16} /> {t("b.addPosition")}
            </button>
          </Section>

          <Section icon={GraduationCap} title={t("b.education")} count={data.education.length} open={open === "education"} onToggle={() => toggle("education")}>
            {data.education.map((e, i) => (
              <div key={e.id} className="rounded-xl border border-white/5 bg-ink-900/40 p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <p className="truncate text-sm font-medium">{e.degree || e.school || t("b.educationN", { n: i + 1 })}</p>
                  <ItemControls i={i} total={data.education.length} onMove={(d) => moveItem("education", i, d)} onRemove={() => removeItem("education", i)} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={t("b.degree")} value={e.degree} onChange={(v) => setItem("education", i, { degree: v })} placeholder="B.Sc. Computer Science" />
                  <Field label={t("b.school")} value={e.school} onChange={(v) => setItem("education", i, { school: v })} placeholder="University name" />
                  <Field label={t("b.start")} value={e.start} onChange={(v) => setItem("education", i, { start: v })} placeholder="2018" />
                  <Field label={t("b.end")} value={e.end} onChange={(v) => setItem("education", i, { end: v })} placeholder="2022" />
                  <Field label={t("b.location")} value={e.location} onChange={(v) => setItem("education", i, { location: v })} placeholder="City" />
                  <Field label={t("b.details")} value={e.details} onChange={(v) => setItem("education", i, { details: v })} placeholder="GPA 3.8 · Honors" />
                </div>
              </div>
            ))}
            <button onClick={() => addItem("education", newEducation())} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 py-2.5 text-sm text-mist hover:border-lime/50 hover:text-lime">
              <Plus size={16} /> {t("b.addEducation")}
            </button>
          </Section>

          <Section icon={Wrench} title={t("b.skills")} count={data.skills.length} open={open === "skills"} onToggle={() => toggle("skills")}>
            <div className="flex flex-wrap gap-2">
              {data.skills.map((s) => (
                <span key={s} className="inline-flex items-center gap-1 rounded-lg bg-lime/10 py-1 pl-2.5 pr-1 text-sm text-lime">
                  {s}
                  <button onClick={() => setData({ ...data, skills: data.skills.filter((x) => x !== s) })} className="rounded p-0.5 hover:bg-lime/20" aria-label={t("b.removeSkill", { s })}><X size={13} /></button>
                </span>
              ))}
            </div>
            <input value={skillDraft} onChange={(e) => setSkillDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addSkills(skillDraft); } }}
              onBlur={() => skillDraft && addSkills(skillDraft)}
              placeholder={t("b.skillPh")} className={input} />
            <div className="flex flex-wrap gap-1.5">
              {SKILL_SUGGESTIONS.filter((s) => !data.skills.some((x) => x.toLowerCase() === s.toLowerCase())).slice(0, 8).map((s) => (
                <button key={s} onClick={() => addSkills(s)} className="rounded-md border border-white/10 px-2 py-1 text-xs text-mist hover:border-lime/40 hover:text-lime">+ {s}</button>
              ))}
            </div>
            <p className="text-xs text-white/35">{t("b.skillTip")}</p>
          </Section>

          <Section icon={FolderGit2} title={t("b.projects")} count={data.projects.length} open={open === "projects"} onToggle={() => toggle("projects")}>
            {data.projects.map((x, i) => (
              <div key={x.id} className="rounded-xl border border-white/5 bg-ink-900/40 p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <p className="truncate text-sm font-medium">{x.name || t("b.projectN", { n: i + 1 })}</p>
                  <ItemControls i={i} total={data.projects.length} onMove={(d) => moveItem("projects", i, d)} onRemove={() => removeItem("projects", i)} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={t("b.projectName")} value={x.name} onChange={(v) => setItem("projects", i, { name: v })} placeholder="Portfolio site" />
                  <Field label={t("b.link")} value={x.link} onChange={(v) => setItem("projects", i, { link: v })} placeholder="github.com/you/project" />
                  <label className="sm:col-span-2">
                    <span className={label}>{t("b.projectDesc")}</span>
                    <textarea rows={3} value={x.description} onChange={(e) => setItem("projects", i, { description: e.target.value })} className={`${input} resize-y`} />
                    <BulletHints text={x.description} />
                  </label>
                </div>
              </div>
            ))}
            <button onClick={() => addItem("projects", newProject())} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 py-2.5 text-sm text-mist hover:border-lime/50 hover:text-lime">
              <Plus size={16} /> {t("b.addProject")}
            </button>
          </Section>

          <Section icon={Award} title={t("b.certifications")} count={data.certifications.length} open={open === "certifications"} onToggle={() => toggle("certifications")}>
            {data.certifications.map((c, i) => (
              <div key={c.id} className="grid items-end gap-3 rounded-xl border border-white/5 bg-ink-900/40 p-3.5 sm:grid-cols-[1fr_1fr_6rem_auto]">
                <Field label={t("b.name")} value={c.name} onChange={(v) => setItem("certifications", i, { name: v })} placeholder="AWS Cloud Practitioner" />
                <Field label={t("b.issuer")} value={c.issuer} onChange={(v) => setItem("certifications", i, { issuer: v })} placeholder="Amazon" />
                <Field label={t("b.year")} value={c.date} onChange={(v) => setItem("certifications", i, { date: v })} placeholder="2024" />
                <ItemControls i={i} total={data.certifications.length} onMove={(d) => moveItem("certifications", i, d)} onRemove={() => removeItem("certifications", i)} />
              </div>
            ))}
            <button onClick={() => addItem("certifications", newCertification())} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 py-2.5 text-sm text-mist hover:border-lime/50 hover:text-lime">
              <Plus size={16} /> {t("b.addCert")}
            </button>
          </Section>
        </div>

        {/* ---------- live preview ---------- */}
        <div className={`resume-print-col ${mobileView === "edit" ? "hidden lg:block" : ""}`}>
          <div className="resume-print-sticky lg:sticky lg:top-36">
            <div ref={previewBox} className="resume-print-wrap overflow-hidden rounded-xl bg-ink-800/40 p-1">
              {/* scaled box keeps layout height in sync with the visual (transformed) size */}
              <div className="resume-print-size" style={{ width: 794 * scale, minHeight: 1123 * scale }}>
                <div className="resume-print origin-top-left shadow-2xl" style={{ transform: `scale(${scale})`, width: 794 }}>
                  <ResumePreview data={data} template={resume.template} accent={resume.accent} />
                </div>
              </div>
            </div>
            <p className="no-print mt-2 text-center text-xs text-white/35">{t("b.livePreview")}</p>
          </div>
        </div>
      </div>

      {/* ATS check modal */}
      {atsOpen && (
        <div className="no-print fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => !ats.busy && setAtsOpen(false)}>
          <div className="card w-full max-w-lg p-6 fade-up" style={{ animationDuration: ".25s" }} onClick={(e) => e.stopPropagation()}>
            <div className="mb-1 flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold">{t("b.atsTitle")}</h2>
              <button onClick={() => setAtsOpen(false)} className="rounded-lg p-1.5 text-mist hover:bg-white/5"><X size={18} /></button>
            </div>
            <p className="mb-4 text-sm text-mist">{t("b.atsSub")}</p>
            <input value={ats.jobTitle} onChange={(e) => setAts({ ...ats, jobTitle: e.target.value })} placeholder={t("b.atsJobTitle")} className={`${input} mb-2`} />
            <textarea value={ats.jobDescription} onChange={(e) => setAts({ ...ats, jobDescription: e.target.value })} rows={7} placeholder={t("b.atsJd")} className={`${input} resize-none`} />
            {ats.error && <p className="mt-3 flex items-center gap-2 text-sm text-coral"><AlertCircle size={15} /> {ats.error}</p>}
            <button onClick={runAts} disabled={ats.busy} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-lime py-3 font-semibold text-ink-950 hover:bg-lime-soft disabled:opacity-60">
              {ats.busy ? <><Loader2 size={18} className="animate-spin" /> {t("b.scanning")}</> : <><ScanLine size={18} /> {t("b.scanThis")}</>}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
