const { test, expect } = require("@playwright/test");
const path = require("node:path");
const {closeTestSession} = require("./fixtures/close-test-session");
const password = process.env.GEMAPI_TEST_PASSWORD;
test.skip(!password, "Recette en ligne sur la démonstration PostgreSQL jetable.");
test.use({ trace:"off" });
test.afterEach(closeTestSession);
test.beforeEach(async ({ context,baseURL }) => {
  const origin = new URL(baseURL).origin;
  await context.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
});
async function login(page, account) {
  await page.goto("/");
  await page.getByLabel("Identifiant PostgreSQL").fill(account);
  await page.getByLabel("Mot de passe").fill(password);
  await page.getByRole("button",{name:"Se connecter"}).click();
  await expect(page.locator("#toggle-map-search")).toBeEnabled({timeout:30000});
}
async function capture(page,name) {
  if (process.env.GEMAPI_MAP_CAPTURES)
    await page.screenshot({path:path.join(process.env.GEMAPI_MAP_CAPTURES,name+".png"),animations:"disabled"});
}
test("visibilités, légende, arbre patrimonial et sélection des descendants",async ({page}) => {
  const errors = [], reads = [];
  page.on("pageerror",err => errors.push(err.message));
  page.on("request",req => { if (req.url().includes("bbox=")) reads.push(new URL(req.url()).pathname); });
  await login(page,"lecteur");
  await page.locator("#toggle-map-legend").click();
  const layers = page.locator("[data-map-layer]");
  await expect(layers).toHaveCount(16);
  expect(await layers.evaluateAll(nodes => nodes.filter(n=>n.checked).map(n=>n.dataset.mapLayer).sort()))
    .toEqual(["ah_ouvrage","ah_stockage","cours_eau","sites_terrestres","troncons"]);
  const elements = page.locator("#legend-business-layers > details")
    .filter({has:page.getByText("Éléments patrimoniaux",{exact:true})});
  expect(await elements.locator("[data-map-layer]").evaluateAll(nodes => nodes.map(n=>n.dataset.mapLayer).sort()))
    .toEqual(["cheminements","mobilier","vegetation"]);
  await expect(page.locator(".leaflet-overlay-pane path").first()).toBeAttached();
  expect(reads).not.toContain("/api/prestations");
  await expect(page.locator("#map")).toHaveAttribute("aria-busy","false",{timeout:45000});
  await expect(page.locator('path[fill="#b2df8a"]').first()).toBeAttached();
  await capture(page,"carte-initiale");
  await page.locator('[data-map-layer="prestations"]').check();
  await page.locator(".legend-disorders-toggle").click();
  await expect(page.getByText("Sans observation",{exact:true})).toBeVisible();
  await expect(page.locator('path[stroke="#ff0000"]').first()).toBeAttached();
  await page.locator("#legend-disorder-urgencies").scrollIntoViewIfNeeded();
  await capture(page,"legende-prestations");
  await page.locator("#toggle-map-legend").click();
  const heritageLoaded = page.waitForResponse(r => new URL(r.url()).pathname === "/api/systemes-endiguement");
  await page.locator("#toggle-heritage").click();
  expect((await heritageLoaded).status()).toBe(200);
  await expect(page.locator("#heritage-tree .heritage-branch")).toHaveCount(4);
  const system = page.locator(".tree-name[data-object-resource=systemes]").first();
  const systemId = await system.getAttribute("data-object-id");
  const systemRead = page.waitForResponse(r => new URL(r.url()).pathname === "/api/systemes-endiguement/"+systemId);
  await system.click();
  expect((await systemRead).status()).toBe(200);
  await expect(page.locator("#map-read-detail")).toContainText("Localiser les descendants");
  await expect(page.locator(".map-read-relation").first()).toBeVisible();
  await page.getByRole("button",{name:"Localiser les descendants"}).click();
  await expect(page.locator('path[stroke="#ffab00"]').first()).toBeAttached();
  await expect(system).toHaveAttribute("aria-current","true");
  await page.locator("#toggle-map-legend").click();
  await expect(page.locator("#heritage-panel")).toBeHidden();
  await page.locator("#toggle-heritage").click();
  await expect(system).toHaveAttribute("aria-current","true");
  await expect(page.locator("#map-read-detail")).toContainText("Localiser les descendants");
  await capture(page,"patrimoine-systeme");
  const base = await page.context().newPage();
  await base.goto("/base");
  await expect(base.locator("#data-entity-detail h1")).toContainText((await system.textContent()).trim());
  await expect(base.locator("#map-selection-return")).toHaveCount(0);
  await expect(base.locator("#data-entity-detail-map")).toBeEnabled();
  await page.reload();
  await page.locator("#toggle-map-legend").click();
  await expect(page.locator('[data-map-layer="prestations"]')).toBeChecked();
  expect(errors).toEqual([]);
  await page.getByRole("button", {name:"Déconnexion",exact:true}).click();
});
test("recherche, objets sans géométrie, galerie et changement de compte",async ({page,context}) => {
  await login(page,"prestataire");
  const form = page.locator("#map-search");
  const search = page.getByRole("button",{name:"Rechercher sur la carte"});
  await expect(form).toBeHidden();
  await expect(page.locator("#heritage-panel #map-search")).toHaveCount(0);
  async function find(key, query = "") {
    await search.click();
    await expect(form.locator("[name=q]")).toBeFocused();
    await form.locator("[name=q]").fill(query);
    await form.locator("[name=family]").selectOption(key);
    await form.getByRole("button",{name:"Rechercher",exact:true}).click();
    await form.locator("#map-results button").first().click();
    await expect(form).toBeHidden();
    await expect(page.locator("#map-read-detail")).toBeVisible();
  }
  await find("desordres", "Érosion en berge");
  await expect(page.locator("#map-read-detail")).toContainText("Sans géométrie");
  await page.getByRole("button",{name:"Localiser le rattachement"}).first().click();
  await page.locator("#map-read-detail [data-role=close]").click();
  await find("photos","Illustration");
  await page.getByRole("button",{name:"Voir la photographie"}).first().click();
  await expect(page.locator("#lightbox-image")).toBeVisible();
  await page.locator("#close-lightbox").click();
  await page.locator("#map-read-detail [data-role=close]").click();
  await find("sites_terrestres");
  await expect(page.locator("#map-read-detail")).toContainText("Géométrie propre");
  const tab = await context.newPage(); await login(tab,"gestion");
  await expect(page.locator("#map-read-detail")).toHaveCount(0);
  await expect(page.locator("#map-results")).toBeEmpty();
  await expect(form).toBeHidden();
  await tab.getByRole("button", {name:"Déconnexion",exact:true}).click();
  await page.locator("#toggle-heritage").click();
  await expect(page.locator("#heritage-panel")).toContainText("Connectez-vous pour consulter le patrimoine.");
  await expect(page.locator("#heritage-tree .tree-row")).toHaveCount(0);
});

