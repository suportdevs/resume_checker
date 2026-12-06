"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Loader2, FileX } from "lucide-react";
import Report from "@/components/Report";
import { loadReport, type AnalysisResponse } from "@/lib/api";
import { useT } from "@/lib/i18n";

export default function ReportLoader() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<AnalysisResponse | null>(null);
  const [error, setError] = useState("");
  const { t } = useT();

  useEffect(() => {
    loadReport(id).then(setData).catch((e: Error) => setError(e.message));
  }, [id]);

  if (error) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-5 py-32 text-center">
        <FileX size={40} className="mb-4 text-coral" />
        <h1 className="font-display text-2xl font-bold">{t("rep.unavailable")}</h1>
        <p className="mt-2 text-mist">{error}</p>
        <Link href="/#check" className="mt-6 rounded-xl bg-lime px-5 py-2.5 font-semibold text-ink-950">{t("common.scanResume")}</Link>
      </div>
    );
  }
  if (!data) {
    return <div className="flex justify-center py-40"><Loader2 className="animate-spin text-lime" size={32} /></div>;
  }
  return <Report data={data} />;
}
