const {test, expect} = require("@playwright/test");
const path = require("node:path");

test.skip(!process.env.GEMAPI_TEST_CADRAGE || !process.env.GEMAPI_TEST_PASSWORD, "Base de cadrage jetable requise.");
test.use({trace:"off"});

test.beforeEach(async ({context, baseURL}) => {
  await context.route("**/*", route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  await context.addInitScript(() => {
    Object.defineProperty(window, "L", {
      configurable:true,
      set(leaflet) {
        Object.defineProperty(window, "L", {value:leaflet, writable:true, configurable:true});
        const createMap = leaflet.map;
        leaflet.map = (...args) => {
          const map = createMap(...args);
          map.options.inertia = false;
          return window.qualificationMap = map;
        };
      },
    });
  });
});

const center = page => page.evaluate(() => {
  const {lat, lng} = window.qualificationMap.getCenter();
  return [lat, lng].map(value => Math.round(value * 1000) / 1000);
});

async function expectCenter(page, lat, lon, tolerance = 0.003) {
  await expect.poll(async () => {
    const [actualLat, actualLon] = await center(page);
    return Math.hypot(actualLat-lat,actualLon-lon);
  },{timeout:30000}).toBeLessThan(tolerance);
}

async function connect(page, destination = "/") {
  if (destination) await page.goto(destination);
  await page.getByLabel("Identifiant PostgreSQL").fill("lecteur");
  await page.getByLabel("Mot de passe").fill(process.env.GEMAPI_TEST_PASSWORD);
  await page.getByRole("button",{name:"Se connecter"}).click();
  await expect(page.locator("#toggle-map-search")).toBeEnabled({timeout:45000});
}

async function territory(page, ensemble) {
  await page.locator("#toggle-tools-menu").click();
  await page.getByRole("menuitem",{name:"Territoire…",exact:true}).click();
  await page.locator("#territoire-ensemble").selectOption(ensemble);
  await expect(page.locator("#territoire-localiser")).toBeEnabled();
}

async function openTerritoryLegend(page) {
  await page.getByRole("button",{name:"Légende",exact:true}).click();
  await expect(page.locator("#map-legend")).toBeVisible();
  await page.locator("#legend-territories summary").click();
  return page.locator("#legend-territories");
}

async function capture(page, filename) {
  if (process.env.GEMAPI_CADRAGE_CAPTURES)
    await page.screenshot({path:path.join(process.env.GEMAPI_CADRAGE_CAPTURES, filename + ".png")});
}

test("priorité administrative, masque multipartie et focus hors des contours", async ({page}) => {
  const bounds = page.waitForResponse(r => new URL(r.url()).pathname === "/api/consultation/emprise-initiale");
  await connect(page);
  expect((await (await bounds).json()).source).toBe("administratif");
  await expect.poll(async () => (await center(page))[1]).toBeCloseTo(2.3, 1);
  const mask = page.locator("#map path.territoire-masque");
  await expect(mask).toHaveCount(0);
  const legend = await openTerritoryLegend(page);
  await legend.getByLabel("Masque extérieur",{exact:true}).check();
  await expect(mask).toBeAttached();
  const coverage = await mask.evaluate((element) => {
    const map = window.qualificationMap;
    return [[48.26,2.25], [48.15,2.55], [48.15,2.15], [48.35,2.46]].map(latLng => {
      const point = map.latLngToLayerPoint(latLng);
      return element.isPointInFill(new DOMPoint(point.x, point.y));
    });
  });
  expect(coverage).toEqual([false,false,true,true]);
  await capture(page,"masque-ilots-et-trou");
  await page.getByRole("button",{name:"Légende",exact:true}).click();
  await territory(page,"administratif");
  await page.locator("#territoire-localiser").click();
  await expect(page.locator("#territoire-modal")).toBeHidden();
  await expect(page.locator(".territoire-trait-administratif")).toBeAttached();
  await territory(page, "bassin");
  await page.locator("#territoire-localiser").click();
  await expect.poll(async () => (await center(page))[1]).toBeCloseTo(4.7, 1);
  await expect.poll(() => page.evaluate(() => Boolean(window.qualificationMap.options.maxBounds))).toBe(false);
  await capture(page,"bassin-hors-contour");
  await page.reload();
  await expect(mask).toBeAttached();
  await page.getByRole("button",{name:"Déconnexion",exact:true}).click();
  await expect(mask).toHaveCount(0);
});

test("adresse explicite conservée à la connexion, focus d'objet et lien invalide", async ({page}) => {
  test.setTimeout(240000);
  const address = "/carte?lat=44.123&lon=-2.456&zoom=9";
  await page.goto(address,{waitUntil:"domcontentloaded"});
  await expectCenter(page,44.123,-2.456);
  await page.getByRole("button",{name:"Connexion",exact:true}).click();
  await connect(page, null);
  await expectCenter(page,44.123,-2.456);
  await expect(page.locator("#map")).toHaveAttribute("aria-busy","false",{timeout:45000});

  const river = await page.evaluate(async () => {
    const auth = await (await fetch("/api/auth/me")).json();
    const data = await (await fetch("/api/consultation/recherche?famille=cours_eau&q=T%C3%A9moin%20hors%20contour",
      {headers:{"X-Gemapi-Context":auth.context}})).json();
    return data.items[0].id;
  });
  const objectExtent = page.waitForResponse(r => new URL(r.url()).pathname ===
    "/api/consultation/cours_eau/" + river + "/emprise",{timeout:45000});
  await page.goto(address + "&entity=cours_eau&id=" + river,{waitUntil:"domcontentloaded"});
  expect((await objectExtent).status()).toBe(200);
  await expect(page.locator("#map-read-detail")).toContainText("Témoin hors contour");
  await expectCenter(page,47.005,-0.99,0.02);
  await capture(page,"objet-hors-contour");
  const fallback = page.waitForResponse("**/api/consultation/emprise-initiale",{timeout:45000});
  await page.goto("/carte?lat=99&lon=0&zoom=12&entity=cours_eau&id=00000000-0000-4000-8000-000000000000",
    {waitUntil:"domcontentloaded"});
  expect((await (await fallback).json()).source).toBe("administratif");
  await expect.poll(async () => (await center(page))[1],{timeout:30000}).toBeCloseTo(2.3, 1);
});

test("une réponse initiale retardée respecte le déplacement manuel et le GPS", async ({page,context}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({latitude:46.23,longitude:-1.5,accuracy:10});
  await page.addInitScript(() => {
    const original = window.matchMedia.bind(window);
    window.matchMedia = query => {
      const result = original(query);
      if (query === "(display-mode: standalone)") Object.defineProperty(result,"matches",{value:true});
      return result;
    };
  });
  let release;
  let delayed = new Promise(resolve => { release = resolve; });
  await page.route("**/api/consultation/emprise-initiale",async route => {
    const response = await route.fetch();
    await delayed;
    await route.fulfill({response});
  });
  const pendingPan = page.waitForRequest("**/api/consultation/emprise-initiale");
  await connect(page);
  await pendingPan;
  const map = await page.locator("#map").boundingBox();
  const x = map.x + map.width / 2, y = map.y + map.height / 2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+150,y+80,{steps:8});
  await page.mouse.up();
  const dragged = await center(page);
  expect(dragged).not.toEqual([46.8,2.5]);
  const landed = page.waitForResponse("**/api/consultation/emprise-initiale");
  release();
  expect((await landed).status()).toBe(200);
  await expect(page.locator("#map")).toHaveAttribute("aria-busy","false",{timeout:45000});
  expect(await center(page)).toEqual(dragged);

  delayed = new Promise(resolve => { release = resolve; });
  const pendingGps = page.waitForRequest("**/api/consultation/emprise-initiale");
  await page.goto("/carte");
  await pendingGps;
  await expect(page.locator("#toggle-map-search")).toBeEnabled();
  await page.locator("#locate-map").click();
  await expectCenter(page,46.23,-1.5);
  const gpsResponse = page.waitForResponse("**/api/consultation/emprise-initiale");
  release();
  expect((await gpsResponse).status()).toBe(200);
  await expect(page.locator("#map")).toHaveAttribute("aria-busy","false",{timeout:45000});
  await expectCenter(page,46.23,-1.5);
});

