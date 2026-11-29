const { test, expect } = require("@playwright/test");
const path = require("node:path");
const samples = process.env.GEMAPI_TEST_TERRITOIRES;
test.skip(!samples || !process.env.GEMAPI_TEST_PASSWORD, "Lot territorial et base jetable requis.");

test("Territoire affiche, remplace et localise les trois ensembles indépendants", async ({page, context, baseURL}) => {
  test.setTimeout(180000);
  await context.route("**/*", route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await page.goto("/");
  await page.getByLabel("Identifiant PostgreSQL").fill("gestion");
  await page.getByLabel("Mot de passe").fill(process.env.GEMAPI_TEST_PASSWORD);
  await page.getByRole("button",{name:"Se connecter"}).click();
  await expect(page.locator("#toggle-map-legend")).toBeEnabled({timeout:30000});
  const menu = page.getByRole("menuitem",{name:"Territoire…",exact:true});
  async function open() {
    await page.locator("#toggle-tools-menu").click();
    await menu.click();
  }
  for (const [key, file, before, after] of [
    ["communes","communes",100,64], ["administratif","territoire_administratif",0,1], ["bassin","bassin_versant",0,1],
  ]) {
    await open();
    await page.locator("#territoire-ensemble").selectOption(key);
    await expect(page.locator("#territoire-bilan")).toHaveText(before+" entité(s) installée(s).",{timeout:30000});
    await page.locator("#territoire-fichier").setInputFiles(path.join(samples,file+".gpkg"));
    if (before) page.once("dialog", dialog => dialog.accept());
    const [response] = await Promise.all([
      page.waitForResponse(r => r.request().method() === "POST" && new URL(r.url()).pathname === "/api/territoires/"+key),
      page.locator("#territoire-remplacer").click(),
    ]);
    expect(response.status(), "Import de "+key).toBe(200);
    await expect(page.locator("#territoire-bilan")).toContainText(after+" entité(s) installée(s), "+before+" auparavant.",{timeout:30000});
    const [geojson] = await Promise.all([
      page.waitForResponse(r => {
        const url = new URL(r.url());
        return url.pathname === "/api/territoires/"+key && url.searchParams.get("geometrie") === "true";
      }),
      page.locator("#territoire-localiser").click(),
    ]);
    expect(geojson.status(), "Lecture géographique de "+key).toBe(200);
    expect(await geojson.finished()).toBeNull();
    await expect(page.locator("#territoire-modal")).toBeHidden();
    await open();
    await page.locator("#territoire-ensemble").selectOption(key);
    await expect(page.locator("#territoire-masquer")).toBeVisible();
    await page.locator("#territoire-masquer").click();
    await page.locator("#close-territoire-modal").click();
  }
});
