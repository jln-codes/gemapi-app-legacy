const {test,expect} = require("@playwright/test");
const path = require("node:path");
const password=process.env.GEMAPI_TEST_PASSWORD;
test.skip(!password,"Recette avec le cluster SCRAM jetable.");
test.use({trace:"off"});
test.beforeEach(async ({context,baseURL}) => {
  await context.route("**/*",route=>new URL(route.request().url()).origin===new URL(baseURL).origin ? route.continue() : route.abort());
});
async function openBase(page,user) {
  await page.goto("/");
  await page.getByLabel("Identifiant PostgreSQL").fill(user);
  await page.getByLabel("Mot de passe").fill(password);
  await page.getByRole("button",{name:"Se connecter"}).click();
  await page.waitForURL("**/carte");
  await expect(page.locator("#toggle-map-search")).toBeEnabled({timeout:30000});
  const summary=page.waitForResponse(r=>r.request().method()==="GET" && new URL(r.url()).pathname==="/api/base-summary");
  await page.goto("/base");
  expect((await summary).status()).toBe(200);
  await expect(page.locator("#family-statistics section")).toHaveCount(8,{timeout:15000});
}
async function capture(page,name) {
  if (process.env.GEMAPI_BASE_CAPTURES) await page.screenshot({path:path.join(process.env.GEMAPI_BASE_CAPTURES,name+".png"),animations:"disabled"});
}
test("statistiques, racines, filtres, sélection, exports, fiche et retour à la ligne",async({page,context})=>{
  const errors=[]; page.on("pageerror",e=>errors.push(e.message));
  await openBase(page,"lecteur");
  await expect(page.locator("#family-statistics")).toContainText("Désordres archivés");
  await expect(page.locator("#toggle-queries")).toBeDisabled();
  await capture(page,"statistiques");
  await page.locator("#toggle-help").click();
  await page.getByRole("button",{name:"Consulter le patrimoine dans Base"}).click();
  await expect(page.locator("#help-modal")).toContainText("Chaque ligne correspond");
  await page.keyboard.press("Escape");
  await page.locator("#toggle-views").click();
  const root=page.locator("#data-view-root"),rows=page.locator("#data-view-result-body tr");
  await expect(root).toHaveValue("desordres"); await expect(rows).toHaveCount(100);
  await page.locator("#view-filters [name=archive]").selectOption("archives");
  await page.getByRole("button",{name:"Filtrer",exact:true}).click();
  await expect(rows).toHaveCount(75);
  await rows.filter({hasText:"Affaissement de crête réparé"}).getByRole("button",{name:"Fiche",exact:true}).click();
  await expect(page.locator("#data-entity-detail-read")).toContainText("Sans localisation");
  await expect(page.locator("#data-entity-detail-map")).toBeHidden();
  await expect(page.getByRole("button",{name:"Localiser le rattachement"}).first()).toBeVisible();
  const pdf=page.waitForEvent("download"); await page.getByRole("button",{name:"Fiche PDF"}).click();
  expect((await pdf).suggestedFilename()).toMatch(/\.pdf$/);
  await page.locator("#data-entity-detail-back").click(); await expect(rows).toHaveCount(75);
  await root.selectOption("prestations"); await expect(rows).toHaveCount(100);
  await page.locator("#data-view-table").selectOption("vegetation");
  await page.locator("#data-view-field").selectOption("designation"); await page.locator("#data-view-add-field").click();
  await expect(page.locator("#data-view-result-head")).toContainText("Végétation");
  await rows.first().getByRole("checkbox").check();
  await capture(page,"vues-prestations");
  for (const kind of ["csv","gpkg"]) {
    const download=page.waitForEvent("download"); await page.locator("#data-view-export-"+kind).click();
    expect((await download).suggestedFilename()).toContain(kind);
  }
  const sitesLoaded=page.waitForResponse(r=>r.url().endsWith("/api/data/view-query") && r.request().postDataJSON()?.root==="sites_terrestres");
  await root.selectOption("sites_terrestres");
  expect((await sitesLoaded).status()).toBe(200);
  await expect(rows).toHaveCount(3);
  const link=rows.first().getByRole("button",{name:"Fiche",exact:true}); const id=await link.getAttribute("data-entity-id");
  await link.click(); await expect(page.locator("#data-entity-detail-read")).toContainText("Géométrie propre");
  await capture(page,"fiche-site");
  const popup=context.waitForEvent("page"); await page.locator("#data-entity-detail-map").click();
  const map=await popup; await expect(map).toHaveURL(new RegExp(id));
  await expect(map.locator("#map-read-detail")).toBeVisible({timeout:20000});
  await map.close(); await page.locator("#data-entity-detail-back").click();
  await expect(page.locator(`button[data-entity-id="${id}"]`).first()).toBeFocused();
  // Même onglet : revenir sur une ligne filtrée, même après un rechargement de Base.
  const searchText = id;
  await page.locator("#view-filters [name=search]").fill(searchText);
  await page.getByRole("button",{name:"Filtrer",exact:true}).click();
  await link.click();
  await page.locator(".settings-menu-toggle").click();
  await page.locator("#open-interface-in-new-tab").uncheck();
  await page.locator(".settings-menu-toggle").click();
  await page.locator("#data-entity-detail-map").click();
  await expect(page).toHaveURL(/\/carte\?/);
  await page.goBack();
  await expect(page.locator("#data-entity-detail-read")).toContainText("Géométrie propre");
  await page.locator("#data-entity-detail-back").click();
  await expect(page.locator("#view-filters [name=search]")).toHaveValue(searchText);
  await expect(rows.first().getByRole("button",{name:"Fiche",exact:true})).toBeFocused();
  await page.getByRole("button", {name:"Déconnexion",exact:true}).click();
  expect(errors).toEqual([]);
});
test("arbre, catalogue, accès autonome au suivi et changement de compte",async({page,context})=>{
  await openBase(page,"gestion");
  await page.locator("#toggle-heritage").click(); const tree=page.locator("#heritage-tree");
  await expect(tree.locator(".heritage-branch")).toHaveCount(4,{timeout:20000});
  await tree.locator(".tree-name[data-object-resource=systemes]").first().click();
  await expect(page.locator("#data-entity-detail")).toContainText("Enfant direct");
  await page.locator("#toggle-tools-menu").click();
  const meta=page.waitForResponse(res=>res.url().endsWith("/desordres/catalogue"));
  await page.locator('[data-tool-action=disorder-catalogue]').click(); expect((await meta).status()).toBe(200);
  await expect(page.locator("#heritage-panel")).toBeHidden();
  await page.locator("#toggle-views").click();
  for (const [key,n] of [["observations",161],["photos",215]]) {
    const loaded = page.waitForResponse(r => r.url().endsWith("/api/data/view-query") && r.request().postDataJSON()?.root === key);
    await page.locator("#data-view-root").selectOption(key);
    const result = await (await loaded).json();
    expect(result.total).toBe(n);
    await expect(page.locator("#data-view-result-body tr").nth(result.rows.length-1)).toBeAttached();
  }
  const commune = page.locator("#view-filters [name=commune]");
  await commune.focus();
  await expect(page.locator("#view-communes option").first()).toBeAttached();
  const code = await page.locator("#view-communes option").first().getAttribute("value");
  await commune.fill(code);
  await page.getByRole("button",{name:"Filtrer",exact:true}).click();
  await expect(page.locator("#data-view-result-body tr")).toHaveCount(0);
  await commune.fill("");
  await page.getByRole("button",{name:"Filtrer",exact:true}).click();
  await expect(page.locator("#data-view-result-body tr").nth(99)).toBeAttached();
  await page.locator("#view-filters [name=search]").fill("Illustration du constat");
  await page.getByRole("button",{name:"Filtrer",exact:true}).click();
  const photo=page.locator("#data-view-result-body tr").filter({hasText:"Illustration"}).first();
  await photo.getByRole("button",{name:"Fiche",exact:true}).click();
  await page.getByRole("button",{name:"Afficher la photographie"}).click();
  await expect(page.locator(".base-photo-preview")).toBeVisible();
  const other=await context.newPage(); await openBase(other,"prestataire");
  await expect(page.locator(".base-photo-preview")).toHaveCount(0);
  await expect(page.locator("#data-view-result-body")).toBeEmpty();
  await other.getByRole("button", {name:"Déconnexion",exact:true}).click();
  await expect(page.getByText("Connectez-vous pour consulter le patrimoine.", {exact:true})).toBeVisible();
});
