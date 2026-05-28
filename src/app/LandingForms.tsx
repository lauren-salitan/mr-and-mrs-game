"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { getClientId } from "@/lib/clientId";
import { generateRoomCode, normalizeRoomCode } from "@/lib/roomCode";
import { getStoredPlayerName, setStoredPlayerName } from "@/lib/playerName";
import { errorMessage } from "@/lib/errors";

export default function LandingForms() {
  const router = useRouter();
  const [busy, setBusy] = useState<"create" | "join" | null>(null);
  const [joinCode, setJoinCode] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(getStoredPlayerName());
  }, []);

  function onNameChange(v: string) {
    setName(v);
    setStoredPlayerName(v);
  }

  async function handleCreate() {
    setError(null);
    if (!name.trim()) {
      setError("Enter your name first.");
      return;
    }
    setBusy("create");
    try {
      const supabase = getSupabase();

      let code = "";
      let roomId = "";
      for (let attempt = 0; attempt < 6; attempt++) {
        const candidate = generateRoomCode();
        const { data, error: insErr } = await supabase
          .from("rooms")
          .insert({ code: candidate, status: "lobby" })
          .select("id, code")
          .single();
        if (!insErr && data) {
          code = data.code;
          roomId = data.id;
          break;
        }
        if (insErr && insErr.code !== "23505") throw insErr;
      }
      if (!code) throw new Error("Could not allocate a room code, please try again.");

      const { error: pErr } = await supabase.from("players").insert({
        room_id: roomId,
        player_number: 1,
        client_id: getClientId(),
        display_name: name.trim(),
      });
      if (pErr) throw pErr;

      router.push(`/room/${code}`);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(null);
    }
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Enter your name first.");
      return;
    }
    const code = normalizeRoomCode(joinCode);
    if (code.length < 4) {
      setError("Enter a valid room code.");
      return;
    }
    setBusy("join");
    router.push(`/room/${code}`);
  }

  return (
    <div className="w-full max-w-md flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="player-name"
          className="text-[10px] font-bold uppercase tracking-widest opacity-60 px-1"
        >
          Your name
        </label>
        <input
          id="player-name"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="What should we call you?"
          maxLength={32}
          className="w-full rounded-2xl border-2 border-rose-300/60 dark:border-rose-700/60 bg-white/70 dark:bg-zinc-900/70 px-4 py-3 text-base focus:outline-none focus:border-rose-500"
        />
      </div>

      <button
        type="button"
        onClick={handleCreate}
        disabled={busy !== null}
        className="w-full rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-fuchsia-600 hover:brightness-110 active:scale-[0.99] disabled:opacity-50 text-white text-lg font-bold py-4 shadow-lg shadow-pink-500/30 transition"
      >
        {busy === "create" ? "Creating…" : "💕 Create a room"}
      </button>

      <div className="flex items-center gap-3 text-[10px] uppercase tracking-widest opacity-50">
        <div className="h-px flex-1 bg-current" />
        Or join one
        <div className="h-px flex-1 bg-current" />
      </div>

      <form onSubmit={handleJoin} className="flex flex-col gap-3">
        <input
          value={joinCode}
          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
          placeholder="ROOM CODE"
          maxLength={8}
          className="w-full rounded-2xl border-2 border-fuchsia-300/60 dark:border-fuchsia-700/60 bg-white/70 dark:bg-zinc-900/70 px-4 py-4 text-center text-2xl font-mono font-black tracking-[0.5em] uppercase placeholder:text-current/30 focus:outline-none focus:border-fuchsia-500"
        />
        <button
          type="submit"
          disabled={busy !== null || joinCode.length < 4}
          className="w-full rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-600 hover:brightness-110 active:scale-[0.99] disabled:opacity-50 text-white text-lg font-bold py-4 shadow-lg shadow-violet-500/30 transition"
        >
          {busy === "join" ? "Joining…" : "Join room →"}
        </button>
      </form>

      {error && (
        <p className="text-sm text-red-700 dark:text-red-400 text-center bg-red-100 dark:bg-red-950/40 rounded-lg px-3 py-2">
          {error}
        </p>
      )}
    </div>
  );
}
