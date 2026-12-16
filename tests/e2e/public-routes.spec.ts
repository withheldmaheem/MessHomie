import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const routes = [
  { path: "/", heading: "One home." },
  { path: "/bn", heading: "একটি মেস।" },
  { path: "/features", heading: "Shared living," },
  { path: "/help", heading: "Clear answers" },
  { path: "/auth/sign-in", heading: "Sign in to your mess" },
  { path: "/auth/sign-up", heading: "Create your account" },
];

for (const route of routes) {
  test(`${route.path} renders at mobile and desktop widths without horizontal overflow`, async ({ page }) => {
    for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
      await page.setViewportSize(viewport);
      await page.goto(route.path);
      await expect(page.getByRole("heading", { name: new RegExp(route.heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }).first()).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(overflow, `horizontal overflow at ${viewport.width}px on ${route.path}`).toBe(false);
    }
  });

  test(`${route.path} has no WCAG 2.1 A/AA automated accessibility violations`, async ({ page }) => {
    await page.goto(route.path);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(results.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => node.target),
    }))).toEqual([]);
  });
}

test("Bengali landing route is server-rendered with the correct document language", async ({ page }) => {
  await page.goto("/bn");
  await expect(page.getByRole("heading", { name: /একটি মেস/ })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "bn");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://messhomie.vercel.app/bn");
  await expect(page.locator('link[rel="alternate"][hreflang="en-US"]')).toHaveAttribute("href", "https://messhomie.vercel.app");
});

test("Bengali locale translates authentication forms and keeps document language", async ({ page, context }) => {
  await context.addCookies([{ name: "messhub-locale", value: "bn", domain: "127.0.0.1", path: "/" }]);
  await page.goto("/auth/sign-in");
  await expect(page.getByRole("heading", { name: "আপনার মেসে সাইন ইন করুন" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "bn");
  await expect(page.getByLabel("ইউজারনেম অথবা ইমেইল")).toBeVisible();
});
