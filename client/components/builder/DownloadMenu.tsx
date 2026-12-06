"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Download, FileText, FileType2, Loader2, Printer, AlignLeft } from "lucide-react";
import { downloadResume, type DownloadFormat } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages";

const OPTIONS: { format: DownloadFormat; label: MessageKey | "PDF"; hint: MessageKey; icon: typeof FileText }[] = [
  { format: "pdf", label: "PDF", hint: "dl.pdfHint", icon: FileText },
  { format: "docx", label: "dl.word", hint: "dl.wordHint", icon: FileType2 },
  { format: "txt", label: "dl.txt", hint: "dl.txtHint", icon: AlignLeft },
];

interface Props {
  resumeId: string;
  /** Called before downloading so the file contains the latest unsaved edits. */
  beforeDownload?: () => Promise<void>;
  onPrint?: () => void;
  onError?: (msg: string) => void;
  variant?: "primary" | "compact";
}

export default function DownloadMenu({ resumeId, beforeDownload, onPrint, onError, variant = "primary" }: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<DownloadFormat | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const { t } = useT();

  useEffect(() => {
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  async function run(format: DownloadFormat) {
    setBusy(format);
    try {
      await beforeDownload?.();
      await downloadResume(resumeId, format);
      setOpen(false);
    } catch (e) {
      onError?.((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div ref={ref} className="relative">
      {variant === "primary" ? (
        <button onClick={() => setOpen(!open)} className="inline-flex items-center gap-2 rounded-lg bg-lime px-3.5 py-2 text-sm font-semibold text-ink-950 hover:bg-lime-soft">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />} {t("dl.download")} <ChevronDown size={14} />
        </button>
      ) : (
        <button onClick={() => setOpen(!open)} aria-label={t("dl.downloadResume")} title={t("dl.download")} className="rounded-lg p-1.5 text-mist hover:bg-white/5 hover:text-lime">
          {busy ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
        </button>
      )}
      {open && (
        <div className={`card menu-solid absolute right-0 z-50 w-64 p-1.5 shadow-2xl ${variant === "compact" ? "bottom-full mb-1" : "mt-2"}`}>
          {OPTIONS.map(({ format, label, hint, icon: Icon }) => (
            <button key={format} disabled={busy !== null} onClick={() => run(format)}
              className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-white/5 disabled:opacity-50">
              {busy === format ? <Loader2 size={17} className="mt-0.5 animate-spin text-lime" /> : <Icon size={17} className="mt-0.5 text-lime" />}
              <span>
                <span className="block text-sm font-medium">{label === "PDF" ? label : t(label)}</span>
                <span className="block text-xs text-mist">{t(hint)}</span>
              </span>
            </button>
          ))}
          {onPrint && (
            <>
              <div className="my-1 border-t border-white/5" />
              <button onClick={() => { setOpen(false); onPrint(); }} className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-white/5">
                <Printer size={17} className="mt-0.5 text-mist" />
                <span>
                  <span className="block text-sm font-medium">{t("dl.print")}</span>
                  <span className="block text-xs text-mist">{t("dl.printHint")}</span>
                </span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
