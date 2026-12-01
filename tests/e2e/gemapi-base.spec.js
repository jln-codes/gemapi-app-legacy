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
  await expect(page.locator("#toggle-queries")).toHaveCount(0);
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
  await page.locator("#open-interface-settings").click();
  await page.locator("#open-interface-in-new-tab").uncheck();
  await page.keyboard.press("Escape");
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
  const image = page.locator(".base-photo-sheet img");
  await expect(image).toBeVisible();
  await image.click();
  await expect(page.locator(".base-photo-preview")).toBeVisible();
  const other=await context.newPage(); await openBase(other,"prestataire");
  await expect(page.locator(".base-photo-preview")).toHaveCount(0);
  await expect(page.locator("#data-view-result-body")).toBeEmpty();
  await other.getByRole("button", {name:"Déconnexion",exact:true}).click();
  await expect(page.getByText("Connectez-vous pour consulter le patrimoine.", {exact:true})).toBeVisible();
});

const ficheId = suffix => `00000000-0000-4000-8000-000000000${suffix}`;
async function checkPhoto(container, aspect) {
  const img = container.locator("img");
  await expect(img).toBeVisible();
  const metrics = await img.evaluate(el => {
    const rect = el.getBoundingClientRect(), parent = el.parentElement.getBoundingClientRect();
    return {ratio:rect.width / rect.height, natural:el.naturalWidth / el.naturalHeight,
      fits:rect.left >= parent.left - 1 && rect.right <= parent.right + 1 &&
        rect.top >= parent.top - 1 && rect.bottom <= parent.bottom + 1};
  });
  expect(metrics.natural).toBeCloseTo(aspect,2);
  expect(metrics.ratio).toBeCloseTo(aspect,2);
  expect(metrics.fits).toBe(true);
}
async function directFiche(page,key,id) {
  await page.goto(`/base?entity=${key}&id=${id}`,{waitUntil:"domcontentloaded"});
  await expect(page.locator("#data-entity-detail[aria-busy='false']")).toBeVisible({timeout:45000});
}

