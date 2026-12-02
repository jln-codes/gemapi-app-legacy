const {expectLoginOnly, enterSession} = require("./fixtures/session-login");
const {test, expect} = require("@playwright/test");
const path = require("node:path");
const {closeTestSession} = require("./fixtures/close-test-session");

test.skip(!process.env.GEMAPI_TEST_PASSWORD, "Qualification locale isolée");
test.use({trace:"off"});
test.afterEach(closeTestSession);
test.beforeEach(async ({context,baseURL}) => {
  await context.route("**/*", route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
});

async function capture(page, name) {
  if (process.env.GEMAPI_HEADER_CAPTURES) await page.screenshot({
    path:path.join(process.env.GEMAPI_HEADER_CAPTURES, name + ".png"),animations:"disabled"});
}
async function header(page) {
  await expect(page.locator("#network-status")).toBeVisible();
  await expect(page.locator("#open-interface-settings")).toBeVisible();
  const metrics = await page.evaluate(() => {
    const rect = selector => document.querySelector(selector).getBoundingClientRect();
    const frame = rect(".app-brand"), img = rect(".app-brand img"), gear = rect("#open-interface-settings");
    const textButtons = [...document.querySelectorAll(".main-navigation .menu-button")]
      .map(b => b.getBoundingClientRect()).filter(b => b.width && b.height)
      .map(b => [b.top, b.bottom]);
    return {height:gear.height, logo:[img.width,img.height], logoTop:frame.y, gearTop:gear.y,
      frame:[frame.top,frame.bottom], ink:[img.top + img.height*15/400,img.bottom - img.height*15/400],textButtons,
      actions:["#open-interface-settings","#session-account","#network-status"].map(s => {
        const b=rect(s); return [b.x,b.y,b.width,b.height];
      }), width:document.documentElement.clientWidth, pageWidth:document.documentElement.scrollWidth};
  });
  expect(metrics.frame[1] - metrics.frame[0]).toBe(metrics.height);
  expect(metrics.textButtons.length).toBeGreaterThan(0);
  for (const edges of metrics.textButtons) expect(edges).toEqual(metrics.frame);
  for (let i=0;i<2;i++) expect(Math.abs(metrics.frame[i] - metrics.ink[i])).toBeLessThan(.02);
  expect(metrics.logo[0]/metrics.logo[1]).toBeCloseTo(3,2);
  expect(Math.abs(metrics.logoTop-metrics.gearTop)).toBeLessThan(1);
  for (const [,y,w,h] of metrics.actions) {
    expect(y).toBe(metrics.gearTop); expect(w).toBe(metrics.height); expect(h).toBe(metrics.height);
  }
  expect(metrics.actions[0][0]).toBeLessThan(metrics.actions[1][0]);
  expect(metrics.actions[1][0]).toBeLessThan(metrics.actions[2][0]);
  expect(metrics.pageWidth).toBe(metrics.width);
  await expect(page.locator(".view-toggle")).toHaveCount(0);
  await expect(page.locator("#open-interface-settings .icon-tabler-settings path")).toHaveCount(3);
  return metrics.actions;
}
test("logo, alignement, modales et persistance entre Carte et Base", async ({page}) => {
  await page.setViewportSize({width:1280,height:844});
  const gear=page.getByRole("button",{name:"Paramètres",exact:true}), brand=page.locator(".app-brand");
  let release;
  const loading = new Promise(resolve => { release = resolve; });
  await page.route("**/static/js/technical-shell.js", async route => {
    await loading;
    await route.continue();
  }, {times:1});
  await page.goto("/carte",{waitUntil:"commit"});
  try {
    const mountingButton = page.locator("#open-interface-settings");
    await mountingButton.waitFor({state:"attached",timeout:30000});
    await expect(mountingButton).toBeDisabled();
  }
  finally { release(); }
  await page.waitForLoadState("load");
  await expectLoginOnly(page);
  await enterSession(page);
  await expect(gear).toBeEnabled();
  const actions=await header(page);
  await expect(brand).toHaveAttribute("title","Ouvrir Base de données");
  await capture(page,"carte-desktop");
  await gear.click();
  const dialog=page.getByRole("dialog",{name:"Paramètres de Carte"});
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("#url-content-mode")).toBeEnabled();
  await dialog.locator("#pwa-distance-meters").fill("12.5");
  await dialog.getByRole("button",{name:"Enregistrer"}).click();
  await expect(dialog.locator("#pwa-settings-message")).toContainText("enregistrés");
  await dialog.locator("#open-interface-in-new-tab").uncheck();
  await capture(page,"parametres-carte-desktop");
  await dialog.getByRole("button",{name:"Fermer les paramètres"}).click();
  await expect(gear).toBeFocused();
  await brand.click();
  await expect(page).toHaveURL(/\/base$/);
  expect(await header(page)).toEqual(actions);
  await expect(brand).toHaveAttribute("title","Ouvrir Cartographie");
  await gear.click();
  const base=page.getByRole("dialog",{name:"Paramètres de Base"});
  await expect(base.locator("#open-interface-in-new-tab")).not.toBeChecked();
  await expect(base.locator("#pwa-settings-form")).toHaveCount(0);
  await capture(page,"parametres-base-desktop");
  await page.keyboard.press("Escape");await expect(gear).toBeFocused();
  await brand.click(); await gear.click();
  await expect(dialog.locator("#pwa-distance-meters")).toHaveValue("12.5");
  await dialog.getByRole("button",{name:"Réinitialiser"}).click();
  await expect(dialog.locator("#pwa-distance-meters")).toHaveValue("5");
  await page.keyboard.press("Escape");
  await page.setViewportSize({width:699,height:744});
  await header(page);
  await expect(brand).not.toHaveAttribute("href",/.+/);
  await page.goto("/base"); await expect(page).toHaveURL(/\/carte$/);
  await page.setViewportSize({width:700,height:744});
  await expect(brand).toHaveAttribute("href","/base");
});

