"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase";
import { getClientId } from "@/lib/clientId";
import { getStoredPlayerName } from "@/lib/playerName";
import {
  playerLabel,
  type Answer,
  type GameRound,
  type Player,
  type Room,
} from "@/lib/types";
import { computeScore } from "@/lib/scoring";
import SetupPanel from "@/components/SetupPanel";
import GamePanel from "@/components/GamePanel";
import EndScreen from "@/components/EndScreen";
import WaitingRoom from "@/components/WaitingRoom";

type LoadState =
  | { kind: "loading" }
  | { kind: "missing" }
  | { kind: "full" }
  | { kind: "ready" };

const PLAYER_COLORS: Record<1 | 2, { bg: string; text: string; ring: string }> = {
  1: { bg: "bg-rose-500", text: "text-rose-700 dark:text-rose-300", ring: "ring-rose-400" },
  2: { bg: "bg-fuchsia-500", text: "text-fuchsia-700 dark:text-fuchsia-300", ring: "ring-fuchsia-400" },
};

export default function Room({ code }: { code: string }) {
  const supabase = useMemo(() => getSupabase(), []);
  const clientId = useMemo(() => getClientId(), []);

  const [load, setLoad] = useState<LoadState>({ kind: "loading" });
  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [rounds, setRounds] = useState<GameRound[]>([]);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);

  const joinAttempted = useRef(false);

  const me = players.find((p) => p.client_id === clientId) ?? null;
  const opponent = players.find((p) => p.client_id !== clientId) ?? null;

  const loadAll = useCallback(async () => {
    const { data: roomRow, error: roomErr } = await supabase
      .from("rooms")
      .select("*")
      .eq("code", code)
      .maybeSingle();
    if (roomErr) throw roomErr;
    if (!roomRow) {
      setLoad({ kind: "missing" });
      return null;
    }
    const r = roomRow as Room;

    const [{ data: ps }, { data: rs }, { data: ans }] = await Promise.all([
      supabase.from("players").select("*").eq("room_id", r.id),
      supabase
        .from("game_rounds")
        .select("*")
        .eq("room_id", r.id)
        .order("position", { ascending: true }),
      supabase.from("answers").select("*").eq("room_id", r.id),
    ]);

    setRoom(r);
    setPlayers((ps ?? []) as Player[]);
    setRounds((rs ?? []) as GameRound[]);
    setAnswers((ans ?? []) as Answer[]);
    return { room: r, players: (ps ?? []) as Player[] };
  }, [supabase, code]);

  const maybeJoin = useCallback(
    async (state: { room: Room; players: Player[] }) => {
      if (joinAttempted.current) return;
      const { room: r, players: ps } = state;
      const alreadyIn = ps.some((p) => p.client_id === clientId);
      if (alreadyIn) {
        setLoad({ kind: "ready" });
        return;
      }
      if (ps.length >= 2) {
        setLoad({ kind: "full" });
        return;
      }
      if (r.status !== "lobby") {
        setLoad({ kind: "full" });
        return;
      }
      joinAttempted.current = true;

      const trimmedName = getStoredPlayerName().trim() || null;
      const { error: joinErr } = await supabase.from("players").insert({
        room_id: r.id,
        player_number: 2,
        client_id: clientId,
        display_name: trimmedName,
      });
      if (joinErr) {
        await loadAll();
        return;
      }
      await loadAll();
      setLoad({ kind: "ready" });
    },
    [supabase, clientId, loadAll]
  );

  useEffect(() => {
    (async () => {
      try {
        const result = await loadAll();
        if (!result) return;
        await maybeJoin(result);
        setLoad((prev) => (prev.kind === "loading" ? { kind: "ready" } : prev));
      } catch (e) {
        console.error(e);
      }
    })();
  }, [loadAll, maybeJoin]);

  // Realtime: only depend on roomId (primitive) to avoid tearing down the channel.
  const roomId = room?.id ?? null;
  useEffect(() => {
    if (!roomId) return;
    const channel = supabase
      .channel(`room:${roomId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rooms", filter: `id=eq.${roomId}` },
        (payload) => {
          if (payload.eventType === "UPDATE" && payload.new) {
            setRoom(payload.new as Room);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "players", filter: `room_id=eq.${roomId}` },
        async () => {
          const { data } = await supabase
            .from("players")
            .select("*")
            .eq("room_id", roomId);
          setPlayers((data ?? []) as Player[]);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "game_rounds", filter: `room_id=eq.${roomId}` },
        async () => {
          const { data } = await supabase
            .from("game_rounds")
            .select("*")
            .eq("room_id", roomId)
            .order("position", { ascending: true });
          setRounds((data ?? []) as GameRound[]);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "answers", filter: `room_id=eq.${roomId}` },
        async () => {
          const { data } = await supabase
            .from("answers")
            .select("*")
            .eq("room_id", roomId);
          setAnswers((data ?? []) as Answer[]);
        }
      )
      .subscribe((status, err) => {
        console.log(`[mr-and-mrs] realtime status: ${status}`, err ?? "");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, roomId]);

  const score = useMemo(
    () => computeScore(rounds, answers, room?.wyr_mode ?? "both"),
    [rounds, answers, room?.wyr_mode]
  );

  if (load.kind === "loading") {
    return <CenterMessage title="Loading room…" />;
  }
  if (load.kind === "missing") {
    return (
      <CenterMessage title="Room not found" subtitle={`No room with code ${code}.`}>
        <Link href="/" className="underline underline-offset-4 opacity-70 hover:opacity-100">
          ← Back to home
        </Link>
      </CenterMessage>
    );
  }
  if (load.kind === "full") {
    return (
      <CenterMessage
        title="Room is full"
        subtitle="This room already has two players, or it's already in progress."
      >
        <Link href="/" className="underline underline-offset-4 opacity-70 hover:opacity-100">
          ← Back to home
        </Link>
      </CenterMessage>
    );
  }

  if (!room || !me) return <CenterMessage title="Loading…" />;

  const meColor = PLAYER_COLORS[me.player_number];

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <TopBar
        code={room.code}
        room={room}
        me={me}
        opponent={opponent}
        meColor={meColor}
        teamScore={score.team}
        myScore={me.player_number === 1 ? score.player1 : score.player2}
        oppScore={me.player_number === 1 ? score.player2 : score.player1}
        possible={score.total}
      />

      {actionError && (
        <div className="px-4 py-2 text-sm text-red-700 dark:text-red-300 bg-red-100 dark:bg-red-950/40 border-b border-red-300/40">
          {actionError}
        </div>
      )}

      {room.status === "lobby" && !opponent && (
        <WaitingRoom code={room.code} />
      )}

      {room.status === "lobby" && opponent && (
        <SetupPanel
          room={room}
          me={me}
          opponent={opponent}
          onError={(msg) => setActionError(msg)}
          clearError={() => setActionError(null)}
        />
      )}

      {room.status === "playing" && (
        <GamePanel
          room={room}
          me={me}
          opponent={opponent}
          rounds={rounds}
          answers={answers}
          onError={(msg) => setActionError(msg)}
          clearError={() => setActionError(null)}
        />
      )}

      {room.status === "ended" && (
        <EndScreen
          room={room}
          me={me}
          opponent={opponent}
          rounds={rounds}
          answers={answers}
          score={score}
          onError={(msg) => setActionError(msg ?? "Something went wrong.")}
        />
      )}
    </div>
  );
}

function TopBar({
  code,
  room,
  me,
  opponent,
  meColor,
  teamScore,
  myScore,
  oppScore,
  possible,
}: {
  code: string;
  room: Room;
  me: Player;
  opponent: Player | null;
  meColor: { bg: string; text: string; ring: string };
  teamScore: number;
  myScore: number;
  oppScore: number;
  possible: number;
}) {
  const [copied, setCopied] = useState(false);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  }

  const showScore = room.status === "playing" || room.status === "ended";

  return (
    <header className="px-4 py-2.5 flex items-center justify-between gap-3 border-b border-current/10 bg-gradient-to-r from-rose-200/40 via-pink-200/40 to-fuchsia-200/40 dark:from-rose-950/30 dark:via-pink-950/30 dark:to-fuchsia-950/30">
      <Link href="/" className="text-xs sm:text-sm opacity-70 hover:opacity-100 font-semibold">
        ← Home
      </Link>

      <button
        type="button"
        onClick={copyCode}
        className="group flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/70 dark:bg-zinc-900/70 hover:bg-white shadow-sm border border-current/10"
        title="Click to copy"
      >
        <span className="text-[10px] uppercase tracking-wider opacity-60">Room</span>
        <span className="font-mono text-base font-black tracking-[0.25em]">{code}</span>
        <span className="text-[10px] opacity-50 group-hover:opacity-100">
          {copied ? "Copied!" : "📋"}
        </span>
      </button>

      <div className="flex items-center gap-2">
        {showScore ? (
          room.scoring_mode === "team" ? (
            <span className="text-xs sm:text-sm px-3 py-1 rounded-full bg-white/70 dark:bg-zinc-900/70 border border-current/10 font-semibold">
              Score: <span className="font-black">{teamScore}</span>
              {possible > 0 && <span className="opacity-50"> / {possible}</span>}
            </span>
          ) : (
            <span className="text-xs sm:text-sm px-3 py-1 rounded-full bg-white/70 dark:bg-zinc-900/70 border border-current/10 font-semibold">
              You {myScore} · {opponent ? playerLabel(opponent) : "Partner"} {oppScore}
            </span>
          )
        ) : (
          <span className={`hidden sm:inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full text-white ${meColor.bg}`}>
            You · {playerLabel(me)}
          </span>
        )}
      </div>
    </header>
  );
}

function CenterMessage({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}) {
  return (
    <main className="flex-1 flex flex-col items-center justify-center gap-3 p-8 text-center">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {subtitle && <p className="opacity-70">{subtitle}</p>}
      {children}
    </main>
  );
}

// Re-export for consistency in other components that need the same accent.
export { PLAYER_COLORS };
