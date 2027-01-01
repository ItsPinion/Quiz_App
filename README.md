# Quiz App 🎯

![Version](https://img.shields.io/badge/version-1.0.0-purple.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)
![CI](https://github.com/ItsPinion/Quiz_App/actions/workflows/ci.yml/badge.svg)

A simple, interactive web-based quiz application built with TypeScript and Vite.

## Features

- **Interactive Quiz Interface:** Engage with a dynamic quiz interface that updates in real time as you answer questions.
- **Live Questions API:** Questions and options are fetched from the [Open Trivia DB API](https://opentdb.com/) — no API key required. A session token reduces repeats, request amounts are capped using OpenTDB availability counts, API calls are serialized/spaced for OpenTDB's rate limit, and requests time out instead of hanging.
- **Quiz Setup:** Before starting, choose how many questions (5–50), a category, and a difficulty.
- **Multiple Choice Questions:** Each question comes with several options, challenging your knowledge and decision-making skills.
- **Answer Review:** After finishing, review every question with your answer and the correct answer for missed items.
- **Offline Fallback:** Only when the API cannot be reached (offline/timeout/unreadable response) does the app substitute the general built-in questions in `data.ts`, with an on-screen notice. No-match/rate-limit outcomes keep you on the setup screen with an explanation.
- **Progress Tracking:** Keep track of your answers and see your final score at the end of the quiz.
- **Responsive Design:** A fluid layout that works across desktop and mobile devices.
- **Accessible:** Real buttons, keyboard support, focus management (the question receives focus and progress is announced), and a live region for question/score updates.
- **Replayable:** A "Play again" option returns to the setup screen without reloading the page.

## Getting Started

These instructions will get you a copy of the project up and running on your local machine for development and testing purposes.

### Prerequisites

- Node.js 22.22.2 or newer (Node 24.15+ also works; see `engines` in `package.json`)
- npm

### Installation

1. Clone the repository:
   ```
   git clone https://github.com/ItsPinion/Quiz_App.git
   ```
2. Navigate to the project directory:
   ```
   cd Quiz_App
   ```
3. Install the dependencies:
   ```
   npm install
   ```

### Running

- Start the development server (hot reload, localhost only):
  ```
  npm run dev
  ```
- Open the URL printed in the terminal — Vite defaults to `http://localhost:5173`.
- To expose the dev server on your network (for example, to test on a phone), use `npm run dev:host` instead. Only do this on networks you trust.
- Create a production build in `dist/`:
  ```
  npm run build
  ```
- Preview the production build:
  ```
  npm run preview
  ```

### Usage

- Choose the number of questions, a category, and a difficulty. If OpenTDB reports fewer questions available for a combination, amounts above the available count are disabled and the amount is adjusted.
- Click **Start** to fetch those questions from the Open Trivia DB API and begin the quiz.
- Answer each question; the correct option is highlighted after you choose.
- Click **Next** to move to the next question.
- When the questions run out, your score and an answer review are shown.
- Click **Play again** to return to the setup screen and choose new settings.

### Question source

Questions are loaded by `api.ts` from the free, no-key
[Open Trivia DB API](https://opentdb.com/api.php). The app requests up to 50
multiple-choice questions at a time and maps the API response
(`question`, `correct_answer`, `incorrect_answers`, plus category/difficulty
when present) into the app's internal `{ question, options, correct }` shape,
then shuffles the options when rendering.

Live behavior worth knowing:

- A session token is stored in `sessionStorage` so OpenTDB avoids repeats
  within a session; an exhausted token is reset and an invalid token is
  replaced automatically.
- Open Trivia DB allows one request per IP every 5 seconds. Calls are
  serialized and spaced out, and a rate-limit response is retried once after
  a wait. If it is still rate-limited, you stay on the setup screen with an
  explanation.
- Requests time out after 10 seconds instead of hanging on “Loading…”.
- Availability counts (`api_count.php` / `api_count_global.php`) cap the
  amount selector. Category counts include true/false questions, so the cap
  is advisory — the question request remains authoritative.
- Categories are loaded live from `api_category.php` and cached for 7 days
  in `localStorage`; the embedded list in `api.ts` is only a fallback.
- If the API cannot be **reached** (offline, timeout, unreadable/5xx
  response), `loadQuestions()` falls back to the requested number of general
  built-in questions from `data.ts` and shows a notice. No-match and
  still-rate-limited outcomes do **not** substitute questions; they keep you
  on the setup screen so the filters actually mean what they say.
- Grading is client-side because OpenTDB sends correct answers to the
  browser. That is fine for a casual quiz, but scores from this static build
  are not tamper-proof — competitive use would need a backend that grades
  server-side.

API question data is provided by Open Trivia DB under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Development

To contribute to the development of the Quiz App, follow these steps:

1. Fork the repository.
2. Create a branch for your feature or bug fix.
3. Make your changes and commit them.
4. Push your branch to your forked repository.
5. Submit a pull request detailing your changes.

### Tests

The test suite uses [Vitest](https://vitest.dev/). Run it once with:

```
npm test
```

Or in watch mode while developing:

```
npm run test:watch
```

`npm run build` also runs `tsc`, so type errors fail the build.

The suite covers the pure quiz logic (`quiz.ts`), the Open Trivia DB URL
building/response mapping/token/count/timeout/error/fallback behavior
(`api.ts`, with `fetch` mocked — unit tests never call the live API), and DOM
playthroughs against the real `index.html` markup for both the API and
fallback paths (`script.test.ts`).

Lint and formatting (ESLint + Prettier):

```
npm run lint
npm run format:check
# apply formatting:
npm run format
```

Browser smoke tests (Playwright + Chromium) verify the rendered app —
including that CSS actually applies — against a mocked OpenTDB API:

```
npx playwright install chromium   # one-time browser download
npm run test:e2e
```

CI (`.github/workflows/ci.yml`) runs lint, format check, build, unit tests,
a high-severity `npm audit` gate, and the Playwright suite. Dependabot is
configured in `.github/dependabot.yml` for weekly npm and GitHub Actions
updates.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE.md) file for details.

Questions fetched from the Open Trivia DB API are not covered by the MIT
license; they are provided under the
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) license by
Open Trivia DB contributors.

## Acknowledgments

- Vite for providing a fast and efficient development environment.
- TypeScript for providing static typing and improved code quality.
- HTML and CSS for creating a responsive and visually appealing user interface.
- [Open Trivia DB](https://opentdb.com/) for the live trivia questions API.
- [Vitest](https://vitest.dev/) and [Playwright](https://playwright.dev/) for unit/integration and browser tests.

## Contact

For any questions or feedback, please contact the project maintainer (me) on our Discord server [Pinion's Nest](https://discord.gg/XnzQUw3FPR).

---

Enjoy taking quizzes and happy coding!
