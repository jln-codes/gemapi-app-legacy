const {test, expect} = require("@playwright/test");

test("démo distribuée, Carte, fond, JPEG protégé et Base", async ({page}) => {
  const photo = process.env.GEMAPI_DISTRIBUTION_PHOTO;
  test.skip(!photo, "Démonstration jetable du parcours de distribution requise.");
  await page.goto("/");
  await expect(page.getByLabel("Identifiant PostgreSQL")).toHaveValue("gemapi_demo_montagny_web");
  const login = page.waitForResponse(r => r.url().endsWith("/api/auth/login"));
  await page.getByRole("button", {name: "Se connecter"}).click();
  const identity = await (await login).json();
  await expect(page.locator("#map")).toHaveAttribute("aria-busy", "false", {timeout: 60000});
  await expect.poll(() => page.locator("img.leaflet-tile-loaded").evaluateAll(
    tiles => tiles.filter(tile => tile.naturalWidth > 0 && tile.src.includes("/basemap/")).length
  ), {timeout: 90000}).toBeGreaterThan(0);
  const size = await page.evaluate(async ({photo, context}) => {
    const response = await fetch("/api/photos/" + photo + "/content", {headers: {"X-Gemapi-Context": context}});
    if (!response.ok) throw Error("JPEG inaccessible");
    return (await createImageBitmap(await response.blob())).width;
  }, {photo, context: identity.context});
  expect(size).toBeGreaterThan(0);
  await page.goto("/base");
  await expect(page.locator("#family-statistics section")).toHaveCount(8);
  await page.getByRole("button", {name: "Déconnexion", exact: true}).click();
});
