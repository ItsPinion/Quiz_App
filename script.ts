import "./style.css";
import type { Question } from "./data";
import {
  ensureOpenTdbToken,
  fetchAvailableQuestionCount,
  loadCategories,
  loadQuestions,
  QUIZ_CATEGORIES,
  type CategoryOption,
  type Difficulty,
  type QuizSettings,
} from "./api";
import { formatScore, isCorrect, shuffle } from "./quiz";

const setup = document.getElementById("setup") as HTMLElement;
const app = document.getElementById("app") as HTMLElement;
const amountSelect = document.getElementById("amount") as HTMLSelectElement;
const categorySelect = document.getElementById("category") as HTMLSelectElement;
const difficultySelect = document.getElementById("difficulty") as HTMLSelectElement;
const statusElement = document.getElementById("status") as HTMLElement;
const startButton = document.getElementById("start") as HTMLButtonElement;
const progressElement = document.getElementById("progress") as HTMLElement;
const questionElement = document.getElementById("question") as HTMLElement;
const answerElement = document.getElementById("answer") as HTMLElement;
const nextButton = document.getElementById("next") as HTMLButtonElement;
const restartButton = document.getElementById("restart") as HTMLButtonElement;

interface AnswerRecord {
  question: Question;
  selected: string;
  correct: boolean;
}

interface QuizState {
  questions: Question[];
  index: number;
  score: number;
  answered: boolean;
  answers: AnswerRecord[];
}

let state: QuizState | null = null;
let loading = false;
let countStatus = "";
let countTimer: ReturnType<typeof setTimeout> | undefined;
const availableCountCache = new Map<string, number>();

function populateCategories(categories: CategoryOption[]): void {
  const selected = categorySelect.value;
  categorySelect.replaceChildren();

  for (const category of categories) {
    const option = document.createElement("option");
    option.value = String(category.id);
    option.textContent = category.name;
    categorySelect.appendChild(option);
  }

  if (Array.from(categorySelect.options).some((option) => option.value === selected)) {
    categorySelect.value = selected;
  }
}

function getSettings(): QuizSettings {
  const difficultyValue = difficultySelect.value;
  const difficulty: Difficulty | "" =
    difficultyValue === "easy" || difficultyValue === "medium" || difficultyValue === "hard"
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

function applyAvailableCount(available: number): void {
  let adjusted = false;
  for (const option of Array.from(amountSelect.options)) {
    const disabled = Number(option.value) > available;
    option.disabled = disabled;
    if (disabled && amountSelect.value === option.value) {
      adjusted = true;
    }
  }

  if (available === 0) {
    countStatus =
      "No questions are available for this category and difficulty. Try different options.";
    setStatus(countStatus);
    return;
  }

  if (adjusted) {
    const enabled = Array.from(amountSelect.options).filter((option) => !option.disabled);
    if (enabled.length > 0) {
      amountSelect.value = enabled[enabled.length - 1].value;
    }
    countStatus = `Only ${available} question${available === 1 ? "" : "s"} available for this combination — amount adjusted to ${amountSelect.value}.`;
    setStatus(countStatus);
    return;
  }

  if (countStatus !== "" && statusElement.textContent === countStatus) {
    setStatus("");
  }
  countStatus = "";
}

async function refreshAvailableCount(): Promise<void> {
  const settings = getSettings();
  const key = `${settings.category}:${settings.difficulty}`;
  let available = availableCountCache.get(key);

  if (available === undefined) {
    try {
      available = await fetchAvailableQuestionCount(settings);
      availableCountCache.set(key, available);
    } catch {
      // Counts are advisory; the question request itself is authoritative.
      return;
    }
  }
  applyAvailableCount(available);
}

function scheduleCountRefresh(): void {
  if (countTimer !== undefined) clearTimeout(countTimer);
  countTimer = setTimeout(() => {
    void refreshAvailableCount();
  }, 500);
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

    if (questions.length === 0) {
      // No-match / still rate-limited: stay on setup so settings can change.
      setStatus(message ?? "No questions are available for those settings.");
      return;
    }

    if (source === "fallback") {
      setStatus(
        `${message ?? "Live questions could not be loaded."} Showing the general built-in question set.`,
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
  progressElement.textContent = "";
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
    answers: [],
  };

  setup.classList.add("hide");
  restartButton.classList.add("hide");
  app.classList.remove("hide");
  renderQuestion();
}

function renderQuestion(): void {
  if (!state) return;

  const question = state.questions[state.index];
  progressElement.textContent = `Question ${state.index + 1} of ${state.questions.length}`;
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
  questionElement.focus({ preventScroll: true });
}

function selectAnswer(option: string, selected: HTMLButtonElement): void {
  // Guard first: a second activation (keyboard, screen reader, double click)
  // must be a no-op rather than touching stale state.
  if (!state || state.answered) return;
  state.answered = true;

  const question = state.questions[state.index];
  const correct = isCorrect(question, option);
  state.answers.push({ question, selected: option, correct });
  if (correct) {
    state.score += 1;
  } else {
    selected.classList.add("wrong");
  }

  const optionButtons = Array.from(answerElement.querySelectorAll<HTMLButtonElement>(".option"));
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

function renderReview(): void {
  if (!state || state.answers.length === 0) return;

  const review = document.createElement("section");
  review.className = "review";
  review.setAttribute("aria-label", "Review your answers");

  const heading = document.createElement("h2");
  heading.textContent = "Review your answers";
  review.appendChild(heading);

  const list = document.createElement("ol");
  for (const answer of state.answers) {
    const item = document.createElement("li");

    const questionText = document.createElement("p");
    questionText.className = "review-question";
    questionText.textContent = answer.question.question;
    item.appendChild(questionText);

    const metaParts = [answer.question.category, answer.question.difficulty].filter(
      (part): part is string => part !== undefined && part !== "",
    );
    if (metaParts.length > 0) {
      const meta = document.createElement("p");
      meta.className = "review-meta";
      meta.textContent = metaParts.join(" · ");
      item.appendChild(meta);
    }

    const yours = document.createElement("p");
    yours.className = answer.correct ? "review-correct" : "review-wrong";
    yours.textContent = `Your answer: ${answer.selected}`;
    item.appendChild(yours);

    if (!answer.correct) {
      const correctAnswer = document.createElement("p");
      correctAnswer.className = "review-correct";
      correctAnswer.textContent = `Correct answer: ${answer.question.correct}`;
      item.appendChild(correctAnswer);
    }

    list.appendChild(item);
  }

  review.appendChild(list);
  answerElement.appendChild(review);
}

function endQuiz(): void {
  if (!state) return;

  progressElement.textContent = "Quiz complete";
  questionElement.textContent = formatScore(state.score, state.questions.length);
  answerElement.replaceChildren();
  renderReview();
  nextButton.classList.add("hide");
  restartButton.classList.remove("hide");
  restartButton.focus();
}

populateCategories(QUIZ_CATEGORIES);
void loadCategories()
  .then((categories) => populateCategories(categories))
  .catch(() => undefined);
// Request a session token up front (best effort) so the first Start does not
// need two back-to-back API calls.
void ensureOpenTdbToken().catch(() => undefined);

for (const select of [amountSelect, categorySelect, difficultySelect]) {
  select.addEventListener("change", scheduleCountRefresh);
}
startButton.addEventListener("click", () => {
  void startQuiz();
});
nextButton.addEventListener("click", nextQuestion);
restartButton.addEventListener("click", showSetup);
