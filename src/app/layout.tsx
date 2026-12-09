import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/layout/ThemeProvider";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: {
    default: "DemandBridge | Tell us what you need. Get verified offers.",
    template: "%s | DemandBridge",
  },
  description:
    "Uganda's customer acquisition and business matching network connecting verified buyers with capable businesses.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className="font-sans antialiased selection:bg-emerald-700/20">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
