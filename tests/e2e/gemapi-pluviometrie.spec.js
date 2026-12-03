const {test, expect} = require("@playwright/test");
const {enterSession} = require("./fixtures/session-login");
const {closeTestSession} = require("./fixtures/close-test-session");
const {servePublicBasemaps} = require("./fixtures/public-basemaps");
const path = require("node:path");

test.skip(!process.env.GEMAPI_TEST_PASSWORD, "Session de qualification sur PostGIS jetable");
test.afterEach(closeTestSession);
for (const mobile of [false,true]) {
  test.describe(mobile ? "PWA tactile" : "Desktop", () => {
    test.use({viewport:mobile ? {width:390,height:844} : {width:1280,height:800}, hasTouch:mobile});
    test("stations, durées et attribution", async ({page,context,baseURL}) => {
      await servePublicBasemaps(page,context,baseURL);
      if (mobile) await page.addInitScript(() => {
        const match = window.matchMedia.bind(window);
        window.matchMedia = q => {
          const result = match(q);
          if(q === "(display-mode: standalone)") Object.defineProperty(result,"matches",{value:true});
          return result;
        };
      });
      let reads = 0;
      const periods = Object.fromEntries([1,3,7,15].map(n=>[n,{start:new Date(Date.UTC(2026,11,3-n)).toISOString(),
        end:"2026-12-03T00:00:00Z",mm:n===15?39.2:0.2,state:"partiel",percent:Math.round((n*24-1)*10000/(n*24))/100,valid:n*24-1,expected:n*24}]));
      await context.route("**/api/environnement/pluviometrie", route=>{
        reads++;
        return route.fulfill({json:{status:"ok",stations:[{id:"000SP",name:"Montagny",coordinates:[4.74,45.62],
          license:{source:"Infoclimat",license:"CC BY NC"},sources:[],success:"2026-12-03T02:05:00Z",periods}]}});
      });
      await page.goto("/carte?lat=45.62&lon=4.74&zoom=13");
      await enterSession(page, "lecteur");
      await page.locator("#toggle-map-legend").click();
      const toggle=page.getByLabel("Pluviomètres Infoclimat");
      await toggle.check();
      await page.getByLabel("Durée du cumul pluviométrique").selectOption("15");
      await expect(page.locator("#rain-period")).toContainText("18/11/2026");
      await toggle.uncheck();
      await toggle.check();
      await page.locator("#toggle-map-legend").click();
      await page.locator(".rain-marker").click();
      const popup=page.locator(".rain-popup");
      await expect(popup).toContainText("39,2 mm observés");
      await expect(popup).toContainText("Cumul incomplet admissible");
      await expect(popup).toContainText("CC BY NC");
      expect(reads).toBe(1);
      if(process.env.GEMAPI_RAIN_CAPTURES) await page.screenshot({
        path:path.join(process.env.GEMAPI_RAIN_CAPTURES,mobile?"stations-pwa.png":"stations-desktop.png")});
    });
  });
}
