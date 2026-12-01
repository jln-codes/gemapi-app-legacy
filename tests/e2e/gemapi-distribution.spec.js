const {test, expect} = require("@playwright/test");

test("démo distribuée, Carte, fond, JPEG protégé et Base", async ({page}) => {
  test.skip(!process.env.GEMAPI_TEST_DISTRIBUTION, "Démonstration jetable du parcours de distribution requise.");
  await page.goto("/");
  await expect(page.getByLabel("Identifiant PostgreSQL")).toHaveValue("gemapi_demo_montagny_web");
  await page.getByRole("button", {name: "Se connecter"}).click();
  await expect(page.locator("#map")).toHaveAttribute("aria-busy", "false", {timeout: 60000});
  await expect.poll(() => page.locator("img.leaflet-tile-loaded").evaluateAll(
    tiles => tiles.filter(tile => tile.naturalWidth > 0 && tile.src.includes("/basemap/")).length
  ), {timeout: 90000}).toBeGreaterThan(0);
  const form = page.locator("#map-search");
  await page.locator("#toggle-map-search").click();
  await form.locator("[name=family]").selectOption("photos");
  await form.getByRole("button", {name: "Rechercher", exact: true}).click();
  await form.locator("#map-results button").first().click();
  await page.getByRole("button", {name: "Voir la photographie", exact: true}).first().click();
  const photo = page.locator("#lightbox-image");
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  await page.locator("#close-lightbox").click();
  await page.goto("/base");
  await expect(page.locator("#family-statistics section")).toHaveCount(8);
  await page.getByRole("button", {name: "Déconnexion", exact: true}).click();
});
