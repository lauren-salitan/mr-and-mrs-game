"use client";

import { useState } from "react";

export default function WaitingRoom({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  }

  return (
    <main className="flex-1 flex flex-col items-center justify-center gap-6 p-8 text-center">
      <div className="text-4xl">💌</div>
      <h2 className="text-2xl font-black">Share this code with your partner</h2>
      <button
        type="button"
        onClick={copy}
        className="font-mono text-4xl sm:text-5xl font-black tracking-[0.4em] px-6 py-4 rounded-2xl bg-white/80 dark:bg-zinc-900/80 shadow-xl border-2 border-rose-400 hover:scale-[1.02] transition"
      >
        {code}
      </button>
      <p className="text-sm opacity-70">
        {copied ? "Copied to clipboard ✓" : "Click the code to copy."}
      </p>
      <p className="text-sm opacity-60 max-w-sm">
        Once they join with this code, you&rsquo;ll pick a few settings and start the game together.
      </p>
    </main>
  );
}
