const {test,expect} = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const {enterSession} = require("./fixtures/session-login");
const {closeTestSession} = require("./fixtures/close-test-session");
const {servePublicBasemaps} = require("./fixtures/public-basemaps");

test.skip(!process.env.GEMAPI_RAIN_REFERENCE,"Cache jetable préparé avec la référence de Montagny.");
test.afterEach(closeTestSession);
for (const mobile of [false,true]) {
  const name=mobile?"pwa":"desktop";
  test.describe(name,()=>{
    test.use({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile});
    test("image distribuée, surfaces et changement de méthode",async({page,context,baseURL})=>{
      const errors=[], calls=[], times={};
      page.on("pageerror", e=>errors.push(e.message));
      page.on("request",r=>{if(r.url().includes("/api/environnement/pluviometrie")) calls.push(r.url());});
      await servePublicBasemaps(page,context,baseURL);
      if(mobile) await page.addInitScript(()=>{
        const original=matchMedia.bind(window);
        window.matchMedia=q=>{
          const m=original(q);
          if(q==="(display-mode: standalone)") Object.defineProperty(m,"matches",{value:true});
          return m;
        };
      });
      await page.goto("/carte?lat=45.61&lon=4.75&zoom=10");
      await enterSession(page);
      const menu=page.locator("#toggle-map-legend"), method=page.getByLabel("Surface de pluie");
      await menu.click();
      const stationResponse=page.waitForResponse(r=>new URL(r.url()).pathname==="/api/environnement/pluviometrie");
      await page.locator("#rain-stations").check();
      const data=await (await stationResponse).json();
      expect(data.status).toBe("ok");
      expect(data.stale).toBe(false);
      expect(data.stations).toHaveLength(16);
      expect(data.stations.find(s=>s.id==="000SP").periods["15"].mm).toBe(39.2);
      await page.locator("#rain-duration").selectOption("15");
      let classes;
      for(const m of ["thiessen","idw"]) {
        const response=page.waitForResponse(r=>r.url().includes("/pluviometrie/surface?method="+m));
        const start=Date.now();
        await method.selectOption(m);
        const surface=await (await response).json();
        await expect(page.locator("#rain-scale")).toContainText("Infoclimat");
        times[m]=Date.now()-start;
        expect(surface.sites).toHaveLength(13);
        if(classes) expect(surface.classes).toEqual(classes);
        classes=surface.classes;
        expect(surface.features.length).toBeGreaterThan(1);
        await menu.click();
        if(process.env.GEMAPI_RAIN_CAPTURES) await page.screenshot({path:path.join(process.env.GEMAPI_RAIN_CAPTURES,m+"-"+name+".png")});
        await menu.click();
      }
      await method.selectOption("thiessen");
      await expect(page.locator("#rain-scale")).toContainText("Infoclimat");
      await page.locator("#rain-stations").uncheck();
      await expect(page.locator(".rain-marker")).toHaveCount(0);
      if(!mobile) {
        await context.route("**/api/meteo/precipitations/echances",r=>r.fulfill({json:{forecast_steps:[]}}));
        await page.locator('[data-layer-toggle="precipitations"]').check();
        await expect(method).toHaveValue("");
      }
      expect(calls).toHaveLength(3);
      expect(errors).toEqual([]);
      if(process.env.GEMAPI_RAIN_CAPTURES) fs.writeFileSync(path.join(process.env.GEMAPI_RAIN_CAPTURES,"rendu-"+name+".json"),JSON.stringify(times));
    });
  });
}
