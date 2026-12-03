import type { ResumeData } from "@/lib/resume";
import type { Template } from "@/lib/api";

// All templates are single-column with real text and standard headings, so the printed
// PDF stays ATS-parseable. Styling is inline-ish via Tailwind on a white "paper".

const bullets = (s: string) => s.split("\n").map((b) => b.replace(/^[•\-*]\s*/, "").trim()).filter(Boolean);
const dates = (start: string, end: string, current?: boolean) => [start, current ? "Present" : end].filter(Boolean).join(" – ");

interface Props { data: ResumeData; template: Template; accent: string }

export default function ResumePreview({ data, template, accent }: Props) {
  const p = data.personal;
  const contact = [p.location, p.email, p.phone, p.linkedin, p.website].filter(Boolean);
  const isClassic = template === "classic";
  const isMinimal = template === "minimal";

  const heading = (children: string) =>
    isClassic ? (
      <h2 className="mb-2 mt-5 border-b border-neutral-800 pb-0.5 text-center text-[13px] font-bold uppercase tracking-[.18em]">{children}</h2>
    ) : isMinimal ? (
      <h2 className="mb-1.5 mt-4 text-[12px] font-bold uppercase tracking-[.14em]" style={{ color: accent }}>{children}</h2>
    ) : (
      <h2 className="mb-2 mt-5 border-b-2 pb-1 text-[13px] font-bold uppercase tracking-[.12em]" style={{ borderColor: accent, color: accent }}>{children}</h2>
    );

  const entry = (key: string, { title, sub, right, desc }: { title: string; sub?: string; right?: string; desc?: string }) => (
    <div key={key} className={isMinimal ? "mb-2.5" : "mb-3.5"} style={{ breakInside: "avoid" }}>
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-[13.5px] font-bold text-neutral-900">{title}</p>
        {right && <p className="shrink-0 text-[12px] text-neutral-600">{right}</p>}
      </div>
      {sub && <p className={`text-[12.5px] ${isClassic ? "italic" : ""} text-neutral-700`}>{sub}</p>}
      {desc && bullets(desc).length > 0 && (
        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[12.5px] leading-snug text-neutral-800 marker:text-neutral-500">
          {bullets(desc).map((b, i) => <li key={i}>{b}</li>)}
        </ul>
      )}
    </div>
  );

  const experience = data.experience.filter((e) => e.role || e.company);
  const education = data.education.filter((e) => e.degree || e.school);
  const projects = data.projects.filter((x) => x.name);
  const certs = data.certifications.filter((c) => c.name);
  const empty = !p.fullName && !p.summary && !experience.length && !education.length && !data.skills.length;

  return (
    <div
      className={`resume-paper min-h-[1123px] w-[794px] bg-white text-neutral-900 ${isMinimal ? "px-14 py-12" : "px-16 py-14"}`}
      style={{ fontFamily: isClassic ? "Georgia, 'Times New Roman', serif" : "Arial, Helvetica, sans-serif" }}
    >
      {empty ? (
        <div className="flex h-[900px] items-center justify-center text-center text-neutral-400">
          <p>Start filling in the form,<br />your resume preview appears here.</p>
        </div>
      ) : (
        <>
          <header className={isClassic ? "text-center" : ""}>
            <h1 className={`font-bold leading-tight ${isMinimal ? "text-[28px]" : "text-[32px]"}`} style={{ color: isClassic ? "#111" : accent }}>
              {p.fullName || "Your Name"}
            </h1>
            {p.title && <p className="mt-0.5 text-[15px] font-medium text-neutral-700">{p.title}</p>}
            {contact.length > 0 && <p className="mt-2 text-[12px] text-neutral-600">{contact.join("  |  ")}</p>}
          </header>

          {p.summary && (<>{heading("Summary")}<p className="text-[12.5px] leading-relaxed text-neutral-800">{p.summary}</p></>)}

          {experience.length > 0 && (
            <>
              {heading("Experience")}
              {experience.map((e) =>
                entry(e.id, { title: e.role, sub: [e.company, e.location].filter(Boolean).join(", "), right: dates(e.start, e.end, e.current), desc: e.description })
              )}
            </>
          )}

          {education.length > 0 && (
            <>
              {heading("Education")}
              {education.map((e) =>
                entry(e.id, { title: e.degree, sub: [e.school, e.location].filter(Boolean).join(", "), right: dates(e.start, e.end, e.current), desc: e.details })
              )}
            </>
          )}

          {data.skills.length > 0 && (<>{heading("Skills")}<p className="text-[12.5px] leading-relaxed text-neutral-800">{data.skills.join(", ")}</p></>)}

          {projects.length > 0 && (
            <>
              {heading("Projects")}
              {projects.map((x) => entry(x.id, { title: x.name, right: x.link, desc: x.description }))}
            </>
          )}

          {certs.length > 0 && (
            <>
              {heading("Certifications")}
              <ul className="space-y-0.5 text-[12.5px] text-neutral-800">
                {certs.map((c) => (
                  <li key={c.id}><b>{c.name}</b>{c.issuer && ` — ${c.issuer}`}{c.date && `, ${c.date}`}</li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}
