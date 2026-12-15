"use client";

import React from "react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-[#F4F6FA] p-4 text-[#202938]">
        <div className="max-w-md rounded-xl border border-[#E2E7EF] bg-white p-6 text-center shadow-sm">
          <h2 className="text-lg font-semibold">DemandBridge encountered an error</h2>
          <p className="mt-2 text-sm text-[#697586]">
            Please refresh or try again. Your data is safe.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="mt-5 rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C]"
          >
            Reload page
          </button>
        </div>
      </body>
    </html>
  );
}
