import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const PAGE = "projects/vla-atlas/";
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

/** Opens the page and waits for the lazy page chunk to load and hydrate. */
async function open(page: Page) {
  await page.goto(PAGE);
  await page.waitForLoadState("networkidle");
}

for (const colorScheme of ["dark", "light"] as const) {
  test(`renders in the ${colorScheme} theme with no accessibility violations`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await open(page);
    await expect(page.getByRole("heading", { level: 1, name: "vla-atlas" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Overview" })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(violations).toEqual([]);
  });
}

test("says in words that the camera effect is not confirmed", async ({ page }) => {
  await open(page);
  await expect(page.locator(".project-stats")).toContainText("not confirmed");
  // The camera2 results block, with its p-value; the run's plan entry says it without one.
  await expect(
    page.getByText("The pre-registered test did not confirm a camera effect (p = 0.117)."),
  ).toBeVisible();
});

test("links the public repository, marks the confirmation done and the fine-tune scheduled", async ({
  page,
}) => {
  await open(page);
  await expect(page.getByRole("link", { name: "Source on GitHub ↗" })).toHaveCount(1);
  await expect(page.locator('a[href*="MatiiiBL/vla-atlas"]').first()).toBeVisible();
  await expect(page.getByText("Done", { exact: true })).toBeVisible();
  await expect(page.getByText("Scheduled", { exact: true })).toBeVisible();
});

test("nothing scrolls sideways on a 412 px phone", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await open(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