test("Fiches de Base, suivi chronologique, médias différés et trois profils",async({page})=>{
  test.skip(!process.env.GEMAPI_TEST_BASE_FICHES,"Jeu de qualification des fiches requis.");
  test.setTimeout(240000);
  const media = [];
  page.on("request",req=>{if (/\/api\/photos\/[^/]+\/content/.test(req.url())) media.push(new URL(req.url()));});
  await openBase(page,"lecteur");
  await directFiche(page,"desordres",ficheId(810));
  const timeline = page.locator("[data-section=suivi]");
  const cards = timeline.locator("[data-observation-id]");
  await expect(cards).toHaveCount(20);
  await expect(cards.nth(0).locator("summary")).toContainText("21/12/2024");
  await expect(cards.nth(1).locator("summary")).toContainText("Suivi précédent");
  await expect(timeline.getByRole("button",{name:"Ajouter une observation"})).toHaveCount(0);
  expect(media).toHaveLength(0);
  await timeline.getByRole("button",{name:"Afficher la suite"}).click();
  await expect(cards).toHaveCount(24);
  const recent = cards.nth(0), previous = cards.nth(1);
  await recent.locator("summary").click();
  await previous.locator("summary").click();
  await expect(recent.locator("figure")).toHaveCount(1);
  await expect(previous.locator("figure")).toHaveCount(1);
  await expect(recent.locator("figcaption").filter({hasText:"précédente"})).toHaveCount(0);
  const original = recent.getByRole("button",{name:"Ouvrir en grand · Vue récente A"});
  await original.scrollIntoViewIfNeeded();
  await expect(original.locator("img")).toBeVisible({timeout:30000});
  expect(media.every(url=>url.searchParams.get("variant") === "preview")).toBe(true);
  const dimensions = await original.locator("img").evaluate(img=>Math.max(img.naturalWidth,img.naturalHeight));
  expect(dimensions).toBeLessThanOrEqual(960);
  await original.click();
  const preview=page.getByRole("dialog",{name:"Vue récente A"});
  await expect(preview.locator("img")).toBeVisible();
  expect(await preview.locator("img").evaluate(img=>Math.max(img.naturalWidth,img.naturalHeight))).toBeGreaterThan(dimensions);
  await preview.getByRole("button",{name:"Taille réelle"}).click();
  await expect(preview).toHaveAttribute("data-original-size", "");
  await preview.getByRole("button",{name:"Fermer"}).click();
  await previous.getByRole("button",{name:"Photo suivante"}).click();
  const unavailable=previous.getByRole("button",{name:"Ouvrir en grand · Vue précédente indisponible"});
  await unavailable.scrollIntoViewIfNeeded();
  await expect(unavailable).toBeDisabled();
  await expect(unavailable).toContainText("Photographie indisponible");
  await capture(page,"fiche-suivi-bureau");
  await recent.getByRole("button",{name:"Ouvrir l’observation"}).click();
  await expect(page.locator("[data-section=photos] figure")).toHaveCount(1);
  await expect(page.locator("[data-section=photos] [aria-live]")).toHaveText("1 / 2");
  await page.locator("#data-entity-detail-back").click();
  await expect(page.locator(`[data-observation-id="${ficheId(811)}"]`)).toHaveAttribute("open", "");
  await expect(page.locator(`[data-observation-id="${ficheId(812)}"] [aria-live]`)).toHaveText("2 / 2");
  await directFiche(page,"sites_terrestres",ficheId(813));
  await page.locator("[data-observation-id] summary").click();
  await expect(page.getByText("Aucune photographie.")).toBeVisible();
  await directFiche(page,"sites_terrestres",ficheId(814));
  await expect(page.getByText("Aucune observation.")).toBeVisible();
  const checks = await page.evaluate(async () => {
    const catalog = await BaseAccess.json("/api/data/view-catalog");
    const system = (await BaseAccess.json("/api/consultation/recherche?famille=systemes&q=")).items[0];
    const refused = await BaseAccess.request(`/api/base/suivi/systemes/${system.id}`);
    return {parents:Object.keys(catalog.observation_parents).sort(), id:system.id, status:refused.status,
      cache:refused.headers.get("cache-control")};
  });
  expect(checks.parents).toEqual(["ah_ouvrage","ah_sections","ah_stockage","cheminements","desordres","equipements_mesure",
    "mobilier","ouvrages_hydrauliques","ouvrages_particuliers","sites_terrestres","troncons","vegetation"]);
  expect(checks.status).toBe(404);
  expect(checks.cache).toContain("no-store");
  await directFiche(page,"systemes",checks.id);
  await expect(page.locator("[data-section=suivi]")).toHaveCount(0);
  await page.getByRole("button",{name:"Déconnexion",exact:true}).click();
  await openBase(page,"prestataire");
  await directFiche(page,"sites_terrestres",ficheId(813));
  await expect(page.getByText("Observation directe du site")).toBeVisible();
  await expect(page.getByRole("button",{name:"Ajouter une observation"})).toHaveCount(0);
});

