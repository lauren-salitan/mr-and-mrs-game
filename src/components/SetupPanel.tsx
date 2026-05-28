"use client";

import { useEffect, useMemo, useState } from "react";
import { getClientId } from "@/lib/clientId";
import { errorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase";
import {
  playerLabel,
  type Player,
  type Question,
  type QuestionType,
  type Room,
  type ScoringMode,
  type WyrMode,
} from "@/lib/types";
import { loadLibrary, saveQuestion, deleteSaved } from "@/lib/savedQuestions";

type AdHocQuestion = {
  localId: string;
  text: string;
  type: QuestionType;
  options: string[];
  subject_player: 1 | 2 | null;
};

const ALL_TYPES: QuestionType[] = [
  "most_likely",
  "would_you_rather",
  "trivia_one_sided",
  "trivia_both_ways",
];

type TypeCounts = Record<QuestionType, number>;
const emptyCounts: TypeCounts = {
  most_likely: 0,
  would_you_rather: 0,
  trivia_one_sided: 0,
  trivia_both_ways: 0,
};

export default function SetupPanel({
  room,
  me,
  opponent,
  onError,
  clearError,
}: {
  room: Room;
  me: Player;
  opponent: Player;
  onError: (msg: string) => void;
  clearError: () => void;
}) {
  const supabase = useMemo(() => getSupabase(), []);
  const clientId = useMemo(() => getClientId(), []);
  const [questionCount, setQuestionCount] = useState<number>(room.question_count || 10);
  const [mode, setMode] = useState<ScoringMode>(room.scoring_mode);
  const [library, setLibrary] = useState<Question[]>([]);
  const [defaultsByType, setDefaultsByType] = useState<TypeCounts>(emptyCounts);
  const [adHoc, setAdHoc] = useState<AdHocQuestion[]>([]);
  const [selectedSavedIds, setSelectedSavedIds] = useState<Set<string>>(new Set());
  const [busyStarting, setBusyStarting] = useState(false);

  const selectedTypes = useMemo<Set<QuestionType>>(
    () => new Set((room.selected_types ?? ALL_TYPES) as QuestionType[]),
    [room.selected_types]
  );
  const wyrMode: WyrMode = room.wyr_mode ?? "both";
  const wyrSelected = selectedTypes.has("would_you_rather");

  // Keep local state in sync with room (other player can change settings too).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setQuestionCount(room.question_count);
    setMode(room.scoring_mode);
  }, [room.question_count, room.scoring_mode]);

  // Load my saved library + per-type default counts.
  useEffect(() => {
    (async () => {
      try {
        const [lib, defaults] = await Promise.all([
          loadLibrary(clientId),
          supabase.from("questions").select("type").eq("is_default", true),
        ]);
        setLibrary(lib);
        const counts: TypeCounts = { ...emptyCounts };
        for (const row of (defaults.data ?? []) as { type: QuestionType }[]) {
          counts[row.type] = (counts[row.type] ?? 0) + 1;
        }
        setDefaultsByType(counts);
      } catch (e) {
        onError(errorMessage(e));
      }
    })();
  }, [clientId, supabase, onError]);

  async function updateMode(next: ScoringMode) {
    setMode(next);
    const { error } = await supabase
      .from("rooms")
      .update({ scoring_mode: next })
      .eq("id", room.id);
    if (error) onError(errorMessage(error));
  }

  async function updateCount(next: number) {
    setQuestionCount(next);
    const { error } = await supabase
      .from("rooms")
      .update({ question_count: next })
      .eq("id", room.id);
    if (error) onError(errorMessage(error));
  }

  async function toggleType(t: QuestionType) {
    const next = new Set(selectedTypes);
    if (next.has(t)) {
      if (next.size === 1) return; // keep at least one type selected
      next.delete(t);
    } else {
      next.add(t);
    }
    const arr = ALL_TYPES.filter((x) => next.has(x));
    const { error } = await supabase
      .from("rooms")
      .update({ selected_types: arr })
      .eq("id", room.id);
    if (error) onError(errorMessage(error));
  }

  async function updateWyrMode(next: WyrMode) {
    const { error } = await supabase
      .from("rooms")
      .update({ wyr_mode: next })
      .eq("id", room.id);
    if (error) onError(errorMessage(error));
  }

  function addAdHoc(q: Omit<AdHocQuestion, "localId">) {
    setAdHoc((prev) => [...prev, { ...q, localId: crypto.randomUUID() }]);
  }

  function removeAdHoc(localId: string) {
    setAdHoc((prev) => prev.filter((q) => q.localId !== localId));
  }

  function toggleSavedSelected(id: string) {
    setSelectedSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSaveAdHocToLibrary(item: AdHocQuestion) {
    try {
      const saved = await saveQuestion({
        clientId,
        text: item.text,
        type: item.type,
        options: item.options,
      });
      setLibrary((prev) => [saved, ...prev]);
      // Auto-select it so it gets included in the deck.
      setSelectedSavedIds((prev) => new Set(prev).add(saved.id));
    } catch (e) {
      onError(errorMessage(e));
    }
  }

  async function handleDeleteSaved(id: string) {
    try {
      await deleteSaved(id);
      setLibrary((prev) => prev.filter((q) => q.id !== id));
      setSelectedSavedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    } catch (e) {
      onError(errorMessage(e));
    }
  }

  async function handleStart() {
    clearError();
    setBusyStarting(true);
    try {
      // 1) Pool: defaults + ad-hoc + selected library Qs.
      const { data: defaultsRows, error: dErr } = await supabase
        .from("questions")
        .select("*")
        .eq("is_default", true);
      if (dErr) throw dErr;
      const defaults = (defaultsRows ?? []) as Question[];

      let savedSelected: Question[] = [];
      if (selectedSavedIds.size > 0) {
        const { data, error } = await supabase
          .from("questions")
          .select("*")
          .in("id", Array.from(selectedSavedIds));
        if (error) throw error;
        savedSelected = (data ?? []) as Question[];
      }

      type Candidate = {
        question_id: string | null;
        text: string;
        type: QuestionType;
        options: string[];
        subject_player: 1 | 2 | null;
      };

      const typeFilter = (t: QuestionType) => selectedTypes.has(t);

      const fromLibrary: Candidate[] = [...defaults, ...savedSelected]
        .filter((q) => typeFilter(q.type))
        .map((q) => ({
          question_id: q.id,
          text: q.text,
          type: q.type,
          options: q.options,
          subject_player: null,
        }));

      const fromAdHoc: Candidate[] = adHoc
        .filter((q) => typeFilter(q.type))
        .map((q) => ({
          question_id: null,
          text: q.text,
          type: q.type,
          options: q.options,
          subject_player: q.type === "trivia_one_sided" ? q.subject_player : null,
        }));

      // Always include every ad-hoc question; fill remainder randomly from library pool.
      const target = Math.max(1, questionCount);
      const pool = [...fromLibrary];
      // shuffle pool
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }

      const adHocSlice = fromAdHoc.slice(0, target);
      const remaining = Math.max(0, target - adHocSlice.length);
      const librarySlice = pool.slice(0, remaining);
      const combined = [...adHocSlice, ...librarySlice];

      if (combined.length === 0) {
        throw new Error(
          "No questions available — seed the default pool or add your own custom questions."
        );
      }

      // shuffle the combined deck so ad-hoc Qs aren't always first.
      for (let i = combined.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [combined[i], combined[j]] = [combined[j], combined[i]];
      }

      // For trivia_one_sided rounds (or WYR rounds when wyr_mode === 'one_way')
      // that don't already have a subject, strictly ALTERNATE the subject across
      // the deck so the two players get balanced turns. The starting player is
      // random so the first question isn't always P1's.
      let nextSubject: 1 | 2 = Math.random() < 0.5 ? 1 : 2;
      for (const c of combined) {
        const needsSubject =
          c.type === "trivia_one_sided" ||
          (c.type === "would_you_rather" && wyrMode === "one_way");
        if (needsSubject && !c.subject_player) {
          c.subject_player = nextSubject;
          nextSubject = nextSubject === 1 ? 2 : 1;
        }
      }

      const rows = combined.map((c, idx) => ({
        room_id: room.id,
        question_id: c.question_id,
        text: c.text,
        type: c.type,
        options: c.options,
        position: idx,
        subject_player: c.subject_player,
      }));

      const { data: inserted, error: insErr } = await supabase
        .from("game_rounds")
        .insert(rows)
        .select("id, position");
      if (insErr) throw insErr;

      const ordered = (inserted ?? [])
        .slice()
        .sort((a, b) => (a.position as number) - (b.position as number))
        .map((r) => r.id as string);

      const { error: updErr } = await supabase
        .from("rooms")
        .update({
          status: "playing",
          current_round: 0,
          round_order: ordered,
        })
        .eq("id", room.id)
        .eq("status", "lobby");
      if (updErr) throw updErr;
    } catch (e) {
      onError(errorMessage(e));
      setBusyStarting(false);
    }
  }

  const defaultsInPool = ALL_TYPES.reduce(
    (sum, t) => sum + (selectedTypes.has(t) ? defaultsByType[t] : 0),
    0
  );
  const savedInPool = library.filter(
    (q) => selectedSavedIds.has(q.id) && selectedTypes.has(q.type)
  ).length;
  const adHocInPool = adHoc.filter((q) => selectedTypes.has(q.type)).length;
  const maxAvailable = defaultsInPool + savedInPool + adHocInPool;
  const effectiveCount = Math.min(questionCount, Math.max(1, maxAvailable));

  return (
    <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-2xl mx-auto flex flex-col gap-6">
        <header className="text-center">
          <h2 className="text-2xl sm:text-3xl font-black mb-1">Game settings</h2>
          <p className="text-sm opacity-70">
            Both <strong>{playerLabel(me)}</strong> and <strong>{playerLabel(opponent)}</strong> can tweak these. Either of you can hit start.
          </p>
        </header>

        <Section title="Scoring mode">
          <div className="grid grid-cols-2 gap-3">
            <ModeOption
              active={mode === "team"}
              onClick={() => updateMode("team")}
              title="Team"
              subtitle="Play as a couple — one shared score."
              icon="💞"
            />
            <ModeOption
              active={mode === "competitive"}
              onClick={() => updateMode("competitive")}
              title="Competitive"
              subtitle="Each player has their own score. Who knows who better?"
              icon="🏆"
            />
          </div>
        </Section>

        <Section title="Question types" subtitle="Pick one or more — the deck will only pull from these.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {ALL_TYPES.map((t) => {
              const checked = selectedTypes.has(t);
              const onlyOne = checked && selectedTypes.size === 1;
              return (
                <label
                  key={t}
                  className={`flex items-start gap-3 px-3 py-2 rounded-xl border-2 cursor-pointer transition ${
                    checked
                      ? "border-pink-500 bg-pink-50/70 dark:bg-pink-950/30"
                      : "border-current/10 bg-white/60 dark:bg-zinc-900/60 hover:border-current/30"
                  } ${onlyOne ? "cursor-not-allowed opacity-90" : ""}`}
                  title={onlyOne ? "Keep at least one type selected." : undefined}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={onlyOne}
                    onChange={() => toggleType(t)}
                    className="mt-1 accent-pink-500"
                  />
                  <div className="flex-1">
                    <p className="text-sm font-semibold">{labelForType(t)}</p>
                    <p className="text-[11px] opacity-60">
                      {defaultsByType[t]} default{defaultsByType[t] === 1 ? "" : "s"} available
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        </Section>

        {wyrSelected && (
          <Section
            title="Would you rather — how to play"
            subtitle="Applies to every WYR question this game."
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <WyrModeOption
                active={wyrMode === "agree"}
                onClick={() => updateWyrMode("agree")}
                title="Just for yourself"
                subtitle="Both pick — see if you agree."
                icon="🤝"
              />
              <WyrModeOption
                active={wyrMode === "one_way"}
                onClick={() => updateWyrMode("one_way")}
                title="One-way guess"
                subtitle="One picks, the other guesses."
                icon="🎯"
              />
              <WyrModeOption
                active={wyrMode === "both"}
                onClick={() => updateWyrMode("both")}
                title="Both ways"
                subtitle="Both pick AND guess for each other."
                icon="💞"
              />
            </div>
          </Section>
        )}

        <Section title="How many questions?">
          <div className="flex items-center gap-4">
            <input
              type="range"
              min={5}
              max={30}
              step={1}
              value={questionCount}
              onChange={(e) => updateCount(Number(e.target.value))}
              className="flex-1 accent-pink-500"
            />
            <div className="w-14 text-center font-black text-xl">{questionCount}</div>
          </div>
          {maxAvailable < questionCount && (
            <p className="text-xs opacity-60 mt-2">
              Only {maxAvailable} question{maxAvailable === 1 ? "" : "s"} available — the round will use {effectiveCount}.
            </p>
          )}
        </Section>

        <Section
          title="Add custom questions"
          subtitle="Add Qs just for this game, or save them to your library to use again later."
        >
          <AdHocBuilder me={me} opponent={opponent} onAdd={addAdHoc} />
          {adHoc.length > 0 && (
            <ul className="mt-3 flex flex-col gap-2">
              {adHoc.map((q) => (
                <li
                  key={q.localId}
                  className="flex items-start gap-2 px-3 py-2 rounded-xl bg-white/70 dark:bg-zinc-900/70 border border-current/10"
                >
                  <div className="flex-1">
                    <p className="text-sm font-semibold">{q.text}</p>
                    <p className="text-[11px] opacity-60">
                      {labelForType(q.type)}
                      {q.options.length > 0 && ` · ${q.options.join(" / ")}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSaveAdHocToLibrary(q)}
                    className="text-xs px-2 py-1 rounded-lg bg-pink-100 dark:bg-pink-950 text-pink-700 dark:text-pink-200 hover:brightness-110"
                  >
                    Save to library
                  </button>
                  <button
                    type="button"
                    onClick={() => removeAdHoc(q.localId)}
                    className="text-xs px-2 py-1 rounded-lg bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-200 hover:brightness-110"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Section>

        {library.length > 0 && (
          <Section
            title="Your saved questions"
            subtitle="Tick the ones you want to include in this game's pool."
          >
            <ul className="flex flex-col gap-2">
              {library.map((q) => {
                const checked = selectedSavedIds.has(q.id);
                return (
                  <li
                    key={q.id}
                    className="flex items-start gap-3 px-3 py-2 rounded-xl bg-white/70 dark:bg-zinc-900/70 border border-current/10"
                  >
                    <label className="flex items-start gap-3 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSavedSelected(q.id)}
                        className="mt-1 accent-pink-500"
                      />
                      <div>
                        <p className="text-sm font-semibold">{q.text}</p>
                        <p className="text-[11px] opacity-60">
                          {labelForType(q.type)}
                          {q.options.length > 0 && ` · ${q.options.join(" / ")}`}
                        </p>
                      </div>
                    </label>
                    <button
                      type="button"
                      onClick={() => handleDeleteSaved(q.id)}
                      className="text-xs px-2 py-1 rounded-lg bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-200 hover:brightness-110"
                      title="Delete from library"
                    >
                      Delete
                    </button>
                  </li>
                );
              })}
            </ul>
          </Section>
        )}

        <button
          type="button"
          onClick={handleStart}
          disabled={busyStarting}
          className="w-full rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-fuchsia-600 hover:brightness-110 active:scale-[0.99] disabled:opacity-50 text-white text-lg font-bold py-4 shadow-lg shadow-pink-500/30 transition"
        >
          {busyStarting ? "Starting…" : "💞 Start the game"}
        </button>
      </div>
    </main>
  );
}

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-current/10 bg-white/50 dark:bg-zinc-900/50 p-4 sm:p-5">
      <h3 className="font-black text-base mb-1">{title}</h3>
      {subtitle && <p className="text-xs opacity-60 mb-3">{subtitle}</p>}
      {children}
    </section>
  );
}

function ModeOption({
  active,
  onClick,
  title,
  subtitle,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  subtitle: string;
  icon: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left p-4 rounded-2xl border-2 transition ${
        active
          ? "border-pink-500 bg-pink-100/70 dark:bg-pink-950/40 shadow-md"
          : "border-current/10 bg-white/60 dark:bg-zinc-900/60 hover:border-current/30"
      }`}
    >
      <div className="text-2xl mb-1">{icon}</div>
      <div className="font-black">{title}</div>
      <div className="text-xs opacity-70">{subtitle}</div>
    </button>
  );
}

function WyrModeOption({
  active,
  onClick,
  title,
  subtitle,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  subtitle: string;
  icon: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left p-3 rounded-2xl border-2 transition ${
        active
          ? "border-pink-500 bg-pink-100/70 dark:bg-pink-950/40 shadow-md"
          : "border-current/10 bg-white/60 dark:bg-zinc-900/60 hover:border-current/30"
      }`}
    >
      <div className="text-xl mb-1">{icon}</div>
      <div className="font-bold text-sm leading-tight">{title}</div>
      <div className="text-[11px] opacity-70 leading-snug mt-0.5">{subtitle}</div>
    </button>
  );
}

function labelForType(t: QuestionType): string {
  if (t === "most_likely") return "Who is most likely to…";
  if (t === "trivia_one_sided") return "Trivia · one-sided";
  if (t === "would_you_rather") return "Would you rather…";
  return "Trivia · both ways";
}

function AdHocBuilder({
  me,
  opponent,
  onAdd,
}: {
  me: Player;
  opponent: Player;
  onAdd: (q: {
    text: string;
    type: QuestionType;
    options: string[];
    subject_player: 1 | 2 | null;
  }) => void;
}) {
  const [text, setText] = useState("");
  const [type, setType] = useState<QuestionType>("most_likely");
  const [optionsText, setOptionsText] = useState("Yes, No");
  const [subject, setSubject] = useState<"random" | 1 | 2>("random");

  const needsOptions = type !== "most_likely";

  function handleAdd() {
    const t = text.trim();
    if (!t) return;
    const opts = needsOptions
      ? optionsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    if (needsOptions && opts.length < 2) return;

    onAdd({
      text: t,
      type,
      options: opts,
      subject_player:
        type === "trivia_one_sided"
          ? subject === "random"
            ? null
            : (subject as 1 | 2)
          : null,
    });
    setText("");
    setOptionsText("Yes, No");
    setSubject("random");
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="e.g. Who is most likely to leave dishes in the sink?"
        className="w-full rounded-xl border-2 border-current/15 bg-white/80 dark:bg-zinc-900/80 px-3 py-2 text-sm focus:outline-none focus:border-pink-500"
      />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <select
          value={type}
          onChange={(e) => setType(e.target.value as QuestionType)}
          className="rounded-xl border-2 border-current/15 bg-white/80 dark:bg-zinc-900/80 px-3 py-2 text-sm"
        >
          <option value="most_likely">Who is most likely…</option>
          <option value="would_you_rather">Would you rather…</option>
          <option value="trivia_one_sided">Trivia · one-sided</option>
          <option value="trivia_both_ways">Trivia · both ways</option>
        </select>
        {needsOptions && (
          <input
            value={optionsText}
            onChange={(e) => setOptionsText(e.target.value)}
            placeholder="Options, comma-separated"
            className="rounded-xl border-2 border-current/15 bg-white/80 dark:bg-zinc-900/80 px-3 py-2 text-sm focus:outline-none focus:border-pink-500"
          />
        )}
        {type === "trivia_one_sided" && (
          <select
            value={String(subject)}
            onChange={(e) =>
              setSubject(
                e.target.value === "random" ? "random" : (Number(e.target.value) as 1 | 2)
              )
            }
            className="rounded-xl border-2 border-current/15 bg-white/80 dark:bg-zinc-900/80 px-3 py-2 text-sm"
          >
            <option value="random">Random subject</option>
            <option value={1}>About {playerLabel(me)}</option>
            <option value={2}>About {playerLabel(opponent)}</option>
          </select>
        )}
      </div>
      <button
        type="button"
        onClick={handleAdd}
        disabled={!text.trim() || (needsOptions && optionsText.split(",").filter((s) => s.trim()).length < 2)}
        className="self-end text-sm px-4 py-2 rounded-xl bg-pink-500 text-white font-bold hover:brightness-110 disabled:opacity-40"
      >
        + Add question
      </button>
    </div>
  );
}
