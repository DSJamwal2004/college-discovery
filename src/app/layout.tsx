import type { Metadata, Viewport } from "next";
import { Fraunces, Inter, JetBrains_Mono } from "next/font/google";
import { Providers } from "@/components/site/Providers";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { CompareTray } from "@/components/site/CompareTray";
import "@/styles/globals.css";

const display = Fraunces({ subsets: ["latin"], variable: "--font-display", axes: ["opsz", "SOFT"], display: "swap" });
const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXTAUTH_URL ?? "http://localhost:3000"),
  title: { default: "AdmitIQ — find Indian colleges with sourced, verifiable data", template: "%s · AdmitIQ" },
  description:
    "Search, compare and shortlist Indian colleges and courses. Fees, rankings and eligibility are shown with their official sources and verification status.",
};

export const viewport: Viewport = { themeColor: "#F5F1E8" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body className="flex min-h-screen flex-col">
        <Providers>
          <Header />
          <main id="main" className="flex-1 pb-16">
            {children}
          </main>
          <Footer />
          <CompareTray />
        </Providers>
      </body>
    </html>
  );
}
