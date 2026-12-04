// The way from the printer to the site on the phone: photos first, then the name; the tips "For the website"; the price from the site's
// formula; and a save that keeps what was changed elsewhere since the page was opened.
import { expect, test } from "@playwright/test";
import { FIXTURE, newPrint, PHONE, unique } from "./app";
import { signIn } from "./signin";

test.use(PHONE);

test("startWithPhotos: photos picked on the list make a draft that opens with them; naming it gives it its address", async ({ page }) => {
  await signIn(page, "/");
  const start = page.getByLabel("Mit Fotos beginnen");
  await expect(page.getByRole("link", { name: "Neuer Druck" })).toBeVisible();
  await start.setInputFiles([FIXTURE, FIXTURE]);
  await expect(page).toHaveURL(/\/prints\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Neuer Druck /);
  await expect(page.getByRole("list", { name: "Fotos" }).getByRole("listitem")).toHaveCount(2, { timeout: 30_000 });

  const title = unique("Drachenei");
  await page.getByLabel("Titel", { exact: true }).fill(title);
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Gespeichert" })).toBeVisible();
  // The draft's address followed its new name.
  await expect(page.getByLabel("Adresse auf der Website")).toHaveValue(/^drachenei-/);
});

test("forTheWebsite: tips say what the site would miss, and go once it's there", async ({ page }) => {
  await newPrint(page, { title: unique("Kabelhalter"), description: "Ein Halter für Kabel am Schreibtisch, geschraubt oder geklebt." });
  const tips = page.getByRole("region", { name: "Für die Website" });
  await expect(tips).toContainText("Kein Preis");
  await page.getByLabel("Preis (Euro)").fill("4");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Gespeichert" })).toBeVisible();
  await expect(tips).not.toContainText("Kein Preis");
});

test("priceFollowsFormula: the price follows the numbers, an own price stays and can return to the formula", async ({ page }) => {
  await newPrint(page, { title: unique("Vase") });
  const price = page.getByLabel("Preis (Euro)");
  const weight = page.getByLabel("Gewicht (Gramm)");
  await weight.fill("50");
  await page.getByLabel("Druckzeit (Minuten)").fill("120");
  // 50 g PLA 2.50 € + 2 h 4 € + 6 € fee = 12.50, rounded up for customers.
  await expect(page.getByText("Nach Preisformel (PLA): 12,50 €, aufgerundet 13 €")).toBeVisible();
  await expect(price).toHaveValue("13");
  // Clearing a number to retype it doesn't turn the price into an own price. 100 g: 5 + 4 + 6 = 15.
  await weight.fill("");
  await weight.fill("100");
  await expect(price).toHaveValue("15");
  await price.fill("12");
  await expect(page.getByText("Eigener Preis, Formel: 15 €")).toBeVisible();
  await weight.fill("50");
  await expect(price).toHaveValue("12");
  await page.getByRole("button", { name: "Zurück zur Formel" }).click();
  await expect(price).toHaveValue("13");
  await weight.fill("100");
  await expect(price).toHaveValue("15");
});

test("addOnCountsInThePrice: an add-on made once is included in a print's price, and an offered one is not", async ({ page }) => {
  const name = unique("Dämpferfuß");
  await signIn(page, "/add-ons");
  const made = page.getByRole("form", { name: "Neues Extra" });
  await made.getByLabel("Name").fill(name);
  await made.getByLabel("Preis pro Stück (Euro)").fill("0.25");
  await made.getByRole("button", { name: "Extra anlegen" }).click();
  await expect(page.getByRole("list", { name: "Extras" })).toContainText(name);
  await newPrint(page, { title: unique("Halter") });
  const price = page.locator("#field-price");
  await page.getByLabel("Gewicht (Gramm)").fill("50");
  await page.getByLabel("Druckzeit (Minuten)").fill("120");
  await expect(price).toHaveValue("13");
  await page.getByLabel(`Wie der Druck ${name} hat`).selectOption("included");
  await page.getByLabel(`Stück von ${name}`).fill("4");
  // 12.50 + 4 × 0.25 = 13.50, rounded up for customers.
  await expect(price).toHaveValue("14");
  await expect(page.getByText("Extras 1,00 €")).toBeVisible();
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Gespeichert" })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(`Stück von ${name}`)).toHaveValue("4");
  await page.getByLabel(`Wie der Druck ${name} hat`).selectOption("optional");
  await expect(price).toHaveValue("13");
});

test("tipAtItsField: a tip shows at its field, fills it in, can be undone, and goes once saved", async ({ page }) => {
  await newPrint(page, { title: unique("Kabelhalter"), description: "Ein Halter für Kabel am Schreibtisch, geschraubt oder geklebt." });
  await page.getByLabel("Gewicht (Gramm)").fill("50");
  await page.getByLabel("Druckzeit (Minuten)").fill("120");
  // The list stays at the top, each tip linking to its field, and the same tip is at the field.
  const list = page.getByRole("region", { name: "Für die Website" });
  await expect(list.getByRole("link", { name: /Kein Preis/ })).toHaveAttribute("href", "#field-price");
  await expect(page.locator("form").getByText("Kein Preis")).toBeVisible();
  // The numbers already filled the price; emptied again, the tip is what brings it back.
  await expect(page.getByLabel("Preis (Euro)")).toHaveValue("13");
  await page.getByLabel("Preis (Euro)").fill("");
  const take = page.getByRole("button", { name: "Formelpreis eintragen" });
  await take.click();
  await expect(page.getByLabel("Preis (Euro)")).toHaveValue("13");
  await page.getByRole("button", { name: "Rückgängig" }).click();
  await expect(page.getByLabel("Preis (Euro)")).toHaveValue("");
  await take.click();
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Gespeichert" })).toBeVisible();
  await expect(take).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Für die Website" })).not.toContainText("Kein Preis");
});

test("saveKeepsOtherChanges: a save sends only what was changed in it, so a change made elsewhere meanwhile stays", async ({ page, context }) => {
  const id = await newPrint(page, { title: unique("Schale"), description: "Erste Beschreibung." });
  // Elsewhere (another tab, as Claude would through MCP): the description changes.
  const other = await context.newPage();
  await other.goto(`/prints/${id}`);
  await expect(other.getByRole("button", { name: "Speichern" })).toBeEnabled();
  await other.getByLabel("Beschreibung").fill("Von woanders geändert.");
  await other.getByRole("button", { name: "Speichern" }).click();
  await expect(other.getByRole("status").filter({ hasText: "Gespeichert" })).toBeVisible();
  await other.close();
  // Here, still showing the first description: only the price is changed and saved.
  await page.getByLabel("Preis (Euro)").fill("9");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Gespeichert" })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Beschreibung")).toHaveValue("Von woanders geändert.");
  await expect(page.getByLabel("Preis (Euro)")).toHaveValue("9");
});

test("fromLink: a link that is no model page is refused with what is wrong, and nothing is made", async ({ page }) => {
  await signIn(page, "/");
  const field = page.getByLabel("Link zu einem Modell einfügen");
  await field.fill("https://www.example.com/model/12345");
  await page.getByRole("button", { name: "Übernehmen" }).click();
  await expect(page.getByText("Das ist keine Adresse eines Modells")).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});
