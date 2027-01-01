import { apiDummyData, type Question } from "./data";
import { formatScore, isCorrect, shuffle } from "./quiz";

const app = document.getElementById("app") as HTMLElement;
const startButton = document.getElementById("start") as HTMLButtonElement;
const questionElement = document.getElementById("question") as HTMLElement;
const answerElement = document.getElementById("answer") as HTMLElement;
const nextButton = document.getElementById("next") as HTMLButtonElement;
const restartButton = document.getElementById("restart") as HTMLButtonElement;

interface QuizState {
  questions: Question[];
  index: number;
  score: number;
  answered: boolean;
}

let state: QuizState | null = null;

function startQuiz(): void {
  // Shuffle a copy so the source data in `data.ts` is never mutated and the
  // quiz can be restarted without reloading the page.
  state = {
    questions: shuffle(apiDummyData),
    index: 0,
    score: 0,
    answered: false,
  };

  startButton.classList.add("hide");
  restartButton.classList.add("hide");
  app.classList.remove("hide");
  renderQuestion();
}

function renderQuestion(): void {
  if (!state) return;

  const question = state.questions[state.index];
  questionElement.textContent = question.question;
  answerElement.replaceChildren();

  for (const option of shuffle(question.options)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "option";
    button.textContent = option;
    button.addEventListener("click", () => selectAnswer(option, button));
    answerElement.appendChild(button);
  }

  state.answered = false;
  nextButton.classList.add("hide");
}

function selectAnswer(option: string, selected: HTMLButtonElement): void {
  // Guard first: a second activation (keyboard, screen reader, double click)
  // must be a no-op rather than touching stale state.
  if (!state || state.answered) return;
  state.answered = true;

  const question = state.questions[state.index];
  if (isCorrect(question, option)) {
    state.score += 1;
  } else {
    selected.classList.add("wrong");
  }

  const optionButtons = Array.from(
    answerElement.querySelectorAll<HTMLButtonElement>(".option")
  );
  for (const button of optionButtons) {
    // `disabled` blocks both pointer and keyboard activation.
    button.disabled = true;
    if (button.textContent === question.correct) {
      button.classList.add("correct");
    }
  }

  nextButton.classList.remove("hide");
  nextButton.focus();
}

function nextQuestion(): void {
  if (!state || !state.answered) return;

  state.index += 1;
  if (state.index >= state.questions.length) {
    endQuiz();
  } else {
    renderQuestion();
  }
}

function endQuiz(): void {
  if (!state) return;

  questionElement.textContent = formatScore(state.score, state.questions.length);
  answerElement.replaceChildren();
  nextButton.classList.add("hide");
  restartButton.classList.remove("hide");
  restartButton.focus();
}

startButton.addEventListener("click", startQuiz);
nextButton.addEventListener("click", nextQuestion);
restartButton.addEventListener("click", startQuiz);