test("la PWA hors ligne lit l'adresse et ne restitue aucun contour privé", async ({page,context}) => {
  await connect(page);
  const legend = await openTerritoryLegend(page);
  await legend.getByLabel("Masque extérieur",{exact:true}).check();
  await expect(page.locator("#map path.territoire-masque")).toBeAttached();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), {timeout:45000}).toBe(true);
  const cached = await page.evaluate(async () => {
    const entries = await Promise.all((await caches.keys()).map(async key => (await caches.open(key)).keys()));
    return entries.flat().some(request => new URL(request.url).pathname.startsWith("/api/territoires/"));
  });
  expect(cached).toBe(false);
  await page.close();
  await context.setOffline(true);
  const offline = await context.newPage();
  await offline.goto("/carte?lat=45.5&lon=4.25&zoom=10");
  await expectCenter(offline,45.5,4.25);
  await expect(offline.locator("#map path.territoire-masque")).toHaveCount(0);
  await expect(offline.locator("#toggle-map-search")).toBeDisabled();
  await capture(offline,"coordonnees-hors-ligne");
  await offline.goto("/carte");
  await expectCenter(offline,46.8,2.5);
});

test("opacités indépendantes, contours superposés et légende PWA", async ({page}) => {
  test.setTimeout(180000);
  let geometryReads = 0;
  page.on("request", request => {
    if (new URL(request.url()).searchParams.get("geometrie") === "true") geometryReads++;
  });
  await page.route("**/api/territoires/bassin?geometrie=true", route => route.fulfill({json:{
    effectif:1,features:[{type:"Feature",geometry:{type:"Polygon",coordinates:[
      [[2.23,48.13],[2.46,48.13],[2.46,48.32],[2.23,48.32],[2.23,48.13]],
    ]},properties:{}}],
  }}));
  await connect(page);
  const legend = await openTerritoryLegend(page);
  const layers = [
    ["masque", ".territoire-masque"],
    ["administratif", ".territoire-aplat-administratif"],
    ["bassin", ".territoire-aplat-bassin"],
  ];
  for (const [key,selector] of layers) {
    await legend.locator(`[data-terr-layer="${key}"] [data-terr-visible]`).check();
    await expect(page.locator(selector)).toBeAttached();
  }
  expect(geometryReads).toBe(2);
  await expect(page.locator("#map .leaflet-overlay-pane path").first()).toBeAttached({timeout:45000});

  async function setOpacity(key,value) {
    await legend.locator(`[data-terr-layer="${key}"] input[type=range]`).evaluate((slider,value) => {
      slider.value = String(value);
      slider.dispatchEvent(new Event("input",{bubbles:true}));
      slider.dispatchEvent(new Event("change",{bubbles:true}));
    },value);
    await expect(legend.locator(`[data-terr-layer="${key}"] output`)).toHaveText(value + " %");
  }

  for (const [key,selector] of layers) {
    for (const value of [0,50,100]) {
      await setOpacity(key,value);
      await expect(page.locator(selector)).toHaveAttribute("fill-opacity",String(value / 100));
    }
    await setOpacity(key,0);
  }
  for (const value of [0,50,100]) {
    for (const [key] of layers) await setOpacity(key,value);
    for (const [,selector] of layers)
      await expect(page.locator(selector)).toHaveAttribute("fill-opacity",String(value / 100));
    await capture(page,"superposition-"+value);
  }
  expect(geometryReads).toBe(2);
  for (const [key,color] of [["administratif","#c52222"],["bassin","#000"]]) {
    const outline = page.locator(".territoire-trait-"+key);
    await expect(outline).toHaveAttribute("stroke",color);
    await expect(outline).toHaveAttribute("stroke-width","3");
  }
  const order = await page.evaluate(() => {
    const map = window.qualificationMap;
    return ["tilePane","territory-mask","territory-fill","territory-outline","gemapi-surfaces","overlayPane","markerPane"]
      .map(key => Number(map.getPane(key).style.zIndex));
  });
  expect(order).toEqual([...new Set(order)].sort((a,b) => a-b));
  const zoom = await page.evaluate(() => window.qualificationMap.getZoom());
  await page.getByRole("button",{name:"Zoom in"}).click();
  await expect.poll(() => page.evaluate(() => window.qualificationMap.getZoom())).toBe(zoom+1);
  await expect(page.locator(".territoire-trait-administratif")).toBeAttached();

  await page.addInitScript(() => {
    const original = window.matchMedia.bind(window);
    window.matchMedia = query => {
      const result = original(query);
      if (query === "(display-mode: standalone)") Object.defineProperty(result,"matches",{value:true});
      return result;
    };
  });
  await page.setViewportSize({width:390,height:844});
  await page.reload();
  await expect(page.locator("#locate-map")).toBeVisible();
  await expect(page.getByRole("button",{name:"Légende",exact:true})).toBeEnabled({timeout:45000});
  await openTerritoryLegend(page);
  await expect(legend.locator("input[type=range]")).toHaveCount(3);
  for (const [key,selector] of layers) {
    await expect(legend.locator(`[data-terr-layer="${key}"] [data-terr-visible]`)).toBeChecked();
    await expect(legend.locator(`[data-terr-layer="${key}"] input[type=range]`)).toHaveValue("100");
    await expect(page.locator(selector)).toHaveAttribute("fill-opacity","1");
  }
  await expect(page.locator("[data-map-layer]")).toHaveCount(16);
  await capture(page,"legende-pwa-390");
  await page.setViewportSize({width:844,height:390});
  await expect(legend.locator("summary")).toBeVisible();
  await capture(page,"legende-pwa-844");
});
