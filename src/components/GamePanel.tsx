"use client";

import { useMemo } from "react";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase";
import { playerLabel, type Answer, type GameRound, type Player, type Room } from "@/lib/types";
import { effectiveFlavor, roundComplete } from "@/lib/scoring";
import { personalizeForViewer } from "@/lib/questionText";

export default function GamePanel({
  room,
  me,
  opponent,
  rounds,
  answers,
  onError,
  clearError,
}: {
  room: Room;
  me: Player;
  opponent: Player | null;
  rounds: GameRound[];
  answers: Answer[];
  onError: (msg: string) => void;
  clearError: () => void;
}) {
  const supabase = useMemo(() => getSupabase(), []);
  const idx = room.current_round;
  const current = rounds.find((r) => r.position === idx) ?? null;

  const myAnswers = current
    ? answers.filter((a) => a.round_id === current.id && a.player_number === me.player_number)
    : [];
  const oppAnswers = current && opponent
    ? answers.filter((a) => a.round_id === current.id && a.player_number === opponent.player_number)
    : [];

  const revealed = current ? roundComplete(current, answers, room.wyr_mode) : false;
  const flavor = current ? effectiveFlavor(current, room.wyr_mode) : null;

  async function submitVote(votePlayerNumber: 1 | 2) {
    if (!current) return;
    clearError();
    try {
      const { error } = await supabase.from("answers").upsert(
        {
          round_id: current.id,
          room_id: current.room_id,
          player_number: me.player_number,
          role: "vote",
          vote_player_number: votePlayerNumber,
          option_index: null,
        },
        { onConflict: "round_id,player_number,role" }
      );
      if (error) throw error;
    } catch (e) {
      onError(errorMessage(e));
    }
  }

  async function submitTrivia(role: "self" | "guess", optionIndex: number) {
    if (!current) return;
    clearError();
    try {
      const { error } = await supabase.from("answers").upsert(
        {
          round_id: current.id,
          room_id: current.room_id,
          player_number: me.player_number,
          role,
          vote_player_number: null,
          option_index: optionIndex,
        },
        { onConflict: "round_id,player_number,role" }
      );
      if (error) throw error;
    } catch (e) {
      onError(errorMessage(e));
    }
  }

  async function advance() {
    if (!current) return;
    clearError();
    try {
      const isLast = idx >= rounds.length - 1;
      const { error } = await supabase
        .from("rooms")
        .update(
          isLast
            ? { status: "ended" }
            : { current_round: idx + 1 }
        )
        .eq("id", room.id)
        .eq("current_round", idx);
      if (error) throw error;
    } catch (e) {
      onError(errorMessage(e));
    }
  }

  if (!current) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-3">
        <p className="opacity-70">Loading round…</p>
      </main>
    );
  }

  return (
    <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-2xl mx-auto flex flex-col gap-6">
        <div className="text-center">
          <p className="text-[11px] uppercase tracking-widest opacity-60 font-bold">
            Question {idx + 1} of {rounds.length}
          </p>
          <div className="h-1.5 bg-current/10 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-rose-500 via-pink-500 to-fuchsia-600 transition-all"
              style={{ width: `${((idx + 1) / rounds.length) * 100}%` }}
            />
          </div>
        </div>

        {!revealed && flavor === "vote" && (
          <MostLikelyAnswer
            round={current}
            me={me}
            opponent={opponent}
            myAnswers={myAnswers}
            onVote={submitVote}
          />
        )}

        {!revealed && flavor === "both_self" && (
          <WyrAgreeAnswer
            round={current}
            myAnswers={myAnswers}
            onAnswer={(idx) => submitTrivia("self", idx)}
          />
        )}

        {!revealed && flavor === "one_sided" && (
          <TriviaOneSidedAnswer
            round={current}
            me={me}
            opponent={opponent}
            myAnswers={myAnswers}
            onAnswer={submitTrivia}
          />
        )}

        {!revealed && flavor === "both_ways" && (
          <TriviaBothWaysAnswer
            round={current}
            me={me}
            opponent={opponent}
            myAnswers={myAnswers}
            onAnswer={submitTrivia}
          />
        )}

        {!revealed && (
          <WaitingForOpponent
            opponent={opponent}
            isWaiting={awaitingPartner(current, me.player_number, opponent?.player_number ?? null, myAnswers, oppAnswers, room.wyr_mode)}
          />
        )}

        {revealed && (
          <RevealCard
            round={current}
            me={me}
            opponent={opponent}
            answers={answers}
            wyrMode={room.wyr_mode}
            onAdvance={advance}
            isLast={idx >= rounds.length - 1}
          />
        )}
      </div>
    </main>
  );
}

