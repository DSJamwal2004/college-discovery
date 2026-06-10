// src/app/layout.tsx
import type { Metadata } from "next";
import { SessionProvider } from "@/components/auth/SessionProvider";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: {
    default: "AdmitIQ — India's College Discovery Platform",
    template: "%s | AdmitIQ",
  },
  description:
    "Find, compare, and save India's top colleges. Get placements data, fees, ratings, and courses — all in one place.",
  keywords: [
    "college discovery",
    "India colleges",
    "IIT",
    "IIM",
    "engineering colleges",
    "MBA colleges",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-slate-50 text-slate-900 antialiased">
        <SessionProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </SessionProvider>
      </body>
    </html>
  );
}
