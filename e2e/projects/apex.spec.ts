import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const PAGE = "projects/apex/";

/**
 * Opens the page and waits until the network is idle: the prerendered markup is interactive only
 * once the page's lazy chunk has loaded and hydrated it.
 */
async function open(page: Page) {
  await page.goto(PAGE);
  await page.waitForLoadState("networkidle");
}

for (const colorScheme of ["dark", "light"] as const) {
  test(`renders in the ${colorScheme} theme with no accessibility violations`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await open(page);
    await expect(page.getByRole("heading", { level: 1, name: "Apex" })).toBeVisible();
    for (const title of [
      "Overview",
      "Lap 1 maps the track, then the car races it",
      "Results",
      "How it works",
    ]) {
      await expect(page.getByRole("heading", { level: 2, name: title })).toBeVisible();
    }
    // The viewer opens on the last frame: the whole map.
    await expect(page.locator(".replay__readout")).toContainText("186 / 186");
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations).toEqual([]);
  });
}

test("the replay clock never runs backwards when playback starts", async ({ page }) => {
  // A frame's timestamp is when the frame began, which in Chrome can be before the click that
  // started playback was handled. Every frame here is stamped 50 ms early, so it always is.
  await page.addInitScript(() => {
    const request = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => request((stamp) => callback(stamp - 50));
  });
  await open(page);
  const time = page.locator(".replay__readout dd").first();
  await time.evaluate((dd) => {
    const shown: string[] = [];
    Object.assign(window, { shown });
    new MutationObserver(() => shown.push(dd.textContent ?? "")).observe(dd, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });
  await page.getByRole("button", { name: "Replay" }).click();
  await expect.poll(async () => parseFloat((await time.textContent()) ?? "")).toBeGreaterThan(1);
  await page.getByRole("button", { name: "Pause" }).click();
  const shown = await page.evaluate(() => (window as unknown as { shown: string[] }).shown);
  const seconds = shown.map((text) => parseFloat(text));
  expect(shown[0]).toBe("0.0 s");
  for (const [i, s] of seconds.entries()) {
    expect(s, shown.join(", ")).toBeGreaterThanOrEqual(i === 0 ? 0 : (seconds[i - 1] ?? 0));
  }
});

test("the replay follows the keyboard", async ({ page }) => {
  await open(page);
  const slider = page.getByRole("slider");
  const status = page.locator(".replay__status");
  await slider.focus();
  await page.keyboard.press("Home");
  await expect(slider).toHaveValue("0");
  await expect(status).toHaveText("Staged, before the timing line");
  await expect(page.locator(".replay__readout")).toContainText("0 / 186");
  await page.keyboard.press("PageUp");
  await page.keyboard.press("PageUp");
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveValue("21");
  await expect(status).toHaveText("Exploring, lap 1 of 10");
  const announcement = page.locator(".replay [aria-live]");
  await expect(announcement).toHaveAttribute("aria-live", "polite");
  await expect(announcement).toContainText("21.0 s: exploring, lap 1 of 10");
  // Partway through lap 1, part of the map is built and the car follows a planned path.
  const mapped = Number(
    (await page.locator(".replay__readout dd").nth(2).textContent())?.split("/")[0],
  );
  expect(mapped).toBeGreaterThan(0);
  expect(mapped).toBeLessThan(186);
  await expect(page.locator(".map-planned")).toHaveCount(1);
});

test("the replay follows the mouse", async ({ page }) => {
  await open(page);
  const slider = page.getByRole("slider");
  await page.getByRole("button", { name: /^Lap 3/ }).click();
  await expect(page.getByRole("button", { name: /^Lap 3/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(".replay__status")).toHaveText("Racing, lap 3 of 10");
  const t0 = Number(await slider.inputValue());
  // While it plays, the summary stays quiet instead of announcing every frame.
  const announcement = page.locator(".replay [aria-live]");
  await expect(announcement).toHaveAttribute("aria-live", "off");
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(t0 + 1);
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(announcement).toHaveAttribute("aria-live", "polite");
  await expect(page.locator(".map-speed").first()).toBeVisible();
});

test("reduced motion shows a chosen lap complete instead of playing it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await page.getByRole("button", { name: /^Lap 5/ }).click();
  await expect(page.locator(".replay__status")).toHaveText("Racing, lap 5 of 10");
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
});

test("nothing scrolls sideways on a 390 px screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await expect(page.locator(".track-map")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
