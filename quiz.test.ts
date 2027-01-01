import { describe, expect, it } from "vitest";
import { fallbackQuestions } from "./data";
import { formatScore, isCorrect, shuffle } from "./quiz";

describe("shuffle", () => {
  it("does not mutate the input array", () => {
    const input = [1, 2, 3, 4, 5];
    const snapshot = [...input];
    shuffle(input);
    expect(input).toEqual(snapshot);
  });

  it("returns a permutation of the input", () => {
    const input = ["a", "b", "c", "d", "e"];
    const result = shuffle(input);
    expect(result).toHaveLength(input.length);
    expect([...result].sort()).toEqual([...input].sort());
  });

  it("returns a new array instance", () => {
    const input = [1, 2, 3];
    const result = shuffle(input);
    expect(result).not.toBe(input);
  });
});

describe("isCorrect", () => {
  it("matches the question's correct option exactly", () => {
    const question = fallbackQuestions[0];
    expect(isCorrect(question, question.correct)).toBe(true);
  });

  it("rejects a wrong option", () => {
    const question = fallbackQuestions[0];
    const wrong = question.options.find((option) => option !== question.correct);
    expect(wrong).toBeDefined();
    expect(isCorrect(question, wrong!)).toBe(false);
  });
});

describe("formatScore", () => {
  it("includes both the score and the total", () => {
    expect(formatScore(50, 50)).toBe("Your score is: 50 / 50");
    expect(formatScore(0, 50)).toBe("Your score is: 0 / 50");
    expect(formatScore(7, 50)).toBe("Your score is: 7 / 50");
  });
});

describe("quiz data", () => {
  it("contains 50 well-formed questions", () => {
    expect(fallbackQuestions).toHaveLength(50);

    for (const question of fallbackQuestions) {
      expect(question.question.length).toBeGreaterThan(0);
      expect(question.options).toHaveLength(4);
      expect(question.options).toContain(question.correct);
      expect(new Set(question.options).size).toBe(question.options.length);
    }
  });
});
