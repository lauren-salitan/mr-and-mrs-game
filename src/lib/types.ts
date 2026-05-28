export type RoomStatus = "lobby" | "setup" | "playing" | "ended";
export type ScoringMode = "team" | "competitive";
// How "would you rather" rounds are played:
//   agree   — both pick their own answer, reveal compares (like most_likely)
//   one_way — one partner picks, the other guesses (like trivia_one_sided)
//   both    — both pick AND both guess for partner (current behavior)
export type WyrMode = "agree" | "one_way" | "both";

export type Room = {
  id: string;
  code: string;
  status: RoomStatus;
  scoring_mode: ScoringMode;
  question_count: number;
  current_round: number; // 0-indexed position in round_order
  round_order: string[]; // game_round ids, ordered
  wyr_mode: WyrMode;
  selected_types: QuestionType[];
  created_at: string;
};

export type Player = {
  id: string;
  room_id: string;
  player_number: 1 | 2;
  client_id: string;
  display_name: string | null;
  joined_at: string;
};

export function playerLabel(
  player: { display_name: string | null; player_number: 1 | 2 } | null | undefined
): string {
  if (!player) return "Partner";
  return player.display_name?.trim() || `Player ${player.player_number}`;
}

// "most_likely" — both vote which player; reveal agree/disagree
// "trivia_one_sided" — one player answers about themselves, partner guesses
// "trivia_both_ways" — both players answer about themselves AND guess for partner
// "would_you_rather" — same mechanic as trivia_both_ways; different copy
export type QuestionType =
  | "most_likely"
  | "trivia_one_sided"
  | "trivia_both_ways"
  | "would_you_rather";

export type Question = {
  id: string;
  text: string;
  type: QuestionType;
  // For trivia: short list of answer options (e.g. ["Yes", "No"], ["Dog", "Cat", "Neither"]).
  // For most_likely: ignored (always player1/player2 buttons).
  options: string[];
  is_default: boolean;
  // If the question was saved to a specific player's library, this is their client_id.
  owner_client_id: string | null;
  created_at: string;
};

// A game_round is one question scheduled in a specific room.
// `subject_player` is only meaningful for trivia_one_sided — it's the player
// who answers about themselves; the other player guesses.
// `text`, `type`, and `options` are inlined onto the row so library edits don't
// retroactively change played games.
export type GameRound = {
  id: string;
  room_id: string;
  question_id: string | null;
  text: string;
  type: QuestionType;
  options: string[];
  position: number;
  subject_player: 1 | 2 | null;
};

// One answer submitted by a player for a given round.
// For most_likely: `vote_player_number` is 1 or 2.
// For trivia: `option_index` is the chosen option; `role` says whether this was
// the player answering about themselves ("self") or guessing about partner ("guess").
export type AnswerRole = "vote" | "self" | "guess";

export type Answer = {
  id: string;
  round_id: string;
  room_id: string;
  player_number: 1 | 2;
  role: AnswerRole;
  vote_player_number: 1 | 2 | null;
  option_index: number | null;
  created_at: string;
};
