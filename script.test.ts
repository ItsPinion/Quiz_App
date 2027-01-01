// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fallbackQuestions, type Question } from "./data";

const API_QUESTIONS: Question[] = Array.from({ length: 5 }, (_, i) => ({
  question: `API question ${i + 1}?`,
  options: [`Correct ${i + 1}`, `Wrong ${i + 1}A`, `Wrong ${i + 1}B`, `Wrong ${i + 1}C`],
  correct: `Correct ${i + 1}`,
  category: "Geography",
  difficulty: "easy",
}));

function jsonResponse(payload: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: async () => payload,
  } as unknown as Response;
}

function routeByUrl(url: string, questionPayload: unknown): Response {
  if (url.includes("api_category.php")) {
    return jsonResponse({
      trivia_categories: [
        { id: 22, name: "Geography" },
        { id: 23, name: "History" },
      ],
    });
  }
  if (url.includes("api_token.php")) {
    return jsonResponse(
      url.includes("command=reset")
        ? { response_code: 0 }
        : { response_code: 0, token: "test-token" },
    );
  }
  if (url.includes("api_count")) {
    return jsonResponse({
      category_question_count: {
        total_question_count: 100,
        total_easy_question_count: 100,
        total_medium_question_count: 100,
        total_hard_question_count: 100,
      },
      overall: { total_num_of_verified_questions: 100 },
    });
  }
  return jsonResponse(questionPayload);
}

function stubApiSuccess() {
  const calls: string[] = [];
  const fetcher = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    return routeByUrl(url, {
      response_code: 0,
      results: API_QUESTIONS.map((question) => ({
        question: encodeURIComponent(question.question),
        correct_answer: encodeURIComponent(question.correct),
        incorrect_answers: question.options
          .filter((option) => option !== question.correct)
          .map(encodeURIComponent),
        category: question.category,
        difficulty: question.difficulty,
      })),
    });
  });
  vi.stubGlobal("fetch", fetcher);
  return { fetcher, calls };
}

