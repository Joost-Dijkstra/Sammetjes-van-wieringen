const { test, expect, devices } = require("@playwright/test");

test.beforeEach(async ({ request }) => {
  expect((await request.post("/api/reset-sammeltjes")).ok()).toBe(true);
});

for (const [device, guide] of [["Pixel 7", "android"], ["iPhone 13", "apple"]]) {
  test(`Een nieuwe tester op ${device} krijgt installatiehulp voor het eigen toestel`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ ...devices[device], baseURL, serviceWorkers: "block" });
    try {
      const page = await context.newPage();
      await page.addInitScript(() => {
        navigator.geolocation.watchPosition = (_, error) => error({ code: 1 });
      });
      await page.goto("/welkom.html");
      await expect(page.locator(`#${guide} ol`)).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.getByRole("link", { name: "Open het spel" }).click();
      await expect(page.locator("#nearby-message")).toContainText("locatie is geblokkeerd");
      await expect(page.locator(".player-marker")).toHaveCount(0);
      await page.getByRole("button", { name: "Centreer de kaart op mijn locatie" }).click();
      await expect(page.getByTestId("toast")).toContainText("nog niet beschikbaar");
    } finally {
      await context.close();
    }
  });
}

test("Installeren vraagt de browser eenmalig en laat de keuze om te spelen beschikbaar", async ({ page }) => {
  await page.goto("/welkom.html");
  await page.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    event.prompt = async () => { window.promptCount = (window.promptCount || 0) + 1; };
    event.userChoice = Promise.resolve({ outcome: "dismissed" });
    window.dispatchEvent(event);
  });
  await page.getByRole("button", { name: "Installeer Sammeltjes" }).click();
  expect(await page.evaluate(() => window.promptCount)).toBe(1);
  await expect(page.locator("#install-status")).toContainText("later");
  await expect(page.getByRole("link", { name: "Open het spel" })).toBeVisible();
  await expect(page.locator("#install")).toBeHidden();
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await expect(page.locator("#install-status")).toContainText("Geïnstalleerd");
});
