import { apiDummyData, type Question } from "./data";
import { shuffle } from "./quiz";

export type Difficulty = "easy" | "medium" | "hard";

export interface QuizSettings {
  /** Number of questions to request (OpenTDB allows 1–50 per call). */
  amount: number;
  /** OpenTDB category id, or 0 for "any category". */
  category: number;
  /** Difficulty filter, or "" for any difficulty. */
  difficulty: Difficulty | "";
}

export interface CategoryOption {
  id: number;
  name: string;
}

/**
 * Categories offered in the setup dropdown. These are OpenTDB's stable
 * category ids (https://opentdb.com/api_category.php); id 0 means "any".
 */
export const QUIZ_CATEGORIES: CategoryOption[] = [
  { id: 0, name: "Any category" },
  { id: 9, name: "General Knowledge" },
  { id: 10, name: "Entertainment: Books" },
  { id: 11, name: "Entertainment: Film" },
  { id: 12, name: "Entertainment: Music" },
  { id: 13, name: "Entertainment: Musicals & Theatres" },
  { id: 14, name: "Entertainment: Television" },
  { id: 15, name: "Entertainment: Video Games" },
  { id: 16, name: "Entertainment: Board Games" },
  { id: 17, name: "Science & Nature" },
  { id: 18, name: "Science: Computers" },
  { id: 19, name: "Science: Mathematics" },
  { id: 20, name: "Mythology" },
  { id: 21, name: "Sports" },
  { id: 22, name: "Geography" },
  { id: 23, name: "History" },
  { id: 24, name: "Politics" },
  { id: 25, name: "Art" },
  { id: 26, name: "Celebrities" },
  { id: 27, name: "Animals" },
  { id: 28, name: "Vehicles" },
  { id: 29, name: "Entertainment: Comics" },
  { id: 30, name: "Science: Gadgets" },
  { id: 31, name: "Entertainment: Japanese Anime & Manga" },
  { id: 32, name: "Entertainment: Cartoon & Animations" },
];

const API_BASE_URL = "https://opentdb.com/api.php";
const MIN_AMOUNT = 1;
const MAX_AMOUNT = 50;

function clampAmount(amount: number): number {
  if (!Number.isFinite(amount)) return 10;
  return Math.min(MAX_AMOUNT, Math.max(MIN_AMOUNT, Math.floor(amount)));
}

/** Build the OpenTDB request URL for the given settings. */
export function buildOpenTdbUrl(settings: QuizSettings): string {
  const params = new URLSearchParams({
    amount: String(clampAmount(settings.amount)),
    type: "multiple",
    encode: "url3986",
  });

  if (settings.category > 0) {
    params.set("category", String(settings.category));
  }
  if (settings.difficulty !== "") {
    params.set("difficulty", settings.difficulty);
  }

  return `${API_BASE_URL}?${params.toString()}`;
}

function decodeText(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function cleanText(value: unknown): string {
  return typeof value === "string" ? decodeText(value).trim() : "";
}

interface OpenTdbResponse {
  response_code?: unknown;
  results?: unknown;
}

function responseCodeMessage(code: unknown): string {
  switch (code) {
    case 1:
      return "No questions match those settings.";
    case 4:
      return "No more questions are available for those settings.";
    case 5:
      return "Open Trivia DB is rate-limiting requests right now.";
    default:
      return "Open Trivia DB returned an unexpected response.";
  }
}

/**
 * Map an OpenTDB `results` payload into the app's `Question` shape.
 * Malformed entries (missing fields, wrong number of choices, duplicates)
 * are skipped rather than breaking the quiz.
 */
export function mapOpenTdbResults(results: unknown): Question[] {
  if (!Array.isArray(results)) return [];

  const questions: Question[] = [];
  for (const entry of results) {
    if (typeof entry !== "object" || entry === null) continue;

    const record = entry as Record<string, unknown>;
    const question = cleanText(record.question);
    const correct = cleanText(record.correct_answer);
    const incorrect = Array.isArray(record.incorrect_answers)
      ? record.incorrect_answers.map(cleanText)
      : [];

    if (question === "" || correct === "" || incorrect.length !== 3) continue;
    if (incorrect.some((option) => option === "")) continue;

    const options = [correct, ...incorrect];
    if (new Set(options).size !== options.length) continue;

    questions.push({ question, options, correct });
  }
  return questions;
}

/** Fetch mapped questions from Open Trivia DB. Throws on any failure. */
export async function fetchQuestionsFromApi(
  settings: QuizSettings,
  fetcher: typeof fetch = fetch
): Promise<Question[]> {
  let response: Response;
  try {
    response = await fetcher(buildOpenTdbUrl(settings));
  } catch {
    throw new Error("Could not reach Open Trivia DB.");
  }

  if (!response.ok) {
    throw new Error(`Open Trivia DB responded with HTTP ${response.status}.`);
  }

  const payload = (await response.json()) as OpenTdbResponse;
  if (payload.response_code !== 0) {
    throw new Error(responseCodeMessage(payload.response_code));
  }

  const questions = mapOpenTdbResults(payload.results);
  if (questions.length === 0) {
    throw new Error("Open Trivia DB returned no usable questions.");
  }
  return questions;
}

/**
 * Built-in questions used when the API is unreachable, rate-limited, or has
 * no matches. Respects the requested amount by shuffling and slicing.
 */
export function getFallbackQuestions(amount: number): Question[] {
  const count = Math.min(
    apiDummyData.length,
    Math.max(1, clampAmount(amount))
  );
  return shuffle(apiDummyData).slice(0, count);
}

export type QuestionSource = "api" | "fallback";

export interface LoadQuestionsResult {
  questions: Question[];
  source: QuestionSource;
  /** Human-readable reason live questions could not be used (fallback only). */
  message?: string;
}

/**
 * Load questions for a quiz, falling back to the built-in questions in
 * `data.ts` whenever the API cannot provide them.
 */
export async function loadQuestions(
  settings: QuizSettings,
  fetcher: typeof fetch = fetch
): Promise<LoadQuestionsResult> {
  try {
    const questions = await fetchQuestionsFromApi(settings, fetcher);
    return { questions, source: "api" };
  } catch (error) {
    return {
      questions: getFallbackQuestions(settings.amount),
      source: "fallback",
      message:
        error instanceof Error
          ? error.message
          : "Live questions could not be loaded.",
    };
  }
}
