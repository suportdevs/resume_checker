import type { Metadata } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import { AuthProvider } from "@/lib/auth";
import Nav from "@/components/Nav";
import "./globals.css";

const display = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });
const body = Geist({ variable: "--font-geist", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "ResuScan — Free ATS Resume Checker & Builder",
  description: "Build an ATS-friendly resume, check it against a job description, and get concrete fixes.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <div className="aurora" />
        <div className="grain" />
        <AuthProvider>
          <Nav />
          <main className="flex-1">{children}</main>
        </AuthProvider>
        <footer className="border-t border-white/5 py-8 text-center text-sm text-mist">
          ResuScan · Your resume is analyzed on your own server and never shared.
        </footer>
      </body>
    </html>
  );
}
