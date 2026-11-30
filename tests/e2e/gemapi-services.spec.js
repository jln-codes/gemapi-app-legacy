const {test,expect} = require("@playwright/test");
const {closeTestSession} = require("./fixtures/close-test-session");
test.skip(!process.env.GEMAPI_TEST_PASSWORD,"Session de qualification sur un cluster jetable.");
test.afterEach(closeTestSession);

test("services sur demande, changement d’échéance, popup et effacement à la déconnexion", async ({page,context,baseURL}) => {
  const errors=[], calls=[], libraries=[];
  const day="2026-11-30T18:00:00Z", tomorrow="2026-12-01T18:00:00Z";
  page.on("pageerror", e=>errors.push(e.message));
  await context.route("**/*", async route=>{
    const u=new URL(route.request().url());
    if(u.origin!==baseURL) return route.abort();
    const path=u.pathname;
    if (path.includes("/vendor/geotiff/") || path.includes("/vendor/proj4/")) libraries.push(path);
    if (path === "/api/lidar/blocks/v1/plan") return route.fulfill({status:503,json:{detail:"IGN indisponible"}});
    let body;
    if(path==="/api/meteo/precipitations/echances"){
      body={forecast_steps:[day,tomorrow].map((valid_time,i)=>({valid_time,model:i?"ARPEGE":"AROME",label:"J+"+i}))};
    } else if(path==="/api/meteo/precipitations"){
      const time=u.searchParams.get("valid_time");
      body={valid_time:time, model:time===day?"AROME":"ARPEGE",cells:[{bounds:[[45.61,4.73],[45.62,4.75]],value_mm:8}]};
    } else if(path==="/api/hydrometrie/sites"){
      body={type:"FeatureCollection",territory_fingerprint:"essai",features:[{type:"Feature",geometry:{type:"Point",coordinates:[4.74,45.62]},
        properties:{name:"Site de qualification",code_site:"TEMOIN",stations:[]}}]};
    } else if(path==="/api/hydrometrie/mesures"){
      body={territory_fingerprint:"essai",next_offset:null,sites:{TEMOIN:{latest:{height:{value:1.4,source_time:day}},series_resolution:{}}}};
    } else if(path==="/api/ai/chat"){
      body={answer:"Deux digues fictives.",topics:["digues"],executed_queries:["SELECT count(*) FROM digues"]};
    } else return route.continue();
    expect(route.request().headers()["x-gemapi-context"]).toBeTruthy();
    calls.push(path);
    return route.fulfill({json:body});
  });
  await page.goto("/");
  await page.getByLabel("Identifiant PostgreSQL").fill("lecteur");
  await page.getByLabel("Mot de passe").fill(process.env.GEMAPI_TEST_PASSWORD);
  await page.getByRole("button",{name:"Se connecter"}).click();
  await expect(page.locator("#toggle-heritage")).toBeEnabled({timeout:30000});
  await page.locator("#toggle-map-legend").click();
  const rain=page.locator('[data-layer-toggle="precipitations"]'), hydro=page.locator('[data-layer-toggle="vigicrues"]');
  await expect(rain).toBeVisible();
  expect(calls).toEqual([]);
  await rain.check();
  await expect(page.locator("#weather-timeline-provenance")).toContainText("AROME");
  await page.locator("#weather-timeline-range").fill("1");
  await expect(page.locator("#weather-timeline-provenance")).toContainText("ARPEGE");
  await hydro.check();
  await expect(page.locator(".vigicrues-station-marker")).toHaveCount(1);
  await expect.poll(()=>calls.includes("/api/hydrometrie/mesures")).toBe(true);
  await expect(page.locator("#lidar-toggle")).toBeVisible();
  expect(libraries).toEqual([]);
  await page.locator("#lidar-toggle").check();
  await expect.poll(()=>libraries.length).toBe(2);
  await expect(page.locator("#lidar-status")).toContainText(/503|Aucun SE\/AH/, {timeout:20000});
  await page.locator("#lidar-toggle").uncheck();
  await page.locator("#toggle-map-legend").click();
  await page.locator("#toggle-ai").click();
  await page.locator("#ai-message").fill("Combien de digues ?");
  await page.locator("#ai-send").click();
  await expect(page.locator(".ai-message-assistant")).toContainText("Deux digues fictives.");
  await page.locator("#session-account").click();
  await expect(page.locator("#toggle-ai")).toBeDisabled();
  await expect(page.locator(".ai-message-assistant")).toHaveCount(0);
  await expect(page.locator(".vigicrues-station-marker")).toHaveCount(0);
  expect(errors).toEqual([]);
});
