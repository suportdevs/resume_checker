import { readFileSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Diagram from "./Diagram";

export const metadata: Metadata = {
  title: "বাংলায় প্রজেক্ট ডকুমেন্টেশন | ResuScan",
};

const projectDocs = readFileSync(path.join(process.cwd(), "docs/PROJECT.md"), "utf8");

export default function DocsPage() {
  return (
    <article lang="bn" className="mx-auto max-w-5xl space-y-4 px-5 py-10 leading-relaxed [&_h1]:text-3xl [&_h1]:font-bold [&_h2]:mt-10 [&_h2]:text-2xl [&_h2]:font-bold [&_h3]:mt-6 [&_h3]:text-lg [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-white/5 [&_pre]:p-4 [&_table]:w-full [&_th]:bg-white/5 [&_th]:text-left [&_td]:border-b [&_td]:border-white/10 [&_td]:p-3 [&_th]:p-3">
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          pre({ children, node }) {
            const code = node?.children[0];
            if (code?.type === "element" && Array.isArray(code.properties.className) &&
                code.properties.className.includes("language-mermaid")) {
              const source = code.children[0];
              if (source?.type === "text") return <Diagram source={source.value} />;
            }
            return <pre>{children}</pre>;
          },
          table({ children }) {
            return <div className="overflow-x-auto"><table>{children}</table></div>;
          },
        }}
      >
        {projectDocs}
      </Markdown>
    </article>
  );
}