function isComplete(
  round: GameRound,
  who: 1 | 2,
  rows: Answer[],
  wyrMode: import("@/lib/types").WyrMode
): boolean {
  const flavor = effectiveFlavor(round, wyrMode);
  if (flavor === "vote") return rows.some((a) => a.role === "vote");
  if (flavor === "both_self") return rows.some((a) => a.role === "self");
  if (flavor === "one_sided") {
    if (round.subject_player === who) return rows.some((a) => a.role === "self");
    return rows.some((a) => a.role === "guess");
  }
  return rows.some((a) => a.role === "self") && rows.some((a) => a.role === "guess");
}

function awaitingPartner(
  round: GameRound,
  meNum: 1 | 2,
  oppNum: 1 | 2 | null,
  mine: Answer[],
  theirs: Answer[],
  wyrMode: import("@/lib/types").WyrMode
): boolean {
  if (oppNum === null) return false;
  return isComplete(round, meNum, mine, wyrMode) && !isComplete(round, oppNum, theirs, wyrMode);
}

function MostLikelyAnswer({
  round,
  me,
  opponent,
  myAnswers,
  onVote,
}: {
  round: GameRound;
  me: Player;
  opponent: Player | null;
  myAnswers: Answer[];
  onVote: (n: 1 | 2) => void;
}) {
  const vote = myAnswers.find((a) => a.role === "vote")?.vote_player_number ?? null;
  return (
    <div className="flex flex-col gap-5">
      <div className="text-center px-2">
        <p className="text-[11px] uppercase tracking-widest opacity-60 font-bold mb-2">
          Who is most likely to…
        </p>
        <h2 className="text-2xl sm:text-3xl font-black leading-tight">{round.text}</h2>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <VoteButton
          active={vote === 1}
          color="rose"
          label={me.player_number === 1 ? `${playerLabel(me)} (you)` : playerLabel(opponent ?? { display_name: null, player_number: 1 })}
          onClick={() => onVote(1)}
        />
        <VoteButton
          active={vote === 2}
          color="fuchsia"
          label={me.player_number === 2 ? `${playerLabel(me)} (you)` : playerLabel(opponent ?? { display_name: null, player_number: 2 })}
          onClick={() => onVote(2)}
        />
      </div>
    </div>
  );
}

