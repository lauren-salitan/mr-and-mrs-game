"use client";

import { useMemo, useState } from "react";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase";
import {
  playerLabel,
  type Answer,
  type GameRound,
  type Player,
  type Room,
  type WyrMode,
} from "@/lib/types";
import { effectiveFlavor, type Scoreboard } from "@/lib/scoring";
import { personalizeForViewer } from "@/lib/questionText";

export default function EndScreen({
  room,
  me,
  opponent,
  rounds,
  answers,
  score,
  onError,
}: {
  room: Room;
  me: Player;
  opponent: Player | null;
  rounds: GameRound[];
  answers: Answer[];
  score: Scoreboard;
  onError: (msg: string) => void;
}) {
  const supabase = useMemo(() => getSupabase(), []);
  const [busy, setBusy] = useState(false);

  async function playAgain() {
    setBusy(true);
    try {
      // Wipe rounds & answers, return room to lobby. Cascades take care of answers.
      const { error: dErr } = await supabase
        .from("game_rounds")
        .delete()
        .eq("room_id", room.id);
      if (dErr) throw dErr;

      const { error: rErr } = await supabase
        .from("rooms")
        .update({
          status: "lobby",
          current_round: 0,
          round_order: [],
        })
        .eq("id", room.id);
      if (rErr) throw rErr;
    } catch (e) {
      onError(errorMessage(e));
      setBusy(false);
    }
  }

  const p1 = me.player_number === 1 ? me : opponent;
  const p2 = me.player_number === 2 ? me : opponent;
  const headline =
    room.scoring_mode === "team"
      ? `${score.team} / ${score.total}`
      : score.player1 === score.player2
      ? "It's a tie!"
      : score.player1 > score.player2
      ? `${playerLabel(p1)} wins`
      : `${playerLabel(p2)} wins`;

  const subhead =
    room.scoring_mode === "team"
      ? scoreFlavor(score.team, score.total)
      : `${score.player1} – ${score.player2}`;

  return (
    <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-2xl mx-auto flex flex-col gap-6">
        <header className="text-center mt-4">
          <p className="text-[11px] uppercase tracking-widest opacity-60 font-bold">All done!</p>
          <h2 className="text-5xl sm:text-6xl font-black bg-gradient-to-r from-rose-500 via-pink-500 to-fuchsia-600 bg-clip-text text-transparent">
            {headline}
          </h2>
          <p className="mt-2 opacity-70">{subhead}</p>
        </header>

        {room.scoring_mode === "competitive" && (
          <div className="grid grid-cols-2 gap-3">
            <ScoreCard
              label={playerLabel(me) + " (you)"}
              score={me.player_number === 1 ? score.player1 : score.player2}
              accent="rose"
            />
            <ScoreCard
              label={playerLabel(opponent)}
              score={me.player_number === 1 ? score.player2 : score.player1}
              accent="fuchsia"
            />
          </div>
        )}

        <Recap rounds={rounds} answers={answers} me={me} opponent={opponent} wyrMode={room.wyr_mode} />

        <button
          type="button"
          onClick={playAgain}
          disabled={busy}
          className="self-center px-8 py-3 rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-fuchsia-600 text-white font-bold text-lg shadow-lg shadow-pink-500/30 hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
        >
          {busy ? "Resetting…" : "Play again →"}
        </button>
      </div>
    </main>
  );
}

function ScoreCard({
  label,
  score,
  accent,
}: {
  label: string;
  score: number;
  accent: "rose" | "fuchsia";
}) {
  const bg = accent === "rose" ? "from-rose-400 to-rose-600" : "from-fuchsia-400 to-fuchsia-600";
  return (
    <div className={`rounded-2xl bg-gradient-to-br ${bg} text-white p-5 shadow-lg`}>
      <p className="text-xs font-bold opacity-80 uppercase tracking-wider">{label}</p>
      <p className="text-5xl font-black mt-2">{score}</p>
    </div>
  );
}

