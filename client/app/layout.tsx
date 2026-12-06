import type { Metadata } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono, Noto_Sans_Bengali } from "next/font/google";
import { AuthProvider } from "@/lib/auth";
import { LangProvider } from "@/lib/i18n";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import "./globals.css";

const display = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });
const body = Geist({ variable: "--font-geist", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
// The Latin fonts above have no Bengali glyphs; this is the fallback for বাংলা text.
const bengali = Noto_Sans_Bengali({ variable: "--font-bengali", subsets: ["bengali"] });

export const metadata: Metadata = {
  title: "ResuScan — Free ATS Resume Checker & Builder",
  description: "Build an ATS-friendly resume, check it against a job description, and get concrete fixes.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable} ${bengali.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <div className="aurora" />
        <div className="grain" />
        <LangProvider>
          <AuthProvider>
            <Nav />
            <main className="flex-1">{children}</main>
          </AuthProvider>
          <Footer />
        </LangProvider>
      </body>
    </html>
  );
}
