import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const URL = "./projects/minillm-metal/";

/** Opens the page and waits for the network to settle: the figures hydrate from a lazy chunk. */
async function open(page: Page) {
  await page.goto(URL);
  await page.waitForLoadState("networkidle");
}
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

for (const colorScheme of ["dark", "light"] as const) {
  test.describe(`minillm-metal page, ${colorScheme} theme`, () => {
    test.use({ colorScheme });

    test("renders every section and has no axe violations", async ({ page }) => {
      await open(page);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("minillm-metal");
      for (const title of ["Overview", "The roofline", "Results", "How it works", "Limits"]) {
        await expect(page.getByRole("heading", { level: 2, name: title })).toBeVisible();
      }
      const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
      expect(results.violations).toEqual([]);
    });
  });
}

test("the roofline brings a regime forward and steps through it by keyboard", async ({ page }) => {
  await open(page);
  const roofline = page.locator("#roofline");
  const all = roofline.getByRole("button", { name: /^All \d+$/ });
  const prefill = roofline.getByRole("button", { name: /^Prefill \d+$/ });
  await expect(all).toHaveAttribute("aria-pressed", "true");
  await expect(roofline.locator(".chart-svg .rl-point")).toHaveCount(153);

  // Prefill: its 33 kernels in front, the note says what they are.
  await prefill.click();
  await expect(prefill).toHaveAttribute("aria-pressed", "true");
  await expect(all).toHaveAttribute("aria-pressed", "false");
  await expect(roofline.locator(".rl-note")).toContainText("Prompts of 16 to 512 tokens");
  await expect(roofline.locator(".rl-dimmed .rl-point")).toHaveCount(153 - 33);

  // The keyboard steps through the prefill kernels only, from the lowest intensity up.
  const plot = roofline.locator(".chart-plot");
  await plot.focus();
  await page.keyboard.press("End");
  await expect(roofline.locator(".chart-tooltip-title")).toHaveText(
    "prefill swiglu, m = 512, Q8_0",
  );
  await expect(roofline.locator(".chart-tooltip")).toContainText("57%");
  await page.keyboard.press("Home");
  await expect(roofline.locator(".chart-tooltip-title")).toHaveText(
    "prefill rope_store_kv, m = 512",
  );

  // A run spread above 1.15× shows the range of the runs' shares.
  await roofline.getByRole("button", { name: /^Decode \d+$/ }).click();
  await plot.focus();
  await page.keyboard.press("End");
  await expect(roofline.locator(".chart-tooltip-title")).toHaveText("decode swiglu, m = 1, Q8_0");
  await expect(roofline.locator(".chart-tooltip")).toContainText("runs 65–83%");
});

test("links minillm and minillm-metal both ways", async ({ page }) => {
  await open(page);
  await page.locator("#overview").getByRole("link", { name: "minillm", exact: true }).click();
  await expect(page).toHaveURL(/\/projects\/minillm\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("minillm");
  await page.locator("#overview").getByRole("link", { name: "minillm-metal" }).click();
  await expect(page).toHaveURL(/\/projects\/minillm-metal\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("minillm-metal");
});

test("has no horizontal scroll on a 390 px screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