function VoteButton({
  active,
  color,
  label,
  onClick,
}: {
  active: boolean;
  color: "rose" | "fuchsia";
  label: string;
  onClick: () => void;
}) {
  const palette =
    color === "rose"
      ? "from-rose-400 to-rose-600 shadow-rose-500/40"
      : "from-fuchsia-400 to-fuchsia-600 shadow-fuchsia-500/40";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl px-5 py-8 font-black text-lg text-white bg-gradient-to-br ${palette} shadow-lg hover:brightness-110 active:scale-[0.98] transition border-4 ${
        active ? "border-white" : "border-transparent"
      }`}
    >
      {label}
    </button>
  );
}

function TriviaOneSidedAnswer({
  round,
  me,
  opponent,
  myAnswers,
  onAnswer,
}: {
  round: GameRound;
  me: Player;
  opponent: Player | null;
  myAnswers: Answer[];
  onAnswer: (role: "self" | "guess", optionIndex: number) => void;
}) {
  const isSubject = round.subject_player === me.player_number;
  const role: "self" | "guess" = isSubject ? "self" : "guess";
  const selectedIdx = myAnswers.find((a) => a.role === role)?.option_index ?? null;
  const isWyr = round.type === "would_you_rather";

  const caption = isWyr
    ? isSubject
      ? "Would you rather…"
      : `What would ${playerLabel(opponent)} pick?`
    : isSubject
    ? "Tell the truth about yourself"
    : `Guess for ${playerLabel(opponent)}`;

  // For WYR one-way: the *prompt* is the headline ("Would you rather…" /
  // "What would Partner pick?"), and the question text becomes a smaller subtitle
  // so the player's role on this round is unmistakable.
  if (isWyr) {
    return (
      <div className="flex flex-col gap-5">
        <div className="text-center px-2">
          <p className="text-sm sm:text-base opacity-70 mb-3 leading-snug">
            {round.text}
          </p>
          <h2 className="text-2xl sm:text-3xl font-black leading-tight">
            {caption}
          </h2>
        </div>
        <OptionGrid
          options={round.options}
          selectedIdx={selectedIdx}
          onSelect={(i) => onAnswer(role, i)}
        />
      </div>
    );
  }

  // Trivia one-sided: the personalized question itself carries the perspective
  // ("Did you take piano lessons?" vs "Did Mike take piano lessons?"), so no
  // separate caption is needed.
  const personalized = personalizeForViewer(round, me, opponent);
  return (
    <div className="flex flex-col gap-5">
      <div className="text-center px-2">
        <h2 className="text-2xl sm:text-3xl font-black leading-tight">
          {personalized}
        </h2>
      </div>
      <OptionGrid
        options={round.options}
        selectedIdx={selectedIdx}
        onSelect={(i) => onAnswer(role, i)}
      />
    </div>
  );
}

function WyrAgreeAnswer({
  round,
  myAnswers,
  onAnswer,
}: {
  round: GameRound;
  myAnswers: Answer[];
  onAnswer: (optionIndex: number) => void;
}) {
  const selectedIdx = myAnswers.find((a) => a.role === "self")?.option_index ?? null;
  return (
    <div className="flex flex-col gap-5">
      <div className="text-center px-2">
        <p className="text-[11px] uppercase tracking-widest opacity-60 font-bold mb-2">
          Would you rather…
        </p>
        <h2 className="text-2xl sm:text-3xl font-black leading-tight">{round.text}</h2>
      </div>
      <OptionGrid
        options={round.options}
        selectedIdx={selectedIdx}
        onSelect={onAnswer}
      />
    </div>
  );
}

function TriviaBothWaysAnswer({
  round,
  me,
  opponent,
  myAnswers,
  onAnswer,
}: {
  round: GameRound;
  me: Player;
  opponent: Player | null;
  myAnswers: Answer[];
  onAnswer: (role: "self" | "guess", optionIndex: number) => void;
}) {
  const selfIdx = myAnswers.find((a) => a.role === "self")?.option_index ?? null;
  const guessIdx = myAnswers.find((a) => a.role === "guess")?.option_index ?? null;
  const isWyr = round.type === "would_you_rather";
  const selfLabel = isWyr ? `Your pick · ${playerLabel(me)}` : `Your answer · ${playerLabel(me)}`;
  const guessLabel = isWyr
    ? `What ${playerLabel(opponent)} would pick`
    : `Guess for ${playerLabel(opponent)}`;
  return (
    <div className="flex flex-col gap-6">
      <div className="text-center px-2">
        {isWyr && (
          <p className="text-[11px] uppercase tracking-widest opacity-60 font-bold mb-2">
            Would you rather…
          </p>
        )}
        <h2 className="text-2xl sm:text-3xl font-black leading-tight">{round.text}</h2>
      </div>
      <div className="rounded-2xl border-2 border-rose-300/60 dark:border-rose-700/60 bg-rose-50/70 dark:bg-rose-950/30 p-4">
        <p className="text-xs uppercase tracking-widest font-bold opacity-70 mb-3">
          {selfLabel}
        </p>
        <OptionGrid
          options={round.options}
          selectedIdx={selfIdx}
          onSelect={(i) => onAnswer("self", i)}
          accent="rose"
        />
      </div>
      <div className="rounded-2xl border-2 border-fuchsia-300/60 dark:border-fuchsia-700/60 bg-fuchsia-50/70 dark:bg-fuchsia-950/30 p-4">
        <p className="text-xs uppercase tracking-widest font-bold opacity-70 mb-3">
          {guessLabel}
        </p>
        <OptionGrid
          options={round.options}
          selectedIdx={guessIdx}
          onSelect={(i) => onAnswer("guess", i)}
          accent="fuchsia"
        />
      </div>
    </div>
  );
}

function OptionGrid({
  options,
  selectedIdx,
  onSelect,
  accent = "pink",
}: {
  options: string[];
  selectedIdx: number | null;
  onSelect: (idx: number) => void;
  accent?: "pink" | "rose" | "fuchsia";
}) {
  const accentBg =
    accent === "rose"
      ? "bg-rose-500"
      : accent === "fuchsia"
      ? "bg-fuchsia-500"
      : "bg-pink-500";
  return (
    <div className="grid grid-cols-2 gap-2">
      {options.map((opt, i) => {
        const active = selectedIdx === i;
        return (
          <button
            key={i}
            type="button"
            onClick={() => onSelect(i)}
            className={`px-4 py-3 rounded-xl font-bold transition border-2 ${
              active
                ? `${accentBg} text-white border-transparent shadow-md`
                : "bg-white/80 dark:bg-zinc-900/80 border-current/15 hover:border-current/30"
            }`}
          >
            {opt}
          </button>
        );
      })}
    </div>
  );
}

function WaitingForOpponent({
  opponent,
  isWaiting,
}: {
  opponent: Player | null;
  isWaiting: boolean;
}) {
  if (!isWaiting) return null;
  return (
    <div className="text-center text-sm opacity-70 flex flex-col items-center gap-2 py-2">
      <p>Waiting for {playerLabel(opponent)} to answer…</p>
      <div className="flex gap-1.5">
        <span className="w-2 h-2 rounded-full bg-pink-400 animate-bounce" />
        <span className="w-2 h-2 rounded-full bg-pink-400 animate-bounce [animation-delay:0.15s]" />
        <span className="w-2 h-2 rounded-full bg-pink-400 animate-bounce [animation-delay:0.3s]" />
      </div>
    </div>
  );
}

function RevealCard({
  round,
  me,
  opponent,
  answers,
  wyrMode,
  onAdvance,
  isLast,
}: {
  round: GameRound;
  me: Player;
  opponent: Player | null;
  answers: Answer[];
  wyrMode: import("@/lib/types").WyrMode;
  onAdvance: () => void;
  isLast: boolean;
}) {
  const roundAnswers = answers.filter((a) => a.round_id === round.id);
  const flavor = effectiveFlavor(round, wyrMode);
  const isWyr = round.type === "would_you_rather";

  let banner: React.ReactNode = null;
  let body: React.ReactNode = null;

  if (flavor === "vote") {
    const v1 = roundAnswers.find((a) => a.player_number === 1 && a.role === "vote");
    const v2 = roundAnswers.find((a) => a.player_number === 2 && a.role === "vote");
    const agreed = v1 && v2 && v1.vote_player_number === v2.vote_player_number;
    banner = (
      <Banner
        good={!!agreed}
        title={agreed ? "You agreed! 💖" : "You disagreed 🙃"}
      />
    );
    body = (
      <div className="grid grid-cols-2 gap-3">
        <VotePill
          who={me}
          choice={v1 && v2 ? choiceLabel(me, opponent, me.player_number === 1 ? v1.vote_player_number : v2.vote_player_number) : "—"}
        />
        <VotePill
          who={opponent}
          choice={v1 && v2 ? choiceLabel(me, opponent, me.player_number === 1 ? v2.vote_player_number : v1.vote_player_number) : "—"}
        />
      </div>
    );
  } else if (flavor === "both_self") {
    const s1 = roundAnswers.find((a) => a.player_number === 1 && a.role === "self");
    const s2 = roundAnswers.find((a) => a.player_number === 2 && a.role === "self");
    const matched = s1 && s2 && s1.option_index === s2.option_index;
    const meSelf = me.player_number === 1 ? s1 : s2;
    const oppSelf = me.player_number === 1 ? s2 : s1;
    banner = (
      <Banner
        good={!!matched}
        title={matched ? "You'd pick the same! 💖" : "You'd pick differently 🙃"}
      />
    );
    body = (
      <div className="grid grid-cols-2 gap-3">
        <PickPill
          who={playerLabel(me)}
          choice={meSelf ? round.options[meSelf.option_index ?? -1] ?? "—" : "—"}
        />
        <PickPill
          who={playerLabel(opponent)}
          choice={oppSelf ? round.options[oppSelf.option_index ?? -1] ?? "—" : "—"}
        />
      </div>
    );
  } else if (flavor === "one_sided") {
    const subject = round.subject_player;
    if (!subject) return null;
    const self = roundAnswers.find((a) => a.player_number === subject && a.role === "self");
    const guesser = (subject === 1 ? 2 : 1) as 1 | 2;
    const guess = roundAnswers.find((a) => a.player_number === guesser && a.role === "guess");
    const correct = self && guess && self.option_index === guess.option_index;
    const subjectName = subject === me.player_number ? playerLabel(me) : playerLabel(opponent);
    const guesserName = guesser === me.player_number ? playerLabel(me) : playerLabel(opponent);
    const selfLabel = isWyr ? `${subjectName}'s pick` : `${subjectName}'s answer`;
    banner = (
      <Banner
        good={!!correct}
        title={correct ? `${guesserName} got it right! 🎯` : "Not quite!"}
      />
    );
    body = (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white/80 dark:bg-zinc-900/80 border border-current/10 p-4">
          <p className="text-[11px] font-bold uppercase opacity-60 mb-1">
            {selfLabel}
          </p>
          <p className="text-xl font-black">
            {self ? round.options[self.option_index ?? -1] ?? "—" : "—"}
          </p>
        </div>
        <div className="rounded-2xl bg-white/80 dark:bg-zinc-900/80 border border-current/10 p-4">
          <p className="text-[11px] font-bold uppercase opacity-60 mb-1">
            {guesserName}&rsquo;s guess
          </p>
          <p className="text-xl font-black">
            {guess ? round.options[guess.option_index ?? -1] ?? "—" : "—"}
          </p>
        </div>
      </div>
    );
  } else {
    // both_ways
    const self1 = roundAnswers.find((a) => a.player_number === 1 && a.role === "self");
    const self2 = roundAnswers.find((a) => a.player_number === 2 && a.role === "self");
    const guess1 = roundAnswers.find((a) => a.player_number === 1 && a.role === "guess"); // p1 guesses p2
    const guess2 = roundAnswers.find((a) => a.player_number === 2 && a.role === "guess"); // p2 guesses p1
    const p1Correct = self2 && guess1 && self2.option_index === guess1.option_index;
    const p2Correct = self1 && guess2 && self1.option_index === guess2.option_index;
    const bothRight = p1Correct && p2Correct;
    const bothWrong = !p1Correct && !p2Correct;
    banner = (
      <Banner
        good={!!bothRight}
        title={
          bothRight
            ? isWyr
              ? "You picked the same! 💖"
              : "You both nailed it! 💖"
            : bothWrong
            ? isWyr
              ? "Total opposites."
              : "Better luck next time."
            : "Half right!"
        }
      />
    );
    const myNum = me.player_number;
    const meSelf = myNum === 1 ? self1 : self2;
    const meGuess = myNum === 1 ? guess1 : guess2;
    const oppSelf = myNum === 1 ? self2 : self1;
    const oppGuess = myNum === 1 ? guess2 : guess1;
    const selfHeading = isWyr ? "Picked:" : "Truth:";
    const guessHeading = (about: string) =>
      isWyr ? `Thought ${about} would pick:` : `Guess about ${about}:`;
    body = (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <TruthGuessPair
          who={playerLabel(me)}
          self={meSelf ? round.options[meSelf.option_index ?? -1] : "—"}
          guess={meGuess ? round.options[meGuess.option_index ?? -1] : "—"}
          selfHeading={selfHeading}
          guessHeading={guessHeading(playerLabel(opponent))}
          correct={!!(myNum === 1 ? p1Correct : p2Correct)}
        />
        <TruthGuessPair
          who={playerLabel(opponent)}
          self={oppSelf ? round.options[oppSelf.option_index ?? -1] : "—"}
          guess={oppGuess ? round.options[oppGuess.option_index ?? -1] : "—"}
          selfHeading={selfHeading}
          guessHeading={guessHeading(playerLabel(me))}
          correct={!!(myNum === 1 ? p2Correct : p1Correct)}
        />
      </div>
    );
  }

  const headerText = personalizeForViewer(round, me, opponent);

  return (
    <div className="flex flex-col gap-5">
      <div className="text-center px-2">
        <p className="text-[11px] uppercase tracking-widest opacity-60 font-bold mb-1">Reveal</p>
        <h2 className="text-xl sm:text-2xl font-black leading-tight">{headerText}</h2>
      </div>
      {banner}
      {body}
      <button
        type="button"
        onClick={onAdvance}
        className="self-center px-8 py-3 rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-fuchsia-600 text-white font-bold text-lg shadow-lg shadow-pink-500/30 hover:brightness-110 active:scale-[0.99]"
      >
        {isLast ? "See final score →" : "Next question →"}
      </button>
    </div>
  );
}

function Banner({ good, title }: { good: boolean; title: string }) {
  return (
    <div
      className={`text-center px-4 py-4 rounded-2xl font-black text-2xl text-white shadow-lg ${
        good
          ? "bg-gradient-to-r from-emerald-500 to-teal-500 shadow-emerald-500/30"
          : "bg-gradient-to-r from-amber-500 to-orange-500 shadow-amber-500/30"
      }`}
    >
      {title}
    </div>
  );
}

function PickPill({ who, choice }: { who: string; choice: string }) {
  return (
    <div className="rounded-2xl bg-white/80 dark:bg-zinc-900/80 border border-current/10 p-4">
      <p className="text-[11px] font-bold uppercase opacity-60 mb-1">
        {who}&rsquo;s pick
      </p>
      <p className="text-xl font-black">{choice}</p>
    </div>
  );
}

function VotePill({ who, choice }: { who: Player | null; choice: string }) {
  return (
    <div className="rounded-2xl bg-white/80 dark:bg-zinc-900/80 border border-current/10 p-4">
      <p className="text-[11px] font-bold uppercase opacity-60 mb-1">
        {playerLabel(who)}&rsquo;s vote
      </p>
      <p className="text-xl font-black">{choice}</p>
    </div>
  );
}

function TruthGuessPair({
  who,
  self,
  guess,
  selfHeading,
  guessHeading,
  correct,
}: {
  who: string;
  self: string;
  guess: string;
  selfHeading: string;
  guessHeading: string;
  correct: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border-2 p-4 ${
        correct
          ? "border-emerald-400 bg-emerald-50/60 dark:bg-emerald-950/30"
          : "border-current/10 bg-white/80 dark:bg-zinc-900/80"
      }`}
    >
      <p className="text-[11px] font-bold uppercase opacity-60 mb-2">{who}</p>
      <p className="text-xs opacity-70">{selfHeading}</p>
      <p className="text-base font-bold mb-2">{self}</p>
      <p className="text-xs opacity-70">{guessHeading}</p>
      <p className="text-base font-bold">{guess}</p>
      {correct && (
        <p className="mt-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
          +1 point
        </p>
      )}
    </div>
  );
}

function choiceLabel(
  me: Player,
  opponent: Player | null,
  pickedPlayerNumber: 1 | 2 | null
): string {
  if (!pickedPlayerNumber) return "—";
  if (pickedPlayerNumber === me.player_number) return playerLabel(me);
  return playerLabel(opponent);
}
