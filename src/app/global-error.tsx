"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-[#070B14] px-4 text-[#E8ECF5] antialiased">
        <div className="max-w-md rounded-2xl border border-white/10 bg-[#0E1424] p-8 text-center">
          <p className="font-mono text-xs uppercase tracking-wider text-[#F87171]">
            Application Error
          </p>
          <h1 className="mt-2 text-2xl font-bold">
            Unable to render this view
          </h1>
          <p className="mt-3 text-sm text-[#9AA7BF]">
            An unexpected error occurred. Try reloading the page or returning home.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="rounded-xl bg-[#4C8DFF] px-5 py-2.5 text-sm font-semibold text-[#070B14] cursor-pointer"
            >
              Try again
            </button>
            <Link
              href="/"
              className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-[#E8ECF5]"
            >
              Home
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}
