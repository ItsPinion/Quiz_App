// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiDummyData, type Question } from "./data";

const APP_MARKUP = `
  <section id="setup">
    <h1 id="setup-title">Quiz App</h1>
    <div class="settings">
      <label for="amount">
        Questions
        <select id="amount" name="amount">
          <option value="5">5</option>
          <option value="10" selected>10</option>
          <option value="50">50</option>
        </select>
      </label>
      <label for="category">
        Category
        <select id="category" name="category"></select>
      </label>
      <label for="difficulty">
        Difficulty
        <select id="difficulty" name="difficulty">
          <option value="" selected>Any difficulty</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
      </label>
    </div>
    <button id="start" type="button">Start</button>
  </section>
  <p id="status" role="status" aria-live="polite"></p>
  <main id="app" class="hide">
    <h1 class="sr-only">Quiz App</h1>
    <div id="question" aria-live="polite"></div>
    <div id="answer" role="group" aria-label="Answer options"></div>
    <button id="next" type="button" class="hide">Next</button>
    <button id="restart" type="button" class="hide">Play again</button>
  </main>
`;

const API_QUESTIONS: Question[] = Array.from({ length: 5 }, (_, i) => ({
  question: `API question ${i + 1}?`,
  options: [
    `Correct ${i + 1}`,
    `Wrong ${i + 1}A`,
    `Wrong ${i + 1}B`,
    `Wrong ${i + 1}C`,
  ],
  correct: `Correct ${i + 1}`,
}));

function jsonResponse(payload: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: async () => payload,
  } as unknown as Response;
}

function stubApiSuccess() {
  const fetcher = vi.fn(async (_input: RequestInfo | URL) =>
    jsonResponse({
      response_code: 0,
      results: API_QUESTIONS.map((question) => ({
        question: encodeURIComponent(question.question),
        correct_answer: encodeURIComponent(question.correct),
        incorrect_answers: question.options
          .filter((option) => option !== question.correct)
          .map(encodeURIComponent),
      })),
    })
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
  document.body.innerHTML = APP_MARKUP;
  await import("./script");
}

async function flushAsync(): Promise<void> {
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
}

function click(element: Element): void {
  element.dispatchEvent(
    new MouseEvent("click", { bubbles: true, cancelable: true })
  );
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

function questionFor(text: string, pool: Question[]) {
  const found = pool.find((question) => question.question === text);
  if (!found) throw new Error(`Unknown question: ${text}`);
  return found;
}

function answerCurrentQuestion(correctly: boolean, pool: Question[]): void {
  const question = questionFor(currentQuestion(), pool);
  const button = optionButtons().find((option) =>
    correctly
      ? option.textContent === question.correct
      : option.textContent !== question.correct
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
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("quiz app", () => {
  it("fetches questions using the chosen settings and scores API questions", async () => {
    const fetcher = stubApiSuccess();
    await loadApp();
    selectValue("amount", "5");
    selectValue("category", "22");
    selectValue("difficulty", "easy");

    await clickStart();

    const url = String(fetcher.mock.calls[0][0]);
    expect(url).toContain("https://opentdb.com/api.php?");
    expect(url).toContain("amount=5");
    expect(url).toContain("category=22");
    expect(url).toContain("difficulty=easy");
    expect(url).toContain("type=multiple");
    expect(url).toContain("encode=url3986");

    for (let i = 0; i < API_QUESTIONS.length; i++) {
      answerCurrentQuestion(true, API_QUESTIONS);
      // A second activation (keyboard/screen reader) must not throw.
      answerCurrentQuestion(true, API_QUESTIONS);
      click(document.getElementById("next")!);
    }

    expect(currentQuestion()).toBe("Your score is: 5 / 5");
    expect(statusText()).toBe("");
  });

  it("falls back to built-in questions when the API cannot be reached", async () => {
    stubApiFailure();
    await loadApp();
    selectValue("amount", "10");

    await clickStart();

    expect(statusText()).toContain("Built-in questions are being used");
    expect(optionButtons()).toHaveLength(4);

    for (let i = 0; i < 10; i++) {
      answerCurrentQuestion(true, apiDummyData);
      click(document.getElementById("next")!);
    }

    expect(currentQuestion()).toBe("Your score is: 10 / 10");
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
    const correct = buttons.find(
      (button) => button.textContent === question.correct
    );
    expect(correct?.classList.contains("correct")).toBe(true);

    const wrong = buttons.find(
      (button) => button.textContent !== question.correct
    );
    // The clicked wrong option depends on shuffle order; at least the
    // correct-answer highlighting and disabled state are what matter here.
    expect(wrong).toBeDefined();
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
    expect(
      (document.getElementById("start") as HTMLButtonElement).disabled
    ).toBe(false);
  });
});
