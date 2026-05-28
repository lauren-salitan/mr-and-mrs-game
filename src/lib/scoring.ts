import type { Answer, GameRound, WyrMode } from "./types";

export type Scoreboard = {
  // For "team" mode, both team scores will equal team total.
  player1: number;
  player2: number;
  team: number;
  total: number; // total points possible across resolved rounds
};

function answersFor(round: GameRound, answers: Answer[]): Answer[] {
  return answers.filter((a) => a.round_id === round.id);
}

// What flavor of round is being played? Same shape regardless of whether
// the round started as a "would_you_rather" question or a "trivia_*" one.
//   vote      — most_likely (vote which player)
//   both_self — both pick from options for themselves, match = team point
//   one_sided — subject picks for self, partner guesses
//   both_ways — both pick AND both guess; up to 2 points
export type EffectiveFlavor = "vote" | "both_self" | "one_sided" | "both_ways";

export function effectiveFlavor(
  round: GameRound,
  wyrMode: WyrMode
): EffectiveFlavor {
  if (round.type === "most_likely") return "vote";
  if (round.type === "trivia_one_sided") return "one_sided";
  if (round.type === "trivia_both_ways") return "both_ways";
  // would_you_rather:
  if (wyrMode === "agree") return "both_self";
  if (wyrMode === "one_way") return "one_sided";
  return "both_ways";
}

// Returns points awarded for a single resolved round, indexed by who earns them.
function pointsForRound(
  round: GameRound,
  answers: Answer[],
  wyrMode: WyrMode
): { p1: number; p2: number; possible: number } {
  const rounds = answersFor(round, answers);
  const flavor = effectiveFlavor(round, wyrMode);

  if (flavor === "vote") {
    const v1 = rounds.find((a) => a.player_number === 1 && a.role === "vote");
    const v2 = rounds.find((a) => a.player_number === 2 && a.role === "vote");
    if (!v1 || !v2) return { p1: 0, p2: 0, possible: 1 };
    const agreed = v1.vote_player_number === v2.vote_player_number;
    return { p1: agreed ? 1 : 0, p2: agreed ? 1 : 0, possible: 1 };
  }

  if (flavor === "both_self") {
    const s1 = rounds.find((a) => a.player_number === 1 && a.role === "self");
    const s2 = rounds.find((a) => a.player_number === 2 && a.role === "self");
    if (!s1 || !s2) return { p1: 0, p2: 0, possible: 1 };
    const matched = s1.option_index === s2.option_index;
    return { p1: matched ? 1 : 0, p2: matched ? 1 : 0, possible: 1 };
  }

  if (flavor === "one_sided") {
    const subject = round.subject_player;
    if (!subject) return { p1: 0, p2: 0, possible: 1 };
    const self = rounds.find(
      (a) => a.player_number === subject && a.role === "self"
    );
    const guesser = (subject === 1 ? 2 : 1) as 1 | 2;
    const guess = rounds.find(
      (a) => a.player_number === guesser && a.role === "guess"
    );
    if (!self || !guess) return { p1: 0, p2: 0, possible: 1 };
    const correct = self.option_index === guess.option_index;
    return {
      p1: guesser === 1 && correct ? 1 : 0,
      p2: guesser === 2 && correct ? 1 : 0,
      possible: 1,
    };
  }

  // both_ways — each side guesses; 2 possible points.
  const self1 = rounds.find((a) => a.player_number === 1 && a.role === "self");
  const self2 = rounds.find((a) => a.player_number === 2 && a.role === "self");
  const guess1 = rounds.find((a) => a.player_number === 1 && a.role === "guess"); // P1 guesses about P2
  const guess2 = rounds.find((a) => a.player_number === 2 && a.role === "guess"); // P2 guesses about P1

  let p1 = 0;
  let p2 = 0;
  if (self2 && guess1 && self2.option_index === guess1.option_index) p1 += 1;
  if (self1 && guess2 && self1.option_index === guess2.option_index) p2 += 1;
  const allSubmitted = !!(self1 && self2 && guess1 && guess2);
  return { p1, p2, possible: allSubmitted ? 2 : 0 };
}

export function computeScore(
  rounds: GameRound[],
  answers: Answer[],
  wyrMode: WyrMode
): Scoreboard {
  let p1 = 0;
  let p2 = 0;
  let possible = 0;
  for (const r of rounds) {
    const { p1: a, p2: b, possible: c } = pointsForRound(r, answers, wyrMode);
    p1 += a;
    p2 += b;
    possible += c;
  }
  // In team mode the displayed score is the agreement/correct total across both partners.
  const team = p1 + p2;
  return { player1: p1, player2: p2, team, total: possible };
}

// What roles must this player_number submit for the given round before reveal?
export function requiredRoles(
  round: GameRound,
  playerNumber: 1 | 2,
  wyrMode: WyrMode
): Array<{ role: "vote" | "self" | "guess" }> {
  const flavor = effectiveFlavor(round, wyrMode);
  if (flavor === "vote") return [{ role: "vote" }];
  if (flavor === "both_self") return [{ role: "self" }];
  if (flavor === "one_sided") {
    if (round.subject_player === playerNumber) return [{ role: "self" }];
    return [{ role: "guess" }];
  }
  return [{ role: "self" }, { role: "guess" }];
}

// Returns true if everyone has submitted everything they owe for this round.
export function roundComplete(
  round: GameRound,
  answers: Answer[],
  wyrMode: WyrMode
): boolean {
  const a = answersFor(round, answers);
  const flavor = effectiveFlavor(round, wyrMode);

  if (flavor === "vote") {
    return (
      a.some((x) => x.player_number === 1 && x.role === "vote") &&
      a.some((x) => x.player_number === 2 && x.role === "vote")
    );
  }
  if (flavor === "both_self") {
    return (
      a.some((x) => x.player_number === 1 && x.role === "self") &&
      a.some((x) => x.player_number === 2 && x.role === "self")
    );
  }
  if (flavor === "one_sided") {
    const subject = round.subject_player;
    if (!subject) return false;
    const guesser = subject === 1 ? 2 : 1;
    return (
      a.some((x) => x.player_number === subject && x.role === "self") &&
      a.some((x) => x.player_number === guesser && x.role === "guess")
    );
  }
  return (
    a.some((x) => x.player_number === 1 && x.role === "self") &&
    a.some((x) => x.player_number === 2 && x.role === "self") &&
    a.some((x) => x.player_number === 1 && x.role === "guess") &&
    a.some((x) => x.player_number === 2 && x.role === "guess")
  );
}