test("Fiches de Base, colonnes et carrousel chronologique à trois largeurs",async({page})=>{
  test.skip(!process.env.GEMAPI_TEST_BASE_FICHES,"Jeu de qualification des fiches requis.");
  test.setTimeout(240000);
  await page.goto("/?retour=base");
  await page.getByLabel("Identifiant PostgreSQL").fill("gestion");
  await page.getByLabel("Mot de passe").fill(password);
  await page.getByRole("button",{name:"Se connecter"}).click();
  await page.waitForURL("**/base");
  await expect(page.locator("#family-statistics section")).toHaveCount(8,{timeout:30000});
  const media=[];
  page.on("request", r=>{const url=new URL(r.url()); if (/\/photos\/[^/]+\/content$/.test(url.pathname)) media.push(url.search);});
  await directFiche(page,"desordres",ficheId(810));
  const pane=page.locator("#data-entity-detail"), left=pane.locator(".base-detail__object"),
    right=pane.locator(".base-detail__children"), mode=right.getByRole("button",{name:"Photographies",exact:true}),
    observations=right.getByRole("button",{name:"Observations",exact:true}), cards=right.locator("[data-observation-id]"),
    globalAlbum=right.locator(".base-followup__carousel"), slide=globalAlbum.locator("figure"), counter=globalAlbum.locator("[aria-live]"),
    next=globalAlbum.getByRole("button",{name:"Photo suivante"}), previous=globalAlbum.getByRole("button",{name:"Photo précédente"});
  await expect(left.locator("[data-section=technical]")).toHaveCount(1);
  await expect(left.locator("[data-section=reports]")).toHaveCount(1);
  await expect(left.locator("[data-field=designation]")).toHaveCount(0);
  for (const card of [cards.nth(0),cards.nth(1)]) {
    await card.locator("summary").click();
    await expect(card.locator("figure")).toHaveCount(1);
    await expect(card.locator("[aria-live]")).toHaveText("1 / 2");
  }
  for (const width of [1280,960,720]) {
    await page.setViewportSize({width,height:900});
    await pane.locator(".base-detail__scroll").evaluate(e=>e.scrollTop=0);
    const l=await left.boundingBox(), r=await right.boundingBox();
    expect(r.x).toBeGreaterThan(l.x+l.width-1);
    expect(Math.abs(l.y-r.y)).toBeLessThan(2);
    expect(l.width/(l.width+r.width)).toBeCloseTo(.45,1);
    const info=await cards.first().locator(".base-followup__observation-meta").boundingBox();
    const album=await cards.first().locator(".base-followup__album").boundingBox();
    if (width === 720) expect(album.y).toBeGreaterThanOrEqual(info.y + info.height);
    else expect(album.x).toBeGreaterThanOrEqual(info.x + info.width);
    expect(await pane.locator(".base-detail__scroll").evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);
    await expect(cards.first().locator("figure img").first()).toBeVisible();
    await checkPhoto(cards.first().locator("figure"),16/9);
    await capture(page,"observations-"+width);
    await mode.click();
    await expect(slide.locator("img")).toBeVisible();
    await expect(slide).toContainText("Date de la photographie · 23/12/2024");
    await expect(counter).toHaveText("1 / 22");
    await checkPhoto(slide,1);
    await capture(page,"carrousel-"+width);
    await observations.click();
    await pane.locator("#data-entity-detail-edit").click();
    await expect(left.locator("form")).toBeVisible();
    await expect(right.locator("details[open]")).toHaveCount(2);
    expect((await right.boundingBox()).x).toBeCloseTo(r.x,0);
    await capture(page,"edition-objet-"+width);
    await left.getByRole("button",{name:"Annuler"}).click();
  }
  await cards.first().getByRole("button",{name:"Photo suivante"}).click();
  await expect(cards.first().locator("figcaption strong")).toHaveText("Vue récente B");
  await expect(cards.nth(1).locator("[aria-live]")).toHaveText("1 / 2");
  await checkPhoto(cards.first().locator("figure"),9/16);
  await cards.first().getByRole("button",{name:"Ouvrir la fiche photographique"}).click();
  await checkPhoto(pane.locator(".base-photo-sheet"),9/16);
  await pane.getByRole("button",{name:"Retour",exact:true}).click();
  await expect(cards.first().locator("[aria-live]")).toHaveText("2 / 2");
  await mode.click();
  await expect(previous).toBeDisabled();
  expect(media).not.toContain("");
  await slide.getByRole("button",{name:"Ouvrir en grand · Vue précédente A"}).click();
  const dialog=page.getByRole("dialog",{name:"Vue précédente A"});
  await expect(dialog.locator("img")).toBeVisible();
  await dialog.getByRole("button",{name:"Fermer"}).click();
  const captions=[];
  for (let position=2; position<=22; position++) {
    await next.click(); await expect(counter).toHaveText(position+" / 22");
    if (position <= 3) captions.push(await slide.locator("figcaption").innerText());
  }
  expect(captions.some(t=>t.includes("Vue récente B") && t.includes("Date de l’observation · 21/12/2024"))).toBe(true);
  await expect(next).toBeDisabled();
  await previous.click(); await expect(counter).toHaveText("21 / 22");
  await previous.click(); await expect(counter).toHaveText("20 / 22");
  expect(media.filter(s=>s==="")).toHaveLength(1);
  await directFiche(page,"sites_terrestres",ficheId(815));
  await cards.first().locator("summary").click();
  await checkPhoto(cards.first().locator("figure"),9/16);
  await expect(cards.first().locator(".base-followup__navigation")).toBeHidden();
  await mode.click(); await expect(counter).toHaveText("1 / 1");
  await expect(slide).toContainText("Date de l’observation · 15/11/2024");
  await expect(slide).toContainText("Vue du site");
  await expect(slide.locator("img")).toBeVisible();
  await checkPhoto(slide,9/16);
  await capture(page,"carrousel-date-observation-720");
  await expect(previous).toBeDisabled(); await expect(next).toBeDisabled();
  await directFiche(page,"sites_terrestres",ficheId(814));
  await mode.click(); await expect(counter).toHaveText("Aucune photographie.");
  const photo=await page.evaluate(async()=> (await BaseAccess.json("/api/consultation/recherche?famille=photos&q=Vue%20du%20site")).items[0].id);
  await directFiche(page,"photos",photo);
  await expect(left).toContainText("Parent direct");
  await expect(right).toBeHidden();
  for (const width of [1280,720]) {
    await page.setViewportSize({width,height:900});
    expect((await left.boundingBox()).width).toBeGreaterThan(width*.87);
    await checkPhoto(left.locator(".base-photo-sheet"),9/16);
    await capture(page,"photo-sans-enfant-"+width);
  }
});

