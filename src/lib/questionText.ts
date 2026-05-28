import { playerLabel, type GameRound, type Player } from "./types";

/**
 * Personalize a one-sided trivia question stored as "Did your partner X?".
 *   - For the subject answering about themselves, swap to second person ("Did you X?").
 *   - For the guesser, swap to the subject's name ("Did Mike X?").
 *
 * Default-pool one-sided questions all use "your partner" / "your partner's";
 * custom questions that don't follow that pattern pass through unchanged.
 *
 * Order matters: possessive ("your partner's") is replaced before the bare form
 * so the second pass doesn't accidentally turn "your" into "you's".
 */
export function personalizeQuestion(
  text: string,
  subjectName: string,
  isSubject: boolean
): string {
  if (isSubject) {
    return text
      // possessive form first
      .replace(/\bYour partner's\b/g, "Your")
      .replace(/\byour partner's\b/g, "your")
      // verb-fronted phrases need 3rd→2nd person conjugation
      .replace(/\bHas your partner\b/g, "Have you")
      .replace(/\bhas your partner\b/g, "have you")
      .replace(/\bDoes your partner\b/g, "Do you")
      .replace(/\bdoes your partner\b/g, "do you")
      .replace(/\bIs your partner\b/g, "Are you")
      .replace(/\bis your partner\b/g, "are you")
      // bare form
      .replace(/\bYour partner\b/g, "You")
      .replace(/\byour partner\b/g, "you")
      // gender-neutral 3rd-person possessive → 2nd-person
      .replace(/\btheir\b/g, "your");
  }
  return text
    .replace(/\bYour partner's\b/g, `${subjectName}'s`)
    .replace(/\byour partner's\b/g, `${subjectName}'s`)
    .replace(/\bYour partner\b/g, subjectName)
    .replace(/\byour partner\b/g, subjectName);
}

/**
 * Render the question text for the viewing player. For trivia one-sided rounds
 * the text is personalized; for every other round type the raw text is returned
 * unchanged (so we don't accidentally rewrite "would you rather…" copy).
 */
export function personalizeForViewer(
  round: GameRound,
  me: Player,
  opponent: Player | null
): string {
  if (round.type !== "trivia_one_sided") return round.text;
  if (!round.subject_player) return round.text;
  const isSubject = round.subject_player === me.player_number;
  const subj = isSubject ? playerLabel(me) : playerLabel(opponent);
  return personalizeQuestion(round.text, subj, isSubject);
}
