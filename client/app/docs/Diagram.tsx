"use client";

import { useEffect, useId, useState } from "react";

export default function Diagram({ source }: { source: string }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [svg, setSvg] = useState("");

  useEffect(() => {
    let active = true;

    async function render() {
      try {
        const { default: mermaid } = await import("mermaid");
        if (!active) return;
        mermaid.initialize({ startOnLoad: false, theme: "dark", securityLevel: "strict" });
        const diagram = await mermaid.render(`diagram-${id}`, source);
        if (active) setSvg(diagram.svg);
      } catch {
        // Keep the diagram source readable when rendering fails.
      }
    }

    void render();
    return () => { active = false; };
  }, [id, source]);

  return svg
    ? <div className="overflow-x-auto rounded-xl bg-white/5 p-4 [&_svg]:mx-auto [&_svg]:min-w-[480px]" dangerouslySetInnerHTML={{ __html: svg }} />
    : <pre><code>{source}</code></pre>;
}
