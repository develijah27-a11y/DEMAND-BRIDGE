"use client";

import React, { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { BrandMark } from "@/components/ui/BrandLogo";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "demandbridge-install-dismissed-at";

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let cleanup: (() => void) | undefined;

    try {
      // Register service worker safely
      if (
        typeof navigator !== "undefined" &&
        "serviceWorker" in navigator &&
        navigator.serviceWorker &&
        typeof navigator.serviceWorker.register === "function"
      ) {
        try {
          navigator.serviceWorker.register("/sw.js").catch(() => {
            // Ignore registration errors in restricted environments
          });
        } catch {
          // Ignore synchronous registration errors in older WebViews
        }
      }

      // Do not prompt if already installed in standalone mode
      const hasMatchMedia = typeof window.matchMedia === "function";
      const isStandalone =
        (hasMatchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

      if (isStandalone) return;

      // Respect recent dismissal (7 days)
      try {
        const last = localStorage.getItem(DISMISS_KEY);
        if (last && Date.now() - Number(last) < 7 * 24 * 60 * 60 * 1000) {
          return;
        }
      } catch {
        // Ignore storage blocks
      }

      setDismissed(false);

      const handleBeforeInstall = (e: Event) => {
        e.preventDefault();
        setDeferredPrompt(e as BeforeInstallPromptEvent);
      };

      window.addEventListener("beforeinstallprompt", handleBeforeInstall);

      // Detect iOS Safari where beforeinstallprompt does not fire
      const ua = window.navigator.userAgent || "";
      const isIos = /iphone|ipad|ipod/i.test(ua);
      const isSafari = /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
      if (isIos && isSafari) {
        setShowIosGuide(true);
      }

      const handleInstalled = () => {
        setDeferredPrompt(null);
        setShowIosGuide(false);
        setDismissed(true);
      };
      window.addEventListener("appinstalled", handleInstalled);

      cleanup = () => {
        window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
        window.removeEventListener("appinstalled", handleInstalled);
      };
    } catch {
      // Never crash the page on older phones or restricted in-app browsers
    }

    return () => {
      if (cleanup) cleanup();
    };
  }, []);

  function handleDismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore
    }
  }

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
        setDismissed(true);
      }
    } catch {
      // Ignore prompt errors
    }
  }

  if (dismissed || (!deferredPrompt && !showIosGuide)) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-label="Install DemandBridge app"
      className="liquid-glass animate-morph fixed right-3 bottom-20 left-3 z-50 mx-auto max-w-md rounded-2xl border bg-[var(--bg-popover)] p-4 sm:right-5 sm:bottom-5 sm:left-auto lg:bottom-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <BrandMark className="h-9 w-9" />
          <div>
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Install DemandBridge App
            </p>
            {deferredPrompt ? (
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Add DemandBridge to your home screen for faster access and instant notifications.
              </p>
            ) : (
              <p className="mt-0.5 flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                Tap <Share className="inline h-3.5 w-3.5 text-[#DC2626]" /> then{" "}
                <strong>Add to Home Screen</strong>.
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss install prompt"
          className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {deferredPrompt ? (
        <div className="mt-3 flex justify-end gap-2">
          <button
            type="button"
            onClick={handleDismiss}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            Not now
          </button>
          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#B91C1C]"
          >
            <Download className="h-3.5 w-3.5" />
            Install App
          </button>
        </div>
      ) : null}
    </div>
  );
}
