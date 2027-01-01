import { expect, test } from "@playwright/test";

interface FixtureQuestion {
  question: string;
  correct: string;
  incorrect: string[];
}

const FIXTURES: FixtureQuestion[] = Array.from({ length: 5 }, (_, i) => ({
  question: `Browser question ${i + 1}?`,
  correct: `Correct ${i + 1}`,
  incorrect: [`Wrong ${i + 1}A`, `Wrong ${i + 1}B`, `Wrong ${i + 1}C`],
}));

test("setup is styled and a mocked API quiz can be completed", async ({ page }) => {
  await page.route(/opentdb\.com/, async (route) => {
    const url = route.request().url();
    let payload: unknown;

    if (url.includes("api_category.php")) {
      payload = {
        trivia_categories: [
          { id: 22, name: "Geography" },
          { id: 23, name: "History" },
        ],
      };
    } else if (url.includes("api_token.php")) {
      payload = url.includes("command=reset")
        ? { response_code: 0 }
        : { response_code: 0, token: "e2e-token" };
    } else if (url.includes("api_count")) {
      payload = {
        category_question_count: {
          total_question_count: 100,
          total_easy_question_count: 100,
          total_medium_question_count: 100,
          total_hard_question_count: 100,
        },
        overall: { total_num_of_verified_questions: 100 },
      };
    } else {
      payload = {
        response_code: 0,
        results: FIXTURES.map((fixture) => ({
          question: encodeURIComponent(fixture.question),
          correct_answer: encodeURIComponent(fixture.correct),
          incorrect_answers: fixture.incorrect.map(encodeURIComponent),
          category: "Geography",
          difficulty: "easy",
        })),
      };
    }

    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(payload),
    });
  });

  await page.goto("/");

  await expect(page.locator("#setup")).toBeVisible();
  // Regression guard for the "completely unstyled" bug: CSS must actually apply.
  const background = await page
    .locator("body")
    .evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(background).toBe("rgb(0, 0, 0)");
  await expect(page.locator("#category option")).toHaveCount(3);

  await page.selectOption("#amount", "5");
  await page.selectOption("#category", "22");
  await page.selectOption("#difficulty", "easy");
  await page.getByRole("button", { name: "Start" }).click();

  await expect(page.locator("#progress")).toHaveText("Question 1 of 5");
  await expect(page.locator(".option")).toHaveCount(4);

  for (let i = 0; i < FIXTURES.length; i++) {
    const questionText = await page.locator("#question").innerText();
    const fixture = FIXTURES.find((item) => item.question === questionText);
    expect(fixture, `unknown question: ${questionText}`).toBeDefined();
    const correctButton = page.getByRole("button", { name: fixture!.correct });
    await correctButton.click();
    await expect(correctButton).toHaveClass(/correct/);
    await page.getByRole("button", { name: "Next" }).click();
  }

  await expect(page.locator("#question")).toHaveText("Your score is: 5 / 5");
  await expect(page.locator(".review")).toContainText("Review your answers");
});
