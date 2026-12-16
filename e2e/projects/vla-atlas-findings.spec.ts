import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const PAGE = "projects/vla-atlas/findings/";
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
    await expect(page.getByRole("heading", { level: 1, name: "vla-atlas findings" })).toBeVisible();
    for (const name of ["The question", "The setup", "Limits", "Links"]) {
      await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
    }
    const { violations } = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(violations).toEqual([]);
  });
}

test("draws the camera and lighting charts and the policy's views", async ({ page }) => {
  await open(page);
  await expect(page.locator(".chart-svg")).toHaveCount(2);
  await expect(page.locator("img.vla-strip")).toHaveCount(2);
  for (const img of await page.locator("img.vla-strip").all()) {
    await img.scrollIntoViewIfNeeded();
    await expect(img).toHaveJSProperty("complete", true);
    expect(await img.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBe(1024);
  }
});

test("marks the quantisation results as pending, with no number in any slot", async ({ page }) => {
  await open(page);
  const results = page.getByRole("region", { name: "Quantisation results: coming Dec 2026" });
  await expect(results).toBeVisible();
  const cells = results.locator("td");
  await expect(cells.first()).toBeVisible();
  for (const text of await cells.allTextContents()) {
    if (text === "primary" || text === "secondary") continue;
    expect(text).toBe("pending");
  }
});

test("is linked from the home page's research card and from the deep dive", async ({ page }) => {
  await page.goto("./#research");
  await page.waitForLoadState("networkidle");
  await page.getByRole("link", { name: "Findings of vla-atlas →" }).click();
  await expect(page).toHaveURL(/\/projects\/vla-atlas\/findings\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("vla-atlas findings");

  await page.goto("projects/vla-atlas/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("link", { name: "Findings →" }).click();
  await expect(page).toHaveURL(/\/projects\/vla-atlas\/findings\/$/);
  await page.getByRole("link", { name: "← vla-atlas" }).click();
  await expect(page).toHaveURL(/\/projects\/vla-atlas\/$/);
});

test("nothing scrolls sideways on a 412 px phone", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await open(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