function Recap({
  rounds,
  answers,
  me,
  opponent,
  wyrMode,
}: {
  rounds: GameRound[];
  answers: Answer[];
  me: Player;
  opponent: Player | null;
  wyrMode: WyrMode;
}) {
  return (
    <section className="rounded-2xl border border-current/10 bg-white/50 dark:bg-zinc-900/50 p-4 sm:p-5">
      <h3 className="font-black text-base mb-3">Recap</h3>
      <ul className="flex flex-col gap-2">
        {rounds.map((r) => (
          <li
            key={r.id}
            className="flex items-start gap-3 px-3 py-2 rounded-xl bg-white/70 dark:bg-zinc-900/70 border border-current/10"
          >
            <RecapBadge round={r} answers={answers} wyrMode={wyrMode} />
            <div className="flex-1">
              <p className="text-sm font-semibold leading-snug">
                {personalizeForViewer(r, me, opponent)}
              </p>
              <p className="text-[11px] opacity-60">
                {summarize(r, answers, me, opponent, wyrMode)}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RecapBadge({
  round,
  answers,
  wyrMode,
}: {
  round: GameRound;
  answers: Answer[];
  wyrMode: WyrMode;
}) {
  const rows = answers.filter((a) => a.round_id === round.id);
  const flavor = effectiveFlavor(round, wyrMode);

  if (flavor === "vote") {
    const v1 = rows.find((a) => a.player_number === 1 && a.role === "vote");
    const v2 = rows.find((a) => a.player_number === 2 && a.role === "vote");
    const agreed = v1 && v2 && v1.vote_player_number === v2.vote_player_number;
    return (
      <span
        className={`text-lg ${agreed ? "" : "opacity-40"}`}
        title={agreed ? "Agreed" : "Disagreed"}
      >
        {agreed ? "💖" : "💔"}
      </span>
    );
  }
  if (flavor === "both_self") {
    const s1 = rows.find((a) => a.player_number === 1 && a.role === "self");
    const s2 = rows.find((a) => a.player_number === 2 && a.role === "self");
    const matched = s1 && s2 && s1.option_index === s2.option_index;
    return (
      <span
        className={`text-lg ${matched ? "" : "opacity-40"}`}
        title={matched ? "Matched" : "Different picks"}
      >
        {matched ? "💖" : "💔"}
      </span>
    );
  }
  if (flavor === "one_sided") {
    const subject = round.subject_player;
    if (!subject) return <span className="text-lg opacity-40">·</span>;
    const self = rows.find((a) => a.player_number === subject && a.role === "self");
    const guesser = (subject === 1 ? 2 : 1) as 1 | 2;
    const guess = rows.find((a) => a.player_number === guesser && a.role === "guess");
    const correct = self && guess && self.option_index === guess.option_index;
    return <span className="text-lg">{correct ? "✅" : "❌"}</span>;
  }
  // both_ways: both pick + both guess; 0/1/2 correct guesses
  const self1 = rows.find((a) => a.player_number === 1 && a.role === "self");
  const self2 = rows.find((a) => a.player_number === 2 && a.role === "self");
  const guess1 = rows.find((a) => a.player_number === 1 && a.role === "guess");
  const guess2 = rows.find((a) => a.player_number === 2 && a.role === "guess");
  const p1 = self2 && guess1 && self2.option_index === guess1.option_index;
  const p2 = self1 && guess2 && self1.option_index === guess2.option_index;
  const cnt = (p1 ? 1 : 0) + (p2 ? 1 : 0);
  return <span className="text-lg">{cnt === 2 ? "💖" : cnt === 1 ? "🙂" : "😬"}</span>;
}

function summarize(
  round: GameRound,
  answers: Answer[],
  me: Player,
  opponent: Player | null,
  wyrMode: WyrMode
): string {
  const rows = answers.filter((a) => a.round_id === round.id);
  const flavor = effectiveFlavor(round, wyrMode);

  if (flavor === "vote") {
    const v1 = rows.find((a) => a.player_number === 1 && a.role === "vote")?.vote_player_number ?? null;
    const v2 = rows.find((a) => a.player_number === 2 && a.role === "vote")?.vote_player_number ?? null;
    if (!v1 || !v2) return "Incomplete";
    const name1 = (n: 1 | 2 | null) =>
      !n ? "—" : n === me.player_number ? playerLabel(me) : playerLabel(opponent);
    return `${playerLabel(me)} → ${name1(me.player_number === 1 ? v1 : v2)} · ${playerLabel(opponent)} → ${name1(me.player_number === 1 ? v2 : v1)}`;
  }
  if (flavor === "both_self") {
    const s1 = rows.find((a) => a.player_number === 1 && a.role === "self");
    const s2 = rows.find((a) => a.player_number === 2 && a.role === "self");
    const mePick = me.player_number === 1 ? s1 : s2;
    const oppPick = me.player_number === 1 ? s2 : s1;
    return `${playerLabel(me)}: ${mePick ? round.options[mePick.option_index ?? -1] ?? "—" : "—"} · ${playerLabel(opponent)}: ${oppPick ? round.options[oppPick.option_index ?? -1] ?? "—" : "—"}`;
  }
  if (flavor === "one_sided") {
    const subject = round.subject_player;
    if (!subject) return "Incomplete";
    const self = rows.find((a) => a.player_number === subject && a.role === "self");
    const guesser = (subject === 1 ? 2 : 1) as 1 | 2;
    const guess = rows.find((a) => a.player_number === guesser && a.role === "guess");
    const subjectName = subject === me.player_number ? playerLabel(me) : playerLabel(opponent);
    const guesserName = guesser === me.player_number ? playerLabel(me) : playerLabel(opponent);
    const selfWord = round.type === "would_you_rather" ? "Pick" : "Truth";
    return `${selfWord}: ${self ? round.options[self.option_index ?? -1] ?? "—" : "—"} · ${guesserName} guessed: ${guess ? round.options[guess.option_index ?? -1] ?? "—" : "—"} (about ${subjectName})`;
  }
  // both_ways
  const self1 = rows.find((a) => a.player_number === 1 && a.role === "self");
  const self2 = rows.find((a) => a.player_number === 2 && a.role === "self");
  return `${playerLabel(me)}: ${
    me.player_number === 1
      ? self1
        ? round.options[self1.option_index ?? -1] ?? "—"
        : "—"
      : self2
      ? round.options[self2.option_index ?? -1] ?? "—"
      : "—"
  } · ${playerLabel(opponent)}: ${
    me.player_number === 1
      ? self2
        ? round.options[self2.option_index ?? -1] ?? "—"
        : "—"
      : self1
      ? round.options[self1.option_index ?? -1] ?? "—"
      : "—"
  }`;
}

function scoreFlavor(score: number, total: number): string {
  if (total === 0) return "";
  const pct = score / total;
  if (pct >= 0.9) return "Soulmates 💗";
  if (pct >= 0.7) return "You know each other well!";
  if (pct >= 0.5) return "Solid — room to learn more.";
  if (pct >= 0.3) return "Plenty of fresh territory.";
  return "Wait, are you two new here? 😅";
}
