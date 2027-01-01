// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiDummyData } from "./data";

const APP_MARKUP = `
  <main id="app" class="hide">
    <h1 class="sr-only">Quiz App</h1>
    <div id="question" aria-live="polite"></div>
    <div id="answer" role="group" aria-label="Answer options"></div>
    <button id="next" type="button" class="hide">Next</button>
    <button id="restart" type="button" class="hide">Play again</button>
  </main>
  <button id="start" type="button">Start</button>
`;

async function loadApp(): Promise<void> {
  vi.resetModules();
  document.body.innerHTML = APP_MARKUP;
  await import("./script");
}

function click(element: Element): void {
  element.dispatchEvent(
    new MouseEvent("click", { bubbles: true, cancelable: true })
  );
}

function optionButtons(): HTMLButtonElement[] {
  return Array.from(document.querySelectorAll<HTMLButtonElement>(".option"));
}

function currentQuestion(): string {
  return document.getElementById("question")!.textContent ?? "";
}

function questionFor(text: string) {
  const found = apiDummyData.find((question) => question.question === text);
  if (!found) throw new Error(`Unknown question: ${text}`);
  return found;
}

function answerCurrentQuestion(correctly: boolean): void {
  const question = questionFor(currentQuestion());
  const button = optionButtons().find((option) =>
    correctly
      ? option.textContent === question.correct
      : option.textContent !== question.correct
  );
  if (!button) throw new Error("No matching option found");
  click(button);
}

beforeEach(() => {
  document.body.innerHTML = "";
});

describe("quiz app", () => {
  it("shows 50/50 when every answer is correct", async () => {
    await loadApp();
    click(document.getElementById("start")!);

    for (let i = 0; i < apiDummyData.length; i++) {
      answerCurrentQuestion(true);
      // A second activation (keyboard/screen reader) must not throw.
      answerCurrentQuestion(true);
      click(document.getElementById("next")!);
    }

    expect(currentQuestion()).toBe("Your score is: 50 / 50");
  });

  it("shows 0/50 when every answer is wrong", async () => {
    await loadApp();
    click(document.getElementById("start")!);

    for (let i = 0; i < apiDummyData.length; i++) {
      answerCurrentQuestion(false);
      click(document.getElementById("next")!);
    }

    expect(currentQuestion()).toBe("Your score is: 0 / 50");
  });

  it("does not advance when Next is clicked before answering", async () => {
    await loadApp();
    click(document.getElementById("start")!);
    const first = currentQuestion();

    click(document.getElementById("next")!);

    expect(currentQuestion()).toBe(first);
  });

  it("disables every option and highlights the correct one after answering", async () => {
    await loadApp();
    click(document.getElementById("start")!);
    const question = questionFor(currentQuestion());

    answerCurrentQuestion(true);

    const buttons = optionButtons();
    expect(buttons).toHaveLength(4);
    for (const button of buttons) {
      expect(button.disabled).toBe(true);
    }
    const correct = buttons.find(
      (button) => button.textContent === question.correct
    );
    expect(correct?.classList.contains("correct")).toBe(true);
  });

  it("can restart and play again without reloading", async () => {
    await loadApp();
    click(document.getElementById("start")!);

    for (let i = 0; i < apiDummyData.length; i++) {
      answerCurrentQuestion(true);
      click(document.getElementById("next")!);
    }
    expect(currentQuestion()).toBe("Your score is: 50 / 50");

    const restart = document.getElementById("restart")!;
    expect(restart.classList.contains("hide")).toBe(false);
    click(restart);

    expect(currentQuestion()).not.toMatch(/^Your score is:/);
    expect(optionButtons()).toHaveLength(4);
  });
});
