import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "ÃVRØ HOUSE — ØceanicOS",
    template: "%s | ÃVRØ HOUSE",
  },
  applicationName: "ÃVRØ HOUSE",
  description:
    "Where possibility takes form. Where reality meets creativity. One house. Infinite expressions. Reality, verified.",
  keywords: [
    "ÃVRØ HOUSE",
    "ØceanicOS",
    "REALITY_HOUSE_SGI_OS",
    "reality verified",
    "evidence-first intelligence",
  ],
  openGraph: {
    title: "ÃVRØ HOUSE — ØceanicOS",
    description:
      "Where possibility takes form. Where reality meets creativity. One house. Infinite expressions.",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} min-h-full antialiased`}
    >
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
