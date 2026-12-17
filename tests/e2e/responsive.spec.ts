import { expect, test } from "@playwright/test";

test("public pages fit the viewport without horizontal overflow", async ({ page }) => {
  for (const route of ["/", "/bn"]) {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toBeVisible();

    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
    }));

    expect(
      dimensions.content,
      `${route} overflows horizontally: ${dimensions.content}px content in ${dimensions.viewport}px viewport`,
    ).toBeLessThanOrEqual(dimensions.viewport + 1);
  }
});
