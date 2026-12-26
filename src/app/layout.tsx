import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { ToastProvider } from "@/components/ui/Toast";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1115" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://demand-bridge-eta.vercel.app"),
  title: {
    default: "DemandBridge | Tell us what you need. Get verified offers.",
    template: "%s | DemandBridge",
  },
  description:
    "Uganda's B2B demand-generation and business matching marketplace connecting verified buyers with capable businesses.",
  openGraph: {
    type: "website",
    siteName: "DemandBridge",
    title: "DemandBridge | Tell us what you need. Get verified offers.",
    description:
      "Submit one structured purchase, service, or procurement request and receive comparable quotations from verified businesses in Uganda.",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "DemandBridge Uganda" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "DemandBridge | Tell us what you need. Get verified offers.",
    description:
      "Submit one structured request and receive comparable quotations from verified businesses in Uganda.",
    images: ["/og-image.png"],
  },
};

const themeInitScript = `
(function() {
  try {
    var stored = null;
    try { stored = localStorage.getItem('demandbridge-theme'); } catch (err) {}
    var prefersDark = false;
    if (typeof window.matchMedia === 'function') {
      prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    var theme = stored === 'dark' || stored === 'light'
      ? stored
      : (prefersDark ? 'dark' : 'light');
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    var meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute('content', stored === 'dark' || stored === 'light' ? stored : 'light dark');
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="font-sans antialiased selection:bg-[#DC2626]/15">
        <ThemeProvider>
          <ToastProvider>
            {children}
            <InstallPrompt />
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