function stubApiNoMatch() {
  const fetcher = vi.fn(async (input: RequestInfo | URL) =>
    routeByUrl(String(input), { response_code: 1, results: [] }),
  );
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

function stubApiFailure() {
  const fetcher = vi.fn(async (_input: RequestInfo | URL) => {
    throw new TypeError("network unavailable");
  });
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

async function loadApp(): Promise<void> {
  vi.resetModules();
  // Use the real page markup so tests cannot drift from index.html.
  const html = readFileSync(resolve(process.cwd(), "index.html"), "utf8");
  const parsed = new DOMParser().parseFromString(html, "text/html");
  document.body.innerHTML = parsed.body.innerHTML;
  await import("./script");
}

async function flushAsync(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
}

function click(element: Element): void {
  element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
}

async function clickStart(): Promise<void> {
  click(document.getElementById("start")!);
  await flushAsync();
}

function optionButtons(): HTMLButtonElement[] {
  return Array.from(document.querySelectorAll<HTMLButtonElement>(".option"));
}

function currentQuestion(): string {
  return document.getElementById("question")!.textContent ?? "";
}

function statusText(): string {
  return document.getElementById("status")!.textContent ?? "";
}

function progressText(): string {
  return document.getElementById("progress")!.textContent ?? "";
}

function questionFor(text: string, pool: Question[]) {
  const found = pool.find((question) => question.question === text);
  if (!found) throw new Error(`Unknown question: ${text}`);
  return found;
}

function answerCurrentQuestion(correctly: boolean, pool: Question[]): void {
  const question = questionFor(currentQuestion(), pool);
  const button = optionButtons().find((option) =>
    correctly ? option.textContent === question.correct : option.textContent !== question.correct,
  );
  if (!button) throw new Error("No matching option found");
  click(button);
}

function selectValue(id: string, value: string): void {
  const select = document.getElementById(id) as HTMLSelectElement;
  select.value = value;
}

beforeEach(() => {
  document.body.innerHTML = "";
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("quiz app", () => {
  it("fetches questions using the chosen settings, focuses the question, and reviews answers", async () => {
    const { calls } = stubApiSuccess();
    await loadApp();
    selectValue("amount", "5");
    selectValue("category", "22");
    selectValue("difficulty", "easy");

    await clickStart();

    const questionCall = calls.find((url) => url.includes("api.php?"));
    expect(questionCall).toBeDefined();
    expect(questionCall).toContain("amount=5");
    expect(questionCall).toContain("category=22");
    expect(questionCall).toContain("difficulty=easy");
    expect(questionCall).toContain("type=multiple");
    expect(questionCall).toContain("encode=url3986");
    expect(questionCall).toContain("token=test-token");

    expect(progressText()).toBe("Question 1 of 5");
    expect(document.activeElement).toBe(document.getElementById("question"));

    // First answer wrong, the rest correct -> 4 / 5 with a review section.
    answerCurrentQuestion(false, API_QUESTIONS);
    click(document.getElementById("next")!);
    for (let i = 1; i < API_QUESTIONS.length; i++) {
      answerCurrentQuestion(true, API_QUESTIONS);
      click(document.getElementById("next")!);
    }

    expect(currentQuestion()).toBe("Your score is: 4 / 5");
    expect(progressText()).toBe("Quiz complete");
    const review = document.querySelector(".review");
    expect(review?.textContent).toContain("Review your answers");
    expect(review?.textContent).toContain("Geography · easy");
    expect(review?.textContent).toMatch(/Your answer: Wrong \d+[ABC]/);
    expect(review?.textContent).toMatch(/Correct answer: Correct \d+/);
    expect(statusText()).toBe("");
  });

  it("falls back to the general built-in set when the API cannot be reached", async () => {
    stubApiFailure();
    await loadApp();
    selectValue("amount", "10");

    await clickStart();

    expect(statusText()).toContain("Could not reach Open Trivia DB.");
    expect(statusText()).toContain("Showing the general built-in question set.");
    expect(optionButtons()).toHaveLength(4);

    for (let i = 0; i < 10; i++) {
      answerCurrentQuestion(true, fallbackQuestions);
      click(document.getElementById("next")!);
    }

    expect(currentQuestion()).toBe("Your score is: 10 / 10");
  });

  it("stays on setup with an explanation when no questions match", async () => {
    stubApiNoMatch();
    await loadApp();
    selectValue("amount", "5");
    selectValue("category", "22");
    selectValue("difficulty", "easy");

    await clickStart();

    expect(document.getElementById("setup")!.classList.contains("hide")).toBe(false);
    expect(document.getElementById("app")!.classList.contains("hide")).toBe(true);
    expect(statusText()).toContain("No questions match those settings.");
    expect(optionButtons()).toHaveLength(0);
  });

  it("does not advance when Next is clicked before answering", async () => {
    stubApiSuccess();
    await loadApp();
    selectValue("amount", "5");

    await clickStart();
    const first = currentQuestion();

    click(document.getElementById("next")!);

    expect(currentQuestion()).toBe(first);
  });

  it("disables every option and highlights the correct one after answering", async () => {
    stubApiSuccess();
    await loadApp();
    selectValue("amount", "5");

    await clickStart();
    const question = questionFor(currentQuestion(), API_QUESTIONS);

    answerCurrentQuestion(false, API_QUESTIONS);

    const buttons = optionButtons();
    expect(buttons).toHaveLength(4);
    for (const button of buttons) {
      expect(button.disabled).toBe(true);
    }
    const correct = buttons.find((button) => button.textContent === question.correct);
    expect(correct?.classList.contains("correct")).toBe(true);
  });

  it("returns to the setup screen from Play again so settings can be changed", async () => {
    stubApiSuccess();
    await loadApp();
    selectValue("amount", "5");

    await clickStart();
    for (let i = 0; i < API_QUESTIONS.length; i++) {
      answerCurrentQuestion(true, API_QUESTIONS);
      click(document.getElementById("next")!);
    }
    expect(currentQuestion()).toBe("Your score is: 5 / 5");

    const restart = document.getElementById("restart")!;
    expect(restart.classList.contains("hide")).toBe(false);
    click(restart);

    expect(document.getElementById("app")!.classList.contains("hide")).toBe(true);
    expect(document.getElementById("setup")!.classList.contains("hide")).toBe(false);
    expect(progressText()).toBe("");
    expect((document.getElementById("start") as HTMLButtonElement).disabled).toBe(false);
  });
});
