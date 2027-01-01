import { describe, expect, it } from "vitest";
import { fallbackQuestions } from "./data";
import {
  buildOpenTdbUrl,
  fetchAvailableQuestionCount,
  fetchCategories,
  fetchQuestionsFromApi,
  getFallbackQuestions,
  loadCategories,
  loadQuestions,
  mapOpenTdbResults,
  QuestionsApiError,
  QUIZ_CATEGORIES,
  type ApiRequestOptions,
  type QuizSettings,
} from "./api";

/** Injected so rate-limit cooldowns never slow the suite down. */
const instant: ApiRequestOptions = {
  sleep: async () => undefined,
  now: () => Date.now(),
};

function jsonResponse(payload: unknown, init: { ok?: boolean; status?: number } = {}): Response {
  return {
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => payload,
  } as unknown as Response;
}

function tokenResponse(): Response {
  return jsonResponse({ response_code: 0, token: "test-token" });
}

const settings: QuizSettings = { amount: 5, category: 0, difficulty: "" };

const oneResult = {
  question: "Capital%20of%20Spain%3F",
  correct_answer: "Madrid",
  incorrect_answers: ["Rome", "Paris", "Oslo"],
  category: "Geography",
  difficulty: "easy",
};

describe("buildOpenTdbUrl", () => {
  it("requests multiple-choice questions without optional filters for 'any'", () => {
    const url = new URL(buildOpenTdbUrl(settings));
    expect(url.origin + url.pathname).toBe("https://opentdb.com/api.php");
    expect(url.searchParams.get("amount")).toBe("5");
    expect(url.searchParams.get("type")).toBe("multiple");
    expect(url.searchParams.get("encode")).toBe("url3986");
    expect(url.searchParams.has("category")).toBe(false);
    expect(url.searchParams.has("difficulty")).toBe(false);
    expect(url.searchParams.has("token")).toBe(false);
  });

  it("adds category, difficulty, and token when present", () => {
    const url = new URL(
      buildOpenTdbUrl({ amount: 10, category: 22, difficulty: "hard" }, "tok123"),
    );
    expect(url.searchParams.get("category")).toBe("22");
    expect(url.searchParams.get("difficulty")).toBe("hard");
    expect(url.searchParams.get("token")).toBe("tok123");
  });

  it("clamps the amount to OpenTDB's 1-50 range", () => {
    expect(new URL(buildOpenTdbUrl({ ...settings, amount: 100 })).searchParams.get("amount")).toBe(
      "50",
    );
    expect(new URL(buildOpenTdbUrl({ ...settings, amount: 0 })).searchParams.get("amount")).toBe(
      "1",
    );
  });
});

describe("mapOpenTdbResults", () => {
  it("decodes URL-encoded text, maps fields, and keeps category/difficulty", () => {
    const questions = mapOpenTdbResults([oneResult]);

    expect(questions).toEqual([
      {
        question: "Capital of Spain?",
        options: ["Madrid", "Rome", "Paris", "Oslo"],
        correct: "Madrid",
        category: "Geography",
        difficulty: "easy",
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
  it("requests a token, sends it with the question request, and maps results", async () => {
    const urls: string[] = [];
    const fetcher = async (input: RequestInfo | URL) => {
      const url = String(input);
      urls.push(url);
      if (url.includes("api_token.php")) return tokenResponse();
      return jsonResponse({ response_code: 0, results: [oneResult] });
    };

    const questions = await fetchQuestionsFromApi(settings, fetcher as typeof fetch, instant);

    expect(urls[0]).toContain("api_token.php?command=request");
    expect(urls[1]).toContain("token=test-token");
    expect(questions[0].correct).toBe("Madrid");
  });

  it("throws a typed no-match error for response_code 1", async () => {
    const fetcher = async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("api_token.php")) return tokenResponse();
      return jsonResponse({ response_code: 1, results: [] });
    };

    await expect(
      fetchQuestionsFromApi(settings, fetcher as typeof fetch, instant),
    ).rejects.toMatchObject({ kind: "no-match" });
  });

  it("retries once after a rate-limit response and then succeeds", async () => {
    let questionCalls = 0;
    const fetcher = async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("api_token.php")) return tokenResponse();
      questionCalls += 1;
      if (questionCalls === 1) {
        return jsonResponse({ response_code: 5, results: [] }, { ok: false, status: 429 });
      }
      return jsonResponse({ response_code: 0, results: [oneResult] });
    };

    const questions = await fetchQuestionsFromApi(settings, fetcher as typeof fetch, instant);

    expect(questionCalls).toBe(2);
    expect(questions).toHaveLength(1);
  });

  it("resets an exhausted token (code 4) and retries", async () => {
    let questionCalls = 0;
    const urls: string[] = [];
    const fetcher = async (input: RequestInfo | URL) => {
      const url = String(input);
      urls.push(url);
      if (url.includes("command=request")) return tokenResponse();
      if (url.includes("command=reset")) {
        return jsonResponse({ response_code: 0 });
      }
      questionCalls += 1;
      if (questionCalls === 1) return jsonResponse({ response_code: 4, results: [] });
      return jsonResponse({ response_code: 0, results: [oneResult] });
    };

    const questions = await fetchQuestionsFromApi(settings, fetcher as typeof fetch, instant);

    expect(questions).toHaveLength(1);
    expect(urls.some((url) => url.includes("command=reset"))).toBe(true);
  });

  it("wraps malformed JSON as a bad-response error", async () => {
    const fetcher = async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("api_token.php")) return tokenResponse();
      return {
        ok: true,
        status: 200,
        json: async () => {
          throw new SyntaxError("unexpected token");
        },
      } as unknown as Response;
    };

    await expect(
      fetchQuestionsFromApi(settings, fetcher as typeof fetch, instant),
    ).rejects.toMatchObject({ kind: "bad-response" });
  });

  it("aborts a hanging request after the timeout", async () => {
    const fetcher = async (_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(new DOMException("aborted", "AbortError")),
        );
      });

    await expect(
      fetchQuestionsFromApi(settings, fetcher as typeof fetch, {
        ...instant,
        timeoutMs: 5,
      }),
    ).rejects.toBeInstanceOf(QuestionsApiError);
  });
});

