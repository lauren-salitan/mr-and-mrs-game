"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        router.push(next || "/");
        router.refresh();
      } else {
        setError("Wrong password.");
        setPassword("");
        setBusy(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="w-full max-w-sm flex flex-col gap-4">
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Password"
        autoFocus
        autoComplete="current-password"
        className="w-full rounded-2xl border-2 border-rose-300/60 dark:border-rose-700/60 bg-white/70 dark:bg-zinc-900/70 px-4 py-4 text-center text-lg focus:outline-none focus:border-rose-500"
      />
      <button
        type="submit"
        disabled={!password || busy}
        className="w-full rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-fuchsia-600 hover:brightness-110 active:scale-[0.99] disabled:opacity-50 text-white text-lg font-bold py-4 shadow-lg shadow-pink-500/30 transition"
      >
        {busy ? "Checking…" : "Enter"}
      </button>
      {error && (
        <p className="text-sm text-red-700 dark:text-red-400 text-center bg-red-100 dark:bg-red-950/40 rounded-lg px-3 py-2">
          {error}
        </p>
      )}
    </form>
  );
}
