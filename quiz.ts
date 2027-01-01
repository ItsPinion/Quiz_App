import type { Question } from "./data";

/**
 * Return a shuffled copy of `input` using the Fisher-Yates algorithm.
 * The input is never mutated, so callers can safely reuse the source data.
 */
export function shuffle<T>(input: readonly T[]): T[] {
  const result = [...input];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** True when `answer` is exactly the question's correct option. */
export function isCorrect(question: Question, answer: string): boolean {
  return question.correct === answer;
}

/** Human-readable final score, e.g. "Your score is: 42 / 50". */
export function formatScore(score: number, total: number): string {
  return `Your score is: ${score} / ${total}`;
}