test("Fiches de Base, création, édition, annulation et largeur disponible",async({page})=>{
  test.skip(!process.env.GEMAPI_TEST_BASE_FICHES,"Jeu de qualification des fiches requis.");
  test.setTimeout(240000);
  await openBase(page,"gestion");
  await directFiche(page,"desordres",ficheId(810));
  const pane=page.locator("#data-entity-detail"), editor=pane.locator(".base-detail-editor"), title=pane.locator("h1");
  await expect(title).toContainText("Désordre de qualification");
  await pane.getByRole("button",{name:"Modifier",exact:true}).click();
  await expect(editor.locator('input[name="date_debut"]')).toBeVisible();
  await expect(title).toContainText("Désordre de qualification");
  const measure=formLocator=>formLocator.evaluate(form=>{
    const box=selector=>form.querySelector(selector).getBoundingClientRect().toJSON();
    return {form:box(".base-editor-fields"),start:box('[name="date_debut"]'),end:box('[name="date_fin"]'),
      comment:box('[name="commentaire"]'), overflow:form.scrollWidth>form.clientWidth+1};
  });
  const desktop=await measure(editor);
  expect(Math.abs(desktop.start.y-desktop.end.y)).toBeLessThan(2);
  expect(desktop.start.width).toBeLessThan(desktop.form.width / 2);
  expect(desktop.comment.width).toBeGreaterThan(desktop.form.width * .94);
  expect(desktop.overflow).toBe(false);
  await capture(page,"fiche-edition-bureau");
  if (process.env.GEMAPI_BASE_CAPTURES)
    require("node:fs").writeFileSync(path.join(process.env.GEMAPI_BASE_CAPTURES,"fiches-disposition-bureau.json"),JSON.stringify(desktop,null,2));
  await editor.locator('[name="commentaire"]').fill("Modification annulée");
  page.once("dialog",d=>d.accept());
  await editor.getByRole("button",{name:"Annuler"}).click();
  await expect(pane.locator('[data-field="commentaire"]')).toHaveText("Commentaire de qualification");
  await pane.getByRole("button",{name:"Ajouter une observation"}).click();
  await expect(editor.locator('[name="desordre_id"]')).toHaveCount(0);
  await editor.locator('[name="designation"]').fill("Observation créée dans Base");
  await editor.locator('[name="date_observation"]').fill("2025-01-17");
  await editor.locator('[name="urgence_id"]').focus();
  await expect(editor.locator('[name="urgence_id"] option').nth(1)).toBeAttached();
  await expect(editor.getByRole("searchbox",{name:"Filtrer Urgence"})).toBeHidden();
  await editor.getByRole("button",{name:"Enregistrer"}).click();
  const observation=pane.locator("[data-observation-id]").filter({hasText:"Observation créée dans Base"});
  await observation.locator("summary").click();
  await observation.getByRole("button",{name:"Modifier l’observation"}).click();
  await editor.locator('[name="desordre_id"]').focus();
  await expect(editor.locator('.base-editor-field:has([name="desordre_id"])').getByRole("searchbox")).toBeVisible();
  await editor.locator('[name="evolution"]').fill("Évolution modifiée dans Base");
  await editor.getByRole("button",{name:"Enregistrer"}).click();
  await expect(pane.locator('[data-field="evolution"]')).toHaveText("Évolution modifiée dans Base");
  await pane.getByRole("button",{name:"Ajouter une photographie"}).click();
  await editor.locator('[name="designation"]').fill("Photographie ajoutée dans Base");
  const fixture = require("node:fs").readdirSync(path.join(__dirname,"../../demo/photos")).find(name=>name.endsWith(".jpg"));
  await editor.locator('[name="original"]').setInputFiles(path.join(__dirname,"../../demo/photos",fixture));
  await editor.getByRole("button",{name:"Enregistrer"}).click();
  const figure=pane.locator("figure").filter({hasText:"Photographie ajoutée dans Base"});
  await expect(figure).toBeVisible({timeout:30000});
  await figure.getByRole("button",{name:"Modifier la photographie"}).click();
  await editor.locator('[name="photographe"]').fill("Photographe de qualification");
  await editor.getByRole("button",{name:"Enregistrer"}).click();
  await expect(pane.locator('[data-field="photographe"]')).toHaveText("Photographe de qualification");
  await pane.getByRole("button",{name:"Retour",exact:true}).click();
  await expect(pane.locator("figure")).toHaveCount(1);
  await pane.getByRole("button",{name:"Retour",exact:true}).click();
  await expect(title).toContainText("Désordre de qualification");
  await expect(observation).toHaveAttribute("open", "");
  await capture(page,"fiche-suivi-modifie");
});