describe("loadQuestions", () => {
  it("falls back to general built-in questions when the API is unreachable", async () => {
    const fetcher = async () => {
      throw new TypeError("network unavailable");
    };

    const result = await loadQuestions(
      { ...settings, amount: 5 },
      fetcher as typeof fetch,
      instant,
    );

    expect(result.source).toBe("fallback");
    expect(result.message).toBe("Could not reach Open Trivia DB.");
    expect(result.questions).toHaveLength(5);
    for (const question of result.questions) {
      expect(fallbackQuestions).toContain(question);
    }
  });

  it("returns no questions (not fallback) when no questions match", async () => {
    const fetcher = async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("api_token.php")) return tokenResponse();
      return jsonResponse({ response_code: 1, results: [] });
    };

    const result = await loadQuestions(settings, fetcher as typeof fetch, instant);

    expect(result.source).toBe("api");
    expect(result.questions).toEqual([]);
    expect(result.message).toContain("No questions match");
  });

  it("returns no questions when still rate-limited after retry", async () => {
    const fetcher = async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("api_token.php")) return tokenResponse();
      return jsonResponse({ response_code: 5, results: [] });
    };

    const result = await loadQuestions(settings, fetcher as typeof fetch, instant);

    expect(result.source).toBe("api");
    expect(result.questions).toEqual([]);
    expect(result.message).toContain("rate-limiting");
  });
});

describe("fallback questions", () => {
  it("returns the requested number of built-in questions", () => {
    const questions = getFallbackQuestions(7);
    expect(questions).toHaveLength(7);
    for (const question of questions) {
      expect(fallbackQuestions).toContain(question);
    }
  });

  it("never returns more built-in questions than exist", () => {
    expect(getFallbackQuestions(1000)).toHaveLength(fallbackQuestions.length);
  });
});

describe("fetchAvailableQuestionCount", () => {
  it("reads the difficulty-specific category count", async () => {
    const fetcher = async () =>
      jsonResponse({
        category_id: 22,
        category_question_count: {
          total_question_count: 383,
          total_easy_question_count: 121,
          total_medium_question_count: 179,
          total_hard_question_count: 83,
        },
      });

    await expect(
      fetchAvailableQuestionCount(
        { amount: 10, category: 22, difficulty: "hard" },
        fetcher as typeof fetch,
        instant,
      ),
    ).resolves.toBe(83);
  });

  it("reads the global verified total for 'any category'", async () => {
    const fetcher = async () =>
      jsonResponse({
        overall: { total_num_of_verified_questions: 5299 },
      });

    await expect(
      fetchAvailableQuestionCount(
        { amount: 10, category: 0, difficulty: "" },
        fetcher as typeof fetch,
        instant,
      ),
    ).resolves.toBe(5299);
  });
});

describe("categories", () => {
  it("parses the live category list", async () => {
    const fetcher = async () =>
      jsonResponse({
        trivia_categories: [
          { id: 22, name: "Geography" },
          { id: "bad", name: "Broken" },
          { id: 23, name: "History" },
        ],
      });

    await expect(fetchCategories(fetcher as typeof fetch, instant)).resolves.toEqual([
      { id: 22, name: "Geography" },
      { id: 23, name: "History" },
    ]);
  });

  it("loadCategories prepends Any and falls back to the embedded list on failure", async () => {
    const live = async () => jsonResponse({ trivia_categories: [{ id: 22, name: "Geography" }] });
    await expect(loadCategories(live as typeof fetch, instant)).resolves.toEqual([
      { id: 0, name: "Any category" },
      { id: 22, name: "Geography" },
    ]);

    const broken = async () => {
      throw new TypeError("offline");
    };
    await expect(loadCategories(broken as typeof fetch, instant)).resolves.toEqual(QUIZ_CATEGORIES);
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
