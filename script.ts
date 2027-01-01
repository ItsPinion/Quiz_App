import "./style.css";
import type { Question } from "./data";
import {
  loadQuestions,
  QUIZ_CATEGORIES,
  type Difficulty,
  type QuizSettings,
} from "./api";
import { formatScore, isCorrect, shuffle } from "./quiz";

const setup = document.getElementById("setup") as HTMLElement;
const app = document.getElementById("app") as HTMLElement;
const amountSelect = document.getElementById("amount") as HTMLSelectElement;
const categorySelect = document.getElementById(
  "category"
) as HTMLSelectElement;
const difficultySelect = document.getElementById(
  "difficulty"
) as HTMLSelectElement;
const statusElement = document.getElementById("status") as HTMLElement;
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
let loading = false;

function populateCategories(): void {
  for (const category of QUIZ_CATEGORIES) {
    const option = document.createElement("option");
    option.value = String(category.id);
    option.textContent = category.name;
    categorySelect.appendChild(option);
  }
}

function getSettings(): QuizSettings {
  const difficultyValue = difficultySelect.value;
  const difficulty: Difficulty | "" =
    difficultyValue === "easy" ||
    difficultyValue === "medium" ||
    difficultyValue === "hard"
      ? difficultyValue
      : "";

  return {
    amount: Number(amountSelect.value) || 10,
    category: Number(categorySelect.value) || 0,
    difficulty,
  };
}

function setStatus(message: string): void {
  statusElement.textContent = message;
}

async function startQuiz(): Promise<void> {
  if (loading) return;
  loading = true;

  const settings = getSettings();
  setStatus("Loading questions from Open Trivia DB…");
  startButton.disabled = true;
  startButton.textContent = "Loading…";

  try {
    const { questions, source, message } = await loadQuestions(settings);
    if (source === "fallback") {
      setStatus(
        `${message ?? "Live questions could not be loaded."} Built-in questions are being used instead.`
      );
    } else {
      setStatus("");
    }
    beginQuiz(questions);
  } finally {
    loading = false;
    startButton.disabled = false;
    startButton.textContent = "Start";
  }
}

function showSetup(): void {
  state = null;
  app.classList.add("hide");
  setup.classList.remove("hide");
  setStatus("");
  startButton.focus();
}

function beginQuiz(questions: Question[]): void {
  if (questions.length === 0) {
    setStatus("No questions are available for those settings. Try different options.");
    return;
  }

  // Shuffle a copy so neither the API payload nor the source data in
  // `data.ts` is mutated, and the quiz can be replayed without a reload.
  state = {
    questions: shuffle(questions),
    index: 0,
    score: 0,
    answered: false,
  };

  setup.classList.add("hide");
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

populateCategories();
startButton.addEventListener("click", () => {
  void startQuiz();
});
nextButton.addEventListener("click", nextQuestion);
restartButton.addEventListener("click", showSetup);