test.describe("Fenêtre étroite",()=>{
  test.use({viewport:{width:720,height:900}});
  test("Fiches de Base, édition à 720 px",async({page})=>{
    test.skip(!process.env.GEMAPI_TEST_BASE_FICHES,"Jeu de qualification des fiches requis.");
    const errors = [];
    page.on("pageerror",error => errors.push(error.message));
    await page.goto("/?retour=base");
    await page.getByLabel("Identifiant PostgreSQL").fill("gestion");
    await page.getByLabel("Mot de passe").fill(password);
    await page.getByRole("button",{name:"Se connecter"}).click();
    await page.waitForURL("**/base");
    await expect(page.locator("#family-statistics section")).toHaveCount(8,{timeout:30000})
      .catch(async error => { throw new Error(`${error.message}\n${errors.join("\n")}\n${await page.locator("#status").textContent()}`); });
    await directFiche(page,"desordres",ficheId(810));
    await page.locator("#data-entity-detail-edit").click();
    const form=page.locator(".base-detail-editor");
    await expect(form).toBeVisible();
    const sizes=await form.evaluate(form=>{
      const panel=form.closest(".base-detail__editor-host");
      return {width:form.clientWidth, scrollWidth:panel.scrollWidth, clientWidth:panel.clientWidth,
        date:form.querySelector('[name="date_debut"]').getBoundingClientRect().width};
    });
    expect(sizes.scrollWidth).toBeLessThanOrEqual(sizes.clientWidth+1);
    expect(sizes.date).toBeLessThanOrEqual(sizes.width);
    await capture(page,"fiche-edition-720");
    if (process.env.GEMAPI_BASE_CAPTURES)
      require("node:fs").writeFileSync(path.join(process.env.GEMAPI_BASE_CAPTURES,"fiches-disposition-720.json"),JSON.stringify(sizes,null,2));
    await form.getByRole("button",{name:"Annuler"}).click();
    await expect(page.locator("#data-entity-detail-read")).toBeVisible();
  });
});
