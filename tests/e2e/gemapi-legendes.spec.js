const path = require("node:path");
const {test, expect} = require("@playwright/test");
const {closeTestSession} = require("./fixtures/close-test-session");
const {servePublicBasemaps} = require("./fixtures/public-basemaps");

test.skip(!process.env.GEMAPI_TEST_PASSWORD, "Démonstration PostgreSQL jetable requise.");
test.afterEach(closeTestSession);
test.beforeEach(async ({page,context,baseURL}) => {
  await servePublicBasemaps(page,context,baseURL);
  await context.addInitScript(() => {
    Object.defineProperty(window,"L",{configurable:true,set(leaflet) {
      Object.defineProperty(window,"L",{value:leaflet,writable:true,configurable:true});
      leaflet.Map.addInitHook(function () { window.qualificationMap = this; });
    }});
  });
});

async function connect(page, prepare) {
  await page.goto("/");
  if (prepare) await page.evaluate(prepare);
  await page.getByLabel("Identifiant PostgreSQL").fill("gestion");
  await page.getByLabel("Mot de passe").fill(process.env.GEMAPI_TEST_PASSWORD);
  await page.getByRole("button",{name:"Se connecter"}).click();
  await expect(page.locator("#toggle-create-menu")).toBeEnabled({timeout:45000});
  await page.locator("#toggle-map-legend").click();
}
function drawn(page,family) {
  return page.evaluate(family => {
    const ids = new Set();
    const rendered = layer => layer.getElement?.()?.isConnected || layer.getLayers?.().some(rendered);
    window.qualificationMap.eachLayer(layer => {
      if (layer.feature?.properties.famille === family && rendered(layer))
        ids.add(layer.feature.id);
    });
    return [...ids].sort();
  },family);
}
async function excludeFirstSystem(page,family) {
  await page.locator("#toggle-heritage").click();
  const row = page.locator(".tree-row").filter({has:page.locator('.tree-name[data-object-resource="systemes"]')}).first();
  const next = page.waitForResponse(r => r.url().includes("/api/consultation/couches/"+family+"?") &&
    r.request().method()==="POST");
  await row.getByRole("checkbox").uncheck();
  const response = await next;
  expect(response.status()).toBe(200);
  return (await response.json()).features;
}
async function capture(page,name) {
  if (process.env.GEMAPI_BASE_CAPTURES)
    await page.locator("#map-legend").screenshot({path:path.join(process.env.GEMAPI_BASE_CAPTURES,name+".png")});
}

test("Prestations dessinées par statut et par périmètre patrimonial",async({page})=>{
  const statuses=["Planifié","En cours","Terminé","Annulé"];
  // Deux témoins complètent les valeurs que le référentiel de démonstration autorise.
  let features;
  await page.route(/\/api\/prestations\?/,async route=>{
    const response=await route.fetch();
    const data=await response.json();
    if (data.features.length) {
      for (const [i,statut] of [null,"Inconnu"].entries()) {
        const sample=structuredClone(data.features[0]);
        sample.id="temoin-"+i;
        sample.properties.statut=statut;
        data.features.push(sample);
      }
    }
    features=data.features;
    await route.fulfill({response,json:data});
  });
  await connect(page, async () => {
    const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(location.origin+"/gestion"));
    window.sessionStorage.testPreference = "gemapi:carte:couches:"+[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,"0")).join("");
    localStorage.setItem(sessionStorage.testPreference,JSON.stringify({
      "prestations.Point":false,"prestations.LineString":true,"prestations.Polygon":false,"territoire.masque.opacite":73,
    }));
  });
  const retained = await page.evaluate(()=>JSON.parse(localStorage.getItem(sessionStorage.testPreference)));
  expect(retained).toEqual({"territoire.masque.opacite":73});
  await page.locator('[data-map-layer="prestations"]').check();
  await page.getByText("Statuts des prestations",{exact:true}).click();
  const options=page.locator("details").filter({has:page.locator("summary",{hasText:/^Statuts des prestations$/})}).last();
  await expect.poll(()=>features?.length || 0,{timeout:45000}).toBeGreaterThan(2);
  const ids = rows=>rows.map(f=>f.id).sort();
  await expect.poll(()=>drawn(page,"prestations"),{timeout:30000}).toEqual(ids(features));
  for (const label of [...statuses,"Statut absent ou inconnu"]) await expect(options.getByLabel(label)).toBeChecked();
  await capture(page,"legende-prestations");
  for (const label of ["Planifié","Statut absent ou inconnu"]) await options.getByLabel(label).uncheck();
  const visible = rows=>ids(rows.filter(f=>statuses.includes(f.properties.statut) && f.properties.statut!=="Planifié"));
  await expect.poll(()=>drawn(page,"prestations")).toEqual(visible(features));
  const limited=await excludeFirstSystem(page,"prestations");
  await expect.poll(()=>drawn(page,"prestations"),{timeout:30000}).toEqual(visible(limited));
});
