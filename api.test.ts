import { describe, expect, it, vi } from "vitest";
import { apiDummyData } from "./data";
import {
  buildOpenTdbUrl,
  fetchQuestionsFromApi,
  getFallbackQuestions,
  loadQuestions,
  mapOpenTdbResults,
  QUIZ_CATEGORIES,
  type QuizSettings,
} from "./api";

function jsonResponse(payload: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: async () => payload,
  } as unknown as Response;
}

const settings: QuizSettings = { amount: 5, category: 0, difficulty: "" };

describe("buildOpenTdbUrl", () => {
  it("requests multiple-choice questions without optional filters for 'any'", () => {
    const url = new URL(buildOpenTdbUrl(settings));
    expect(url.origin + url.pathname).toBe("https://opentdb.com/api.php");
    expect(url.searchParams.get("amount")).toBe("5");
    expect(url.searchParams.get("type")).toBe("multiple");
    expect(url.searchParams.get("encode")).toBe("url3986");
    expect(url.searchParams.has("category")).toBe(false);
    expect(url.searchParams.has("difficulty")).toBe(false);
  });

  it("adds category and difficulty filters when chosen", () => {
    const url = new URL(
      buildOpenTdbUrl({ amount: 10, category: 22, difficulty: "hard" })
    );
    expect(url.searchParams.get("category")).toBe("22");
    expect(url.searchParams.get("difficulty")).toBe("hard");
  });

  it("clamps the amount to OpenTDB's 1-50 range", () => {
    expect(
      new URL(buildOpenTdbUrl({ ...settings, amount: 100 })).searchParams.get(
        "amount"
      )
    ).toBe("50");
    expect(
      new URL(buildOpenTdbUrl({ ...settings, amount: 0 })).searchParams.get(
        "amount"
      )
    ).toBe("1");
  });
});

describe("mapOpenTdbResults", () => {
  it("decodes URL-encoded text and maps fields into Question shape", () => {
    const questions = mapOpenTdbResults([
      {
        question: "What%20is%20the%20capital%20of%20France%3F",
        correct_answer: "Paris",
        incorrect_answers: ["London", "Berlin", "Madrid"],
      },
    ]);

    expect(questions).toEqual([
      {
        question: "What is the capital of France?",
        options: ["Paris", "London", "Berlin", "Madrid"],
        correct: "Paris",
      },
    ]);
  });

  it("skips malformed entries instead of breaking the quiz", () => {
    const questions = mapOpenTdbResults([
      null,
      { question: "Missing answers" },
      {
        question: "Too few options?",
        correct_answer: "Yes",
        incorrect_answers: ["No"],
      },
      {
        question: "Duplicate options?",
        correct_answer: "Same",
        incorrect_answers: ["Same", "Other", "Another"],
      },
      {
        question: "Valid%3F",
        correct_answer: "Yes",
        incorrect_answers: ["No", "Maybe", "Never"],
      },
    ]);

    expect(questions).toHaveLength(1);
    expect(questions[0].question).toBe("Valid?");
  });
});

describe("fetchQuestionsFromApi", () => {
  it("fetches and maps a successful response", async () => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL) =>
      jsonResponse({
        response_code: 0,
        results: [
          {
            question: "Capital%20of%20Spain%3F",
            correct_answer: "Madrid",
            incorrect_answers: ["Rome", "Paris", "Oslo"],
          },
        ],
      })
    );

    const questions = await fetchQuestionsFromApi(
      settings,
      fetcher as unknown as typeof fetch
    );

    expect(String(fetcher.mock.calls[0][0])).toContain("amount=5");
    expect(questions[0]).toEqual({
      question: "Capital of Spain?",
      options: ["Madrid", "Rome", "Paris", "Oslo"],
      correct: "Madrid",
    });
  });

  it("throws a friendly error when OpenTDB has no matching questions", async () => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL) =>
      jsonResponse({ response_code: 1, results: [] })
    );

    await expect(
      fetchQuestionsFromApi(settings, fetcher as unknown as typeof fetch)
    ).rejects.toThrow("No questions match those settings.");
  });
});

describe("fallback questions", () => {
  it("returns the requested number of built-in questions", () => {
    const questions = getFallbackQuestions(7);
    expect(questions).toHaveLength(7);
    for (const question of questions) {
      expect(apiDummyData).toContain(question);
    }
  });

  it("never returns more built-in questions than exist", () => {
    expect(getFallbackQuestions(1000)).toHaveLength(apiDummyData.length);
  });

  it("is used by loadQuestions when the API is unreachable", async () => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL) => {
      throw new TypeError("network unavailable");
    });

    const result = await loadQuestions(
      { ...settings, amount: 5 },
      fetcher as unknown as typeof fetch
    );

    expect(result.source).toBe("fallback");
    expect(result.message).toBe("Could not reach Open Trivia DB.");
    expect(result.questions).toHaveLength(5);
  });

  it("is used by loadQuestions when the API is rate-limited", async () => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL) =>
      jsonResponse({ response_code: 5, results: [] })
    );

    const result = await loadQuestions(
      { ...settings, amount: 3 },
      fetcher as unknown as typeof fetch
    );

    expect(result.source).toBe("fallback");
    expect(result.questions).toHaveLength(3);
  });
});

describe("QUIZ_CATEGORIES", () => {
  it("starts with 'Any category' and has unique ids", () => {
    expect(QUIZ_CATEGORIES[0]).toEqual({ id: 0, name: "Any category" });
    const ids = QUIZ_CATEGORIES.map((category) => category.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(QUIZ_CATEGORIES).toContainEqual({ id: 22, name: "Geography" });
  });
});
