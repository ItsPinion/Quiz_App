import { fallbackQuestions, type Question } from "./data";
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
 * Fallback category list (OpenTDB's stable category ids from
 * https://opentdb.com/api_category.php). At runtime the app tries to load the
 * live list and only uses this when that request fails; id 0 means "any".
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
const CATEGORY_API_URL = "https://opentdb.com/api_category.php";
const COUNT_API_URL = "https://opentdb.com/api_count.php";
const GLOBAL_COUNT_API_URL = "https://opentdb.com/api_count_global.php";
const TOKEN_API_URL = "https://opentdb.com/api_token.php";
const MIN_AMOUNT = 1;
const MAX_AMOUNT = 50;
const RATE_LIMIT_MS = 5100;
const DEFAULT_TIMEOUT_MS = 10000;
const TOKEN_STORAGE_KEY = "quiz-app-opentdb-token";
const CATEGORIES_STORAGE_KEY = "quiz-app-opentdb-categories-v1";
const CATEGORIES_CACHE_MS = 7 * 24 * 60 * 60 * 1000;

export interface ApiRequestOptions {
  /** Injectable delay, used by tests to avoid real rate-limit waits. */
  sleep?: (ms: number) => Promise<void>;
  /** Injectable clock, used by tests. */
  now?: () => number;
  /** Abort a request that takes longer than this. */
  timeoutMs?: number;
}

export type QuestionsApiErrorKind =
  "unreachable" | "no-match" | "rate-limit" | "bad-response" | "token";

export class QuestionsApiError extends Error {
  readonly kind: QuestionsApiErrorKind;

  constructor(kind: QuestionsApiErrorKind, message: string) {
    super(message);
    this.name = "QuestionsApiError";
    this.kind = kind;
  }
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resolveOptions(options?: ApiRequestOptions): Required<ApiRequestOptions> {
  return {
    sleep: options?.sleep ?? defaultSleep,
    now: options?.now ?? Date.now,
    timeoutMs: options?.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  };
}

// --- request serialization + rate limiting ---------------------------------
// OpenTDB allows one request per IP every 5 seconds. Serializing every call
// through one queue and spacing them out avoids self-inflicted 429s from
// overlapping count/token/category/question requests.

let requestQueue: Promise<unknown> = Promise.resolve();
let lastRateLimitedRequestAt: number | null = null;
let memoryToken = "";

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = requestQueue.then(task, task);
  requestQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function waitForRateLimit(opts: Required<ApiRequestOptions>): Promise<void> {
  if (lastRateLimitedRequestAt === null) return;
  const elapsed = opts.now() - lastRateLimitedRequestAt;
  const remaining = RATE_LIMIT_MS - elapsed;
  if (remaining > 0) {
    await opts.sleep(remaining);
  }
}

function readStorage(storage: "session" | "local", key: string): string | null {
  try {
    const area = storage === "session" ? globalThis.sessionStorage : globalThis.localStorage;
    return area?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeStorage(storage: "session" | "local", key: string, value: string): void {
  try {
    const area = storage === "session" ? globalThis.sessionStorage : globalThis.localStorage;
    area?.setItem(key, value);
  } catch {
    // Storage can be unavailable (privacy mode, non-browser env); callers fall
    // back to in-memory state.
  }
}

function removeStorage(storage: "session" | "local", key: string): void {
  try {
    const area = storage === "session" ? globalThis.sessionStorage : globalThis.localStorage;
    area?.removeItem(key);
  } catch {
    // Ignore unavailable storage.
  }
}

function storedToken(): string {
  return readStorage("session", TOKEN_STORAGE_KEY) || memoryToken || "";
}

function storeToken(token: string): void {
  memoryToken = token;
  if (token === "") {
    removeStorage("session", TOKEN_STORAGE_KEY);
  } else {
    writeStorage("session", TOKEN_STORAGE_KEY, token);
  }
}

interface FetchedJson {
  payload: unknown;
  status: number;
}

type LimiterMode = "wait-and-stamp" | "wait-only" | "none";

async function fetchJson(
  url: string,
  fetcher: typeof fetch,
  opts: Required<ApiRequestOptions>,
  options: { limiter?: LimiterMode } = {},
): Promise<FetchedJson> {
  const limiter = options.limiter ?? "wait-and-stamp";
  return enqueue(async () => {
    if (limiter !== "none") {
      await waitForRateLimit(opts);
      if (limiter === "wait-and-stamp") {
        lastRateLimitedRequestAt = opts.now();
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
    let response: Response;
    try {
      response = await fetcher(url, { signal: controller.signal });
    } catch {
      throw new QuestionsApiError("unreachable", "Could not reach Open Trivia DB.");
    } finally {
      clearTimeout(timer);
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      if (!response.ok) {
        throw new QuestionsApiError(
          response.status === 429 ? "rate-limit" : "unreachable",
          response.status === 429
            ? "Open Trivia DB is rate-limiting requests right now."
            : `Open Trivia DB responded with HTTP ${response.status}.`,
        );
      }
      throw new QuestionsApiError(
        "bad-response",
        "Open Trivia DB returned an unreadable response.",
      );
    }

    if (!response.ok) {
      const code = payloadRecord(payload)?.response_code;
      if (response.status === 429 || code === 5) {
        throw new QuestionsApiError(
          "rate-limit",
          "Open Trivia DB is rate-limiting requests right now.",
        );
      }
      throw new QuestionsApiError(
        "unreachable",
        `Open Trivia DB responded with HTTP ${response.status}.`,
      );
    }

    return { payload, status: response.status };
  });
}

function payloadRecord(payload: unknown): Record<string, unknown> | null {
  return typeof payload === "object" && payload !== null
    ? (payload as Record<string, unknown>)
    : null;
}

function clampAmount(amount: number): number {
  if (!Number.isFinite(amount)) return 10;
  return Math.min(MAX_AMOUNT, Math.max(MIN_AMOUNT, Math.floor(amount)));
}

/** Build the OpenTDB request URL for the given settings. */
export function buildOpenTdbUrl(settings: QuizSettings, token = ""): string {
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
  if (token !== "") {
    params.set("token", token);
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

function responseCodeMessage(code: unknown): string {
  switch (code) {
    case 1:
      return "No questions match those settings. Try fewer questions or a different category/difficulty.";
    case 4:
      return "No unused questions remain for those settings right now. Try different options.";
    case 5:
      return "Open Trivia DB is rate-limiting requests right now. Please wait a moment and try again.";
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

    const mapped: Question = { question, options, correct };
    const category = cleanText(record.category);
    const difficulty = cleanText(record.difficulty);
    if (category !== "") mapped.category = category;
    if (difficulty !== "") mapped.difficulty = difficulty;
    questions.push(mapped);
  }
  return questions;
}

// --- session token (avoids repeats) -----------------------------------------

async function requestNewToken(
  fetcher: typeof fetch,
  opts: Required<ApiRequestOptions>,
): Promise<string> {
  const { payload } = await fetchJson(`${TOKEN_API_URL}?command=request`, fetcher, opts, {
    limiter: "wait-only",
  });
  const token = cleanText(payloadRecord(payload)?.token);
  if (token !== "") storeToken(token);
  return token;
}

/**
 * Return the stored OpenTDB session token, requesting one if needed. The
 * token helps OpenTDB avoid serving the same question twice in a session.
 * Returns "" when the API does not provide one (questions are still fetched).
 */
let tokenInFlight: Promise<string> | null = null;

export async function ensureOpenTdbToken(
  fetcher: typeof fetch = fetch,
  options?: ApiRequestOptions,
): Promise<string> {
  const existing = storedToken();
  if (existing !== "") return existing;
  if (tokenInFlight !== null) return tokenInFlight;

  const opts = resolveOptions(options);
  tokenInFlight = (async () => {
    try {
      return await requestNewToken(fetcher, opts);
    } catch {
      return "";
    } finally {
      tokenInFlight = null;
    }
  })();
  return tokenInFlight;
}

async function resetOpenTdbToken(
  token: string,
  fetcher: typeof fetch,
  opts: Required<ApiRequestOptions>,
): Promise<void> {
  if (token === "") return;
  await fetchJson(
    `${TOKEN_API_URL}?command=reset&token=${encodeURIComponent(token)}`,
    fetcher,
    opts,
    { limiter: "wait-only" },
  );
}

// --- questions ---------------------------------------------------------------

async function attemptFetchQuestions(
  settings: QuizSettings,
  token: string,
  fetcher: typeof fetch,
  opts: Required<ApiRequestOptions>,
): Promise<Question[]> {
  const { payload } = await fetchJson(buildOpenTdbUrl(settings, token), fetcher, opts);
  const record = payloadRecord(payload);
  const code = record?.response_code;

  if (code !== 0) {
    if (code === 5) {
      throw new QuestionsApiError("rate-limit", responseCodeMessage(code));
    }
    if (code === 1) {
      throw new QuestionsApiError("no-match", responseCodeMessage(code));
    }
    if (code === 3 || code === 4) {
      throw new QuestionsApiError(
        "token",
        code === 4 ? responseCodeMessage(code) : "Open Trivia DB session has expired.",
      );
    }
    throw new QuestionsApiError("bad-response", responseCodeMessage(code));
  }

  const questions = mapOpenTdbResults(record?.results);
  if (questions.length === 0) {
    throw new QuestionsApiError("bad-response", "Open Trivia DB returned no usable questions.");
  }
  return questions;
}

/** Fetch mapped questions from Open Trivia DB. Throws QuestionsApiError. */
export async function fetchQuestionsFromApi(
  settings: QuizSettings,
  fetcher: typeof fetch = fetch,
  options?: ApiRequestOptions,
): Promise<Question[]> {
  const opts = resolveOptions(options);
  let token = await ensureOpenTdbToken(fetcher, opts);

  try {
    return await attemptFetchQuestions(settings, token, fetcher, opts);
  } catch (error) {
    if (!(error instanceof QuestionsApiError)) throw error;

    if (error.kind === "rate-limit") {
      // One spaced retry: the limiter is per-IP (1 request / 5 seconds), so a
      // short wait is usually enough.
      await opts.sleep(RATE_LIMIT_MS);
      return attemptFetchQuestions(settings, token, fetcher, opts);
    }

    if (error.kind === "token") {
      if (error.message.startsWith("No unused questions remain") && token !== "") {
        // Code 4: the token has seen every matching question — reset it and
        // retry once with the same (now cleared) token.
        await resetOpenTdbToken(token, fetcher, opts).catch(() => undefined);
      } else {
        // Code 3 / unknown token: discard it and request a fresh one.
        storeToken("");
        token = await ensureOpenTdbToken(fetcher, opts);
      }
      return attemptFetchQuestions(settings, token, fetcher, opts);
    }

    throw error;
  }
}

/**
 * General built-in questions used only when Open Trivia DB cannot be reached
 * (offline, timeout, unreadable/5xx responses). They are intentionally not
 * filtered by category/difficulty — the UI labels them as a general set.
 */
export function getFallbackQuestions(amount: number): Question[] {
  const count = Math.min(fallbackQuestions.length, Math.max(1, clampAmount(amount)));
  return shuffle(fallbackQuestions).slice(0, count);
}

export type QuestionSource = "api" | "fallback";

export interface LoadQuestionsResult {
  questions: Question[];
  source: QuestionSource;
  /** Human-readable explanation for fallback / no-match outcomes. */
  message?: string;
}

/**
 * Load questions for a quiz.
 * - API success: mapped questions.
 * - Unreachable/unreadable API: general built-in fallback questions.
 * - No match / still rate-limited after retry: empty list + message, so the
 *   caller can keep the player on the setup screen instead of silently
 *   substituting unrelated questions.
 */
export async function loadQuestions(
  settings: QuizSettings,
  fetcher: typeof fetch = fetch,
  options?: ApiRequestOptions,
): Promise<LoadQuestionsResult> {
  try {
    const questions = await fetchQuestionsFromApi(settings, fetcher, options);
    return { questions, source: "api" };
  } catch (error) {
    if (
      error instanceof QuestionsApiError &&
      (error.kind === "no-match" || error.kind === "rate-limit")
    ) {
      return { questions: [], source: "api", message: error.message };
    }
    return {
      questions: getFallbackQuestions(settings.amount),
      source: "fallback",
      message: error instanceof Error ? error.message : "Live questions could not be loaded.",
    };
  }
}

// --- question counts (amount capping) ----------------------------------------

function countValue(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : null;
}

/**
 * Best-known number of available questions for these settings, used to cap
 * the amount selector. Category counts include true/false questions, so this
 * is an informed cap rather than a guarantee; the API request itself remains
 * the source of truth.
 */
export async function fetchAvailableQuestionCount(
  settings: QuizSettings,
  fetcher: typeof fetch = fetch,
  options?: ApiRequestOptions,
): Promise<number> {
  const opts = resolveOptions(options);

  if (settings.category > 0) {
    const { payload } = await fetchJson(
      `${COUNT_API_URL}?category=${settings.category}`,
      fetcher,
      opts,
    );
    const counts = payloadRecord(payloadRecord(payload)?.category_question_count);
    const byDifficulty =
      settings.difficulty === "easy"
        ? counts?.total_easy_question_count
        : settings.difficulty === "medium"
          ? counts?.total_medium_question_count
          : settings.difficulty === "hard"
            ? counts?.total_hard_question_count
            : counts?.total_question_count;
    const count = countValue(byDifficulty);
    if (count === null) {
      throw new QuestionsApiError(
        "bad-response",
        "Open Trivia DB returned an unreadable question count.",
      );
    }
    return count;
  }

  const { payload } = await fetchJson(GLOBAL_COUNT_API_URL, fetcher, opts);
  const overall = payloadRecord(payloadRecord(payload)?.overall);
  const count = countValue(overall?.total_num_of_verified_questions);
  if (count === null) {
    throw new QuestionsApiError(
      "bad-response",
      "Open Trivia DB returned an unreadable question count.",
    );
  }
  return count;
}

// --- categories ---------------------------------------------------------------

function parseCategories(payload: unknown): CategoryOption[] {
  const record = payloadRecord(payload);
  const list = record?.trivia_categories;
  if (!Array.isArray(list)) return [];

  const categories: CategoryOption[] = [];
  for (const entry of list) {
    if (typeof entry !== "object" || entry === null) continue;
    const item = entry as Record<string, unknown>;
    const id = countValue(item.id);
    const name = cleanText(item.name);
    if (id === null || id <= 0 || name === "") continue;
    categories.push({ id, name });
  }
  return categories;
}

/** Fetch the live category list from OpenTDB (without the "Any" entry). */
export async function fetchCategories(
  fetcher: typeof fetch = fetch,
  options?: ApiRequestOptions,
): Promise<CategoryOption[]> {
  const opts = resolveOptions(options);
  // Category loading is not put through the aggressive limiter timestamp:
  // retry/cooldown logic on the question request handles any 429 that a
  // just-loaded category call might cause.
  const { payload } = await fetchJson(CATEGORY_API_URL, fetcher, opts, {
    limiter: "none",
  });
  return parseCategories(payload);
}

interface CachedCategories {
  savedAt: number;
  categories: CategoryOption[];
}

function readCachedCategories(now: number): CategoryOption[] | null {
  const raw = readStorage("local", CATEGORIES_STORAGE_KEY);
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw) as CachedCategories;
    if (
      typeof parsed.savedAt !== "number" ||
      !Array.isArray(parsed.categories) ||
      now - parsed.savedAt > CATEGORIES_CACHE_MS
    ) {
      return null;
    }
    return parsed.categories;
  } catch {
    return null;
  }
}

/**
 * Live categories with a 7-day local cache; falls back to the embedded list
 * whenever the API cannot provide them.
 */
export async function loadCategories(
  fetcher: typeof fetch = fetch,
  options?: ApiRequestOptions,
): Promise<CategoryOption[]> {
  const opts = resolveOptions(options);
  const cached = readCachedCategories(opts.now());
  if (cached !== null && cached.length > 0) {
    return [{ id: 0, name: "Any category" }, ...cached];
  }

  try {
    const live = await fetchCategories(fetcher, options);
    if (live.length === 0) return QUIZ_CATEGORIES;
    writeStorage(
      "local",
      CATEGORIES_STORAGE_KEY,
      JSON.stringify({ savedAt: opts.now(), categories: live } satisfies CachedCategories),
    );
    return [{ id: 0, name: "Any category" }, ...live];
  } catch {
    return QUIZ_CATEGORIES;
  }
}