test("filtre communal, repères, aménagements et archives depuis les outils hérités", async ({page}) => {
  await login(page,"gestion");
  await page.locator("#toggle-tools-menu").click();
  const communesLoaded = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === "/api/territoire-administratif" && url.searchParams.has("offset");
  });
  await page.locator('[data-tool-action="territoire-administratif"]').click();
  const communes = await communesLoaded;
  expect(communes.status()).toBe(200);
  expect((await communes.json()).length).toBe(64);
  const choices = page.locator("#territoire-choices input");
  await expect(choices.first()).toBeVisible();
  const code = await choices.first().inputValue();
  const lookup = page.waitForResponse(r => {
    const url = new URL(r.url());
    return url.pathname === "/api/territoire-administratif" && url.searchParams.get("q") === code;
  });
  await page.locator("#territoire-query").fill(code);
  expect((await lookup).status()).toBe(200);
  await expect(choices).toHaveCount(1);
  await choices.first().check();
  const filtered = page.waitForRequest(r => r.method() === "GET" && r.url().includes("bbox=") && r.url().includes("commune="+code));
  await page.locator("#submit-territoire").click();
  await filtered;
  const form = page.locator("#map-search");
  await page.getByRole("button",{name:"Rechercher sur la carte"}).click();
  await form.locator("#open-map-territory").click();
  await page.locator("#clear-territoire").click(); await page.locator("#submit-territoire").click();
  await form.locator("[name=family]").selectOption("digues_reperes");
  await form.getByRole("button",{name:"Rechercher",exact:true}).click();
  await page.locator("#map-results button").filter({hasText:"Repères de digues"}).first().click();
  await expect(page.locator("#map-read-detail")).toContainText("Géométrie de référence");
  await page.locator(".map-read-relation button").filter({hasText:/^Digues ·/}).first().click();
  await expect(page.locator("#map-read-detail")).toContainText("Localiser les descendants");
  await page.locator("#map-read-detail [data-role=close]").click();
  await page.locator("#toggle-heritage").click();
  await page.locator('[data-object-resource="amenagements_hydrauliques"]').first().click();
  await expect(page.locator("#map-read-detail")).toContainText("Aménagement hydraulique");
  await expect(page.locator(".map-read-relation").first()).toBeVisible();
  await page.locator("#map-read-detail [data-role=close]").click();
  await page.locator("#toggle-tools-menu").click();
  const catalogue = page.waitForResponse(r => r.url().includes("/amenagements-hydrauliques/") && r.url().endsWith("/desordres/catalogue"));
  await page.locator('[data-tool-action="disorder-catalogue"]').click();
  expect((await catalogue).status()).toBe(200);
  if (!await form.isVisible()) await page.locator("#toggle-map-search").click();
  await form.locator("[name=family]").selectOption("desordres");
  const archived = page.waitForResponse(r => r.url().includes("/api/consultation/recherche?") && r.url().includes("archives=true"));
  await form.locator("[name=archives]").check(); expect((await archived).status()).toBe(200);
  await page.getByRole("button", {name:"Déconnexion",exact:true}).click();
});

test("lecture en vue étroite et suppression des couches à la déconnexion", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await login(page,"lecteur");
  await page.locator("#toggle-map-legend").click();
  await expect(page.locator('[data-map-layer="troncons"]')).toBeChecked();
  await expect(page.locator("#map")).toHaveAttribute("aria-busy","false",{timeout:45000});
  await expect(page.locator('path[fill="#b2df8a"]').first()).toBeAttached();
  await capture(page,"carte-mobile");
  await page.locator("#toggle-map-legend").click();
  const search = page.getByRole("button",{name:"Rechercher sur la carte"});
  await search.click();
  await expect(page.locator("#map-search [name=q]")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("#map-search")).toBeHidden();
  await expect(search).toBeFocused();
  await page.getByRole("button", {name:"Déconnexion",exact:true}).click();
  await expect(page.getByRole("button",{name:"Connexion",exact:true})).toBeVisible();
  await page.goto("/carte");
  await expect(search).toBeDisabled();
  await page.locator("#toggle-heritage").click();
  await expect(page.locator("#heritage-panel")).toContainText("Connectez-vous pour consulter le patrimoine.");
  await expect(page.locator("#heritage-tree .tree-row")).toHaveCount(0);
  await expect(page.locator(".leaflet-overlay-pane path")).toHaveCount(0);
});
