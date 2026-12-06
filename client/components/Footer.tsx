"use client";

import { useT } from "@/lib/i18n";

export default function Footer() {
  const { t } = useT();
  return <footer className="border-t border-white/5 py-8 text-center text-sm text-mist">{t("footer.text")}</footer>;
}
