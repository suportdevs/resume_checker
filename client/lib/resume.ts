// Shape of the resume builder's content (stored as JSONB in resumes.data).
export interface Experience { id: string; role: string; company: string; location: string; start: string; end: string; current: boolean; description: string }
export interface Education { id: string; degree: string; school: string; location: string; start: string; end: string; current?: boolean; details: string }
export interface Project { id: string; name: string; link: string; description: string }
export interface Certification { id: string; name: string; issuer: string; date: string }

export interface ResumeData {
  personal: { fullName: string; title: string; email: string; phone: string; location: string; linkedin: string; website: string; summary: string };
  experience: Experience[];
  education: Education[];
  skills: string[];
  projects: Project[];
  certifications: Certification[];
}

export const uid = () => Math.random().toString(36).slice(2, 10);

export const newExperience = (): Experience => ({ id: uid(), role: "", company: "", location: "", start: "", end: "", current: false, description: "" });
export const newEducation = (): Education => ({ id: uid(), degree: "", school: "", location: "", start: "", end: "", details: "" });
export const newProject = (): Project => ({ id: uid(), name: "", link: "", description: "" });
export const newCertification = (): Certification => ({ id: uid(), name: "", issuer: "", date: "" });

export function emptyResume(name = "", email = ""): ResumeData {
  return {
    personal: { fullName: name, title: "", email, phone: "", location: "", linkedin: "", website: "", summary: "" },
    experience: [newExperience()],
    education: [newEducation()],
    skills: [],
    projects: [],
    certifications: [],
  };
}

// Fills any missing keys so older/partial saved data never crashes the editor.
export function normalize(d: Partial<ResumeData> | null | undefined): ResumeData {
  const base = emptyResume();
  return {
    personal: { ...base.personal, ...(d?.personal || {}) },
    experience: d?.experience ?? [],
    education: d?.education ?? [],
    skills: d?.skills ?? [],
    projects: d?.projects ?? [],
    certifications: d?.certifications ?? [],
  };
}

// A complete example so users can see what a strong, ATS-friendly resume looks like.
export function sampleResume(name = "Alex Morgan", email = "alex.morgan@email.com"): ResumeData {
  return {
    personal: {
      fullName: name, title: "Full-Stack Developer", email, phone: "+1 555 010 2030", location: "Austin, TX",
      linkedin: "linkedin.com/in/alexmorgan", website: "github.com/alexmorgan",
      summary: "Full-stack developer with 4+ years of experience building fast, accessible web apps with React, Node.js and PostgreSQL. Shipped products used by 150K+ users and cut infrastructure costs by 30%.",
    },
    experience: [
      { id: uid(), role: "Software Engineer", company: "Brightline Labs", location: "Austin, TX", start: "Mar 2022", end: "", current: true,
        description: "Led the migration of a legacy PHP app to Next.js, improving page load speed by 45%\nBuilt a REST API in Node.js and Express serving 2M requests per day\nMentored 3 junior developers through code reviews and pair programming\nReduced AWS costs by 30% by containerizing services with Docker" },
      { id: uid(), role: "Junior Web Developer", company: "Pixel & Co", location: "Remote", start: "Jun 2020", end: "Feb 2022", current: false,
        description: "Developed 20+ responsive client websites with React and Tailwind CSS\nAutomated deployments with GitHub Actions, saving 5 hours per week\nImproved Lighthouse accessibility scores from 68 to 96 across key pages" },
    ],
    education: [{ id: uid(), degree: "B.S. Computer Science", school: "University of Texas", location: "Austin, TX", start: "2016", end: "2020", details: "GPA 3.7 · Dean's List" }],
    skills: ["JavaScript", "TypeScript", "React", "Next.js", "Node.js", "Express", "PostgreSQL", "MongoDB", "Docker", "AWS", "Git", "Tailwind CSS", "Jest", "Agile"],
    projects: [{ id: uid(), name: "ResuScan", link: "github.com/alexmorgan/resuscan", description: "Built an open-source ATS resume checker used by 1,200+ job seekers" }],
    certifications: [{ id: uid(), name: "AWS Certified Cloud Practitioner", issuer: "Amazon Web Services", date: "2023" }],
  };
}

export const ACCENTS = ["#2563eb", "#0f766e", "#7c3aed", "#be123c", "#c2410c", "#111827"];