test("PWA terrain, préférences GPS et Waze, logo visible et inactif", async ({page,context}) => {
  await page.setViewportSize({width:390,height:844});
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({latitude:45.6,longitude:4.7,accuracy:8});
  await page.addInitScript(() => {
    const match=window.matchMedia.bind(window);
    window.matchMedia = query => {
      const result=match(query);
      if (query==="(display-mode: standalone)") Object.defineProperty(result,"matches",{value:true});
      return result;
    };
  });
  await page.goto("/base");await expect(page).toHaveURL(/\/carte$/);
  await enterSession(page);
  await header(page);
  const brand=page.locator(".app-brand");
  await expect(brand).toBeVisible();await expect(brand).toHaveAttribute("aria-disabled","true");
  await brand.click({force:true});expect(context.pages()).toHaveLength(1);
  await expect(page).toHaveURL(/\/carte$/);
  const gear=page.locator("#open-interface-settings");
  await gear.click();
  const dialog=page.getByRole("dialog");
  await expect(dialog.locator("#open-interface-in-new-tab")).toBeHidden();
  await dialog.locator("#pwa-show-waze-button").uncheck();
  await dialog.locator("#pwa-show-user-position").check();
  await dialog.getByRole("button",{name:"Enregistrer"}).click();
  await capture(page,"parametres-carte-pwa");
  await page.keyboard.press("Escape");
  await expect(page.locator("#open-directions")).toBeHidden();
  await expect(page.locator(".user-position-marker")).toBeVisible();
  await gear.click();await dialog.getByRole("button",{name:"Réinitialiser"}).click();
  await page.keyboard.press("Escape");
  await expect(page.locator("#open-directions")).toBeVisible();
  await expect(page.locator(".user-position-marker")).toHaveCount(0);
  await page.evaluate(() => {
    navigator.geolocation.watchPosition = (_, denied) => {
      queueMicrotask(() => denied({code:1}));
      return 123;
    };
  });
  await gear.click();
  await dialog.locator("#pwa-show-user-position").check();
  await dialog.getByRole("button",{name:"Enregistrer"}).click();
  await expect(dialog.locator("#pwa-settings-message")).toContainText("refusé");
  await expect(dialog.locator("#pwa-show-user-position")).not.toBeChecked();
  expect(await page.evaluate(() => PwaMapSettings.loadSettings().showUserPosition)).toBe(false);
});

test("le logo respecte les modifications de Carte non enregistrées",async ({page})=>{
  await page.goto("/");
  await page.getByLabel("Identifiant PostgreSQL").fill("gestion");
  await page.getByLabel("Mot de passe").fill(process.env.GEMAPI_TEST_PASSWORD);
  await page.getByRole("button",{name:"Se connecter"}).click();
  await expect(page.locator("#toggle-create-menu")).toBeEnabled({timeout:45000});
  await page.locator("#open-interface-settings").click();
  await page.locator("#open-interface-in-new-tab").uncheck(); await page.keyboard.press("Escape");
  await page.locator("#toggle-create-menu").click();
  await header(page);
  const group=page.locator("#create-menu-list details").filter({hasText:"Hydrographie"});
  await group.locator("summary").click();await group.locator("[data-create-type=cours_eau]").click();
  const field=page.locator('#editor-panel input[type="text"]:visible').first();
  await field.fill("Saisie à conserver");
  const decision=page.waitForEvent("dialog").then(async event=>{
    expect(event.type()).toBe("beforeunload"); await event.dismiss();
  });
  await Promise.all([decision,page.locator(".app-brand").click({noWaitAfter:true})]);
  await expect(field).toHaveValue("Saisie à conserver");
  expect(new URL(page.url()).pathname).toBe("/carte");
  const account = page.locator("#session-account");
  let logouts = 0;
  page.on("request", r => { if (new URL(r.url()).pathname === "/api/auth/logout") logouts++; });
  page.once("dialog", dialog => dialog.dismiss());
  await account.click();
  await expect(field).toHaveValue("Saisie à conserver");
  expect(logouts).toBe(0);
  page.once("dialog", dialog => dialog.accept());
  await account.click();
  await expectLoginOnly(page);
  expect(logouts).toBe(1);
});
