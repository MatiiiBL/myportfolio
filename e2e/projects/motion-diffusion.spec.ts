import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const PAGE = "projects/motion-diffusion/";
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
    await expect(page.getByRole("heading", { level: 1, name: "motion-diffusion" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Overview" })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(violations).toEqual([]);
  });
}

test("results are marked pending until the training run, and the repository is linked", async ({
  page,
}) => {
  await open(page);
  await expect(page.locator(".project-stats")).toContainText("pending");
  await expect(page.getByRole("link", { name: "Source on GitHub ↗" })).toHaveAttribute(
    "href",
    "https://github.com/MatiiiBL/motion-diffusion",
  );
});

test("nothing scrolls sideways on a 412 px phone", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await open(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
