/* Raccordement en lecture de la Carte Leaflet au modèle commun. */
(() => {
  "use strict";
  const groups = {
    "Hydrographie": ["cours_eau"],
    "Systèmes d’endiguement": ["troncons", "digues_reperes"],
    "Aménagements hydrauliques": ["ah_ouvrage", "ah_stockage", "ah_sections"],
    "Sites terrestres": ["sites_terrestres"],
    "Éléments patrimoniaux": ["vegetation", "mobilier", "cheminements"],
    "Ouvrages et équipements": ["ouvrages_hydrauliques", "ouvrages_particuliers", "equipements_mesure"],
    "Interventions": ["prestations"], "Suivi": ["desordres"],
    "Territoire": ["communes"],
  };
  const createGroups = {
    "Systèmes d’endiguement":["systemes","digues","digues_reperes","troncons"],
    "Aménagements hydrauliques":["ah","ah_ouvrage","ah_stockage","ah_sections"],
    "Hydrographie":["cours_eau"], "Sites terrestres":["sites_terrestres"],
    "Éléments patrimoniaux":["vegetation","mobilier","cheminements"],
    "Ouvrages et équipements":["ouvrages_hydrauliques","ouvrages_particuliers","equipements_mesure"],
    "Interventions":["prestations"], "Suivi":["desordres","observations","photos"],
  };
  const createLabels = {digues:"Digue (avec son repère)", ah_sections:"Section hydraulique", photos:"Photographie"};
  const lines = ["cours_eau", "ah_ouvrage", "ah_sections", "digues_reperes"];
  const polygons = ["communes", "sites_terrestres", "ah_stockage"];
  const shapes = key => lines.includes(key) ? ["LineString"] : polygons.includes(key) ? ["Polygon"] :
    ["Point", "LineString", "Polygon"];
  const category = key => ({ah_stockage:"zones-stockage", ouvrages_particuliers:"ouvrages-particuliers",
    equipements_mesure:"equipements-mesure"})[key] || key;
  const canonical = key => ({amenagements_hydrauliques:"ah", zones_stockage:"ah_stockage"})[key] || key;
  const labels = {nom:"Nom", libelle:"Libellé", designation:"Désignation", intitule:"Intitulé", insee:"Code INSEE",
    valid:"Validé", valide:"Validé", etat_reference:"État de la référence", origine_mesures:"Source des mesures",
    surface_m2:"Surface mesurée (m²)", longueur_m:"Longueur mesurée (m)", quantite:"Quantité déclarée",
    dernier_niveau_urgence_id:"Urgence de la dernière observation", derniere_observation_id:"Dernière observation",
    cree_le:"Créé le", modifie_par:"Modifié par", geometry:"Localisation", identite:"Identifiant"};
  const fieldLabel = name => labels[name] || (name[0].toUpperCase() + name.slice(1)).replace(/_/g," ").replace(/ id$/,"");
  const $ = selector => document.querySelector(selector);
  function button(text, action) {
    const node = document.createElement("button");
    node.type = "button"; node.textContent = text; node.addEventListener("click", action);
    return node;
  }

  function attach(map) {
    const main = $("main"), legend = $("#map-legend"), legendButton = $("#toggle-map-legend");
    const form = $("#map-search"), searchButton = $("#toggle-map-search");
    const results = $("#map-results"), editor = $("#editor-panel");
    const host = $("#business-editor-content"), status = $("#status");
    const layers = new Map(), catalogue = new Map(), requests = new Map();
    const hiddenTroncons = new Set(), highlight = L.layerGroup().addTo(map);
    let identity, preferenceKey, active, photoUrl, gallery = [], photoIndex, timer, ready = false;
    let selectionGeometry, selectedObject, descendants = [];
    const cancelled = () => new DOMException("Lecture annulée", "AbortError");
    const report = error => { if (identity && error.name !== "AbortError") status.textContent = error.message; };
    const perform = task => task.catch(report);
    const cancel = slot => { requests.get(slot)?.abort(); requests.delete(slot); };
    function begin(slot) {
      cancel(slot);
      const controller = new AbortController();
      requests.set(slot, controller);
      return controller.signal;
    }
    let queue = Promise.resolve();
    // Une session possède une seule connexion SQL. Annuler avant d'entrer dans la file
    // évite de saturer le verrou en envoyant simultanément toutes les couches visibles.
    function read(url, signal, binary = false) {
      const run = queue.then(async () => {
        for (const delay of [0,250,700]) {
          if (signal?.aborted) throw cancelled();
          if (delay) await new Promise(done => setTimeout(done,delay));
          try { return await fetchPrivate(url,signal,binary); }
          catch (err) { if (!err.capacity || delay === 700) throw err; }
        }
      });
      queue = run.catch(() => {});
      return run;
    }
    async function fetchPrivate(url, signal, binary) {
      const context = identity?.context;
      if (!context || signal?.aborted) throw cancelled();
      const res = await fetch(url, {signal, cache:"no-store", credentials:"same-origin",
        headers:{"X-Gemapi-Context":context}});
      if (context !== identity?.context || signal?.aborted) throw cancelled();
      if (res.status === 401 || res.status === 409) {
        dispatchEvent(new Event("gemapi:access-lost"));
        throw cancelled();
      }
      if (!res.ok) {
        const {detail} = await res.json().catch(() => ({}));
        if (signal?.aborted || context !== identity?.context) throw cancelled();
        if (res.status === 403 && detail === "Compte non autorisé dans cette instance.") {
          dispatchEvent(new Event("gemapi:access-lost"));
          throw cancelled();
        }
        const error = new Error(detail || "Lecture indisponible.");
        error.capacity = res.status === 503 && typeof detail === "string" && detail.startsWith("Capacité de connexion");
        throw error;
      }
      const data = binary ? await res.blob() : await res.json();
      if (context !== identity?.context || signal?.aborted) throw cancelled();
      return data;
    }
    function preference(key, value) {
      const name = preferenceKey;
      if (!name) return;
      try {
        const prefs = JSON.parse(localStorage.getItem(name) || "{}");
        if (value === undefined) return typeof prefs[key] === "boolean" ? prefs[key] : undefined;
        prefs[key] = value; localStorage.setItem(name, JSON.stringify(prefs));
      } catch { /* Stockage facultatif. */ }
    }
    function style(key, feature) {
      if (key === "desordres") return DisorderUrgencyStyle.pathStyle(feature);
      const palette = MapLayerControls.categoryStyle(category(key));
      const p = feature.properties;
      if (key === "ah_sections") return {color:({CONFORME:"#11824b",REFERENTIEL_MODIFIE:"#cd2828",
        COURS_EAU_NON_QUALIFIE:"#e1820f"})[p.etat_reference], weight:4};
      if (key === "digues_reperes") return {color:p.etat_referentiel === "CONFORME" ? "#1f78b4" :
        p.rive === "G" ? "#d6263a" : "#ff0000", weight:4, dashArray:p.rive === "D" ? "9 4" : null};
      return {...palette.path, fillColor:palette.fillColor, fillOpacity:key === "communes" ? 0.035 : 0.35,
        weight:key === "communes" ? 1 : 3};
    }
    function draw(key, feature, selected = false) {
      const type = feature.geometry.type.replace("Multi", "");
      const pane = selected ? "gemapi-selection" : type === "Point" ? "markerPane" :
        type === "Polygon" ? "gemapi-surfaces" : "overlayPane";
      const options = selected ? {color:"#ffab00", fillColor:"#ffcd52", weight:7, fillOpacity:0.3} : style(key,feature);
      return L.geoJSON(feature, {pane, interactive:!selected, style:options,
        pointToLayer:(f, position) => {
          if (key === "desordres" && !selected) {
            const mark = document.createElement("span");
            for (const [name,value] of Object.entries(DisorderUrgencyStyle.pointVariables(f))) mark.style.setProperty(name,value);
            return L.marker(position,{pane,icon:L.divIcon({className:"desordre-point-marker", html:mark, iconSize:[18,18], iconAnchor:[9,9]})});
          }
          return L.circleMarker(position,{...options,pane,interactive:!selected,radius:selected ? 9 : 6,fillOpacity:0.85});
        },
        onEachFeature:(f, layer) => {
          if (selected) return;
          const title = document.createElement("span");
          title.textContent = f.properties.libelle;
          layer.bindTooltip(title);
          layer.on("click", () => perform(inspect(key,f.id)));
        }});
    }
    map.createPane("gemapi-surfaces").style.zIndex = "390";
    map.createPane("gemapi-selection").style.cssText = "z-index:610;pointer-events:none";
    function paintSelection() {
      highlight.clearLayers();
      if (selectionGeometry) draw(active.famille,selectionGeometry,true).addTo(highlight);
      for (const child of descendants)
        if (!hiddenTroncons.has(child.id)) draw(child.properties.famille,child,true).addTo(highlight);
    }
    function paint(key) {
      const item = layers.get(key);
      if (!item) return;
      item.group.clearLayers();
      for (const f of item.features) {
        if (key === "troncons" && hiddenTroncons.has(f.id)) continue;
        const shape = f.geometry.type.replace("Multi","");
        if (item.formes && !item.formes.get(shape)?.checked) continue;
        draw(key,f).addTo(item.group);
      }
      paintSelection();
    }
    let communes = new Map(), pendingCommunes, communeOffset;
    const territory = $("#territoire-modal"), choices = $("#territoire-choices");
    function setSearchOpen(open, restoreFocus = false) {
      form.hidden = !open;
      searchButton.setAttribute("aria-expanded", String(open));
      if (open) form.elements.q.focus();
      else if (restoreFocus) searchButton.focus();
    }
    searchButton.addEventListener("click", () => setSearchOpen(form.hidden, true));
    document.addEventListener("pointerdown", event => {
      if (!form.hidden && territory.hidden && !form.contains(event.target) && !searchButton.contains(event.target)) {
        setSearchOpen(false);
      }
    });
    function territoryCount() {
      $("#territoire-current-state").textContent = pendingCommunes.size ? pendingCommunes.size+" commune(s) sélectionnée(s)" : "Toutes les communes";
    }
    async function communePage(offset) {
      const signal = begin("recherche-territoriale");
      if (!offset) choices.replaceChildren();
      const params = new URLSearchParams({q:$("#territoire-query").value.trim(),offset});
      const rows = await read("/api/territoire-administratif?"+params,signal);
      for (const row of rows) {
        const label = document.createElement("label"), choice = document.createElement("input");
        choice.type = "checkbox"; choice.value = row.insee; choice.checked = pendingCommunes.has(row.insee);
        choice.onchange = () => {
          if (choice.checked) pendingCommunes.set(row.insee,row.nom);
          else pendingCommunes.delete(row.insee);
          territoryCount();
        };
        label.append(choice,row.nom+" ("+row.insee+")"); choices.append(label);
      }
      communeOffset = offset + rows.length;
      $("#territoire-next").hidden = rows.length < 100;
    }
    // Conserver le menu Outils et ses points d’entrée historiques.
    const toolsMenu = $(".tools-menu");
    const toolsToggle = toolsMenu.querySelector("#toggle-tools-menu");
    const toolsList = toolsMenu.querySelector("#tools-menu-list");
    for (const action of toolsList.querySelectorAll("[data-tool-action]")) {
      if (action.dataset.toolAction === "territoire-administratif") action.onclick = () => { openTools(false); openTerritory(); };
      else if (action.dataset.toolAction === "offline-consultation") {action.onclick=()=>{openTools(false);window.FieldTerrain?.show();};}
      else if (action.dataset.toolAction === "disorder-catalogue") {
        DisorderReports.createCatalogueController({button:action,status,fetchImpl:BaseAccess.request,
          getScope:() => selectedObject,
          getContext:() => identity?.context,onInvoke:() => openTools(false)});
      }
      else action.remove();
    }

    const createMenu=$(".create-menu"), createList=createMenu.querySelector("[role=menu]");
    const createToggle=createMenu.querySelector("#toggle-create-menu");
    function openCreate(open) {createList.hidden=!open;createToggle.setAttribute("aria-expanded",String(open)); AppHeaderController.positionMenus();}
    createList.replaceChildren();
    createToggle.onclick=()=>openCreate(createList.hidden);
    document.addEventListener("click",e=>{if(!createMenu.contains(e.target))openCreate(false);});
    document.addEventListener("keydown",e=>{if(e.key==="Escape" && !createList.hidden){openCreate(false);createToggle.focus();}});

    function setPrivateTools(enabled) {
      for (const action of toolsList.querySelectorAll("[data-tool-action]"))
        action.disabled = !enabled && action.dataset.toolAction !== "offline-consultation";
    }
    setPrivateTools(false);
    function openTools(open) {
      toolsList.hidden = !open; toolsToggle.setAttribute("aria-expanded",String(open)); AppHeaderController.positionMenus();
    }
    toolsToggle.onclick = () => openTools(toolsList.hidden);
    document.addEventListener("click",event => { if (!toolsMenu.contains(event.target)) openTools(false); });
    document.addEventListener("keydown",event => {
      if (event.key !== "Escape") return;
      if (!$("#photo-lightbox").hidden) closePhoto();
      else if (!territory.hidden) closeTerritory();
      else if (!toolsList.hidden) { openTools(false); toolsToggle.focus(); }
      else if (!form.hidden) { event.preventDefault(); setSearchOpen(false, true); }
      else if (!legend.hidden) setLegend(false);
    });
    const ensemble = $("#territoire-ensemble"), bilan = $("#territoire-bilan");
    const file = $("#territoire-fichier"), importer = $("#territoire-remplacer");
    let territoryState, territoryGeneration = 0;
    const overlays = new Map();
    const contourColors = {communes:"#686868", administratif:"#326c40", bassin:"#276a9c"};
    function updateImportControls() {
      importer.disabled = !territoryState?.modifiable || !file.files.length;
      $("#territoire-localiser").disabled = !territoryState?.effectif;
      $("#territoire-masquer").hidden = !overlays.has(ensemble.value);
    }
    async function territoryStateForSelection() {
      const generation = ++territoryGeneration;
      const key = ensemble.value;
      territoryState = null;
      file.value = ""; $("#territoire-couche").value = "";
      $("#territoire-import").hidden = true;
      $("#territoire-filtre").hidden = key !== "communes";
      bilan.textContent = "Chargement…"; updateImportControls();
      try {
        const current = await read("/api/territoires/"+key, begin("etat-territoire"));
        if (generation !== territoryGeneration) return;
        territoryState = current;
        bilan.textContent = current.effectif+" entité(s) installée(s).";
        $("#territoire-import").hidden = !current.modifiable;
        updateImportControls();
      } catch (e) { if (generation === territoryGeneration) bilan.textContent = e.message; }
    }
    ensemble.onchange = territoryStateForSelection;
    file.onchange = updateImportControls;
    function hideOverlay(key) {
      if (overlays.has(key)) map.removeLayer(overlays.get(key));
      overlays.delete(key); updateImportControls();
    }
    $("#territoire-masquer").onclick = () => hideOverlay(ensemble.value);
    $("#territoire-localiser").onclick = async () => {
      const generation = territoryGeneration, key = ensemble.value;
      try {
        bilan.textContent = "Chargement des géométries…";
        const data = await read("/api/territoires/"+key+"?geometrie=true", begin("affichage-territoire"));
        if (generation !== territoryGeneration) return;
        hideOverlay(key);
        const layer = L.geoJSON({type:"FeatureCollection",features:data.features}, {interactive:false, style:{color:contourColors[key], fillOpacity:0.09}});
        if (layer.getBounds().isValid()) {
          overlays.set(key,layer.addTo(map)); map.fitBounds(layer.getBounds(),{padding:[24,24]});
          closeTerritory();
        }
      } catch (e) { if (generation === territoryGeneration) bilan.textContent=e.message; }
    };
    importer.onclick = async () => {
      const selected = file.files[0], key = ensemble.value, generation = territoryGeneration;
      if (!territoryState?.modifiable || !selected) return;
      if (selected.size > 25*1024*1024) { bilan.textContent="Le fichier dépasse 25 Mio."; return; }
      if (territoryState.effectif && !confirm("Remplacer les données de cet ensemble géographique ?")) return;
      importer.disabled = true;
      bilan.textContent = "Import en cours…";
      const params = new URLSearchParams({fichier:selected.name});
      if ($("#territoire-couche").value.trim()) params.set("couche",$("#territoire-couche").value.trim());
      try {
        const result = await GemapiEditing.send("/api/territoires/"+key+"?"+params, {
          method:"POST", body:selected, headers:{"If-Match":territoryState.revision,"Content-Type":"application/octet-stream"}
        });
        if (generation !== territoryGeneration) return;
        territoryState=result; hideOverlay(key);
        bilan.textContent=result.couche+" • "+result.effectif+" entité(s) installée(s), "+result.precedent+" auparavant.";
        if (key === "communes") {
          communes.clear(); pendingCommunes.clear(); $("#open-map-territory").textContent="Toutes les communes";
          territoireRefresh();
        }
        file.value="";
      } catch (e) {
        if (generation === territoryGeneration) bilan.textContent=e.message;
      } finally { if (generation === territoryGeneration) updateImportControls(); }
    };
    function territoireRefresh() {
      territoryCount(); perform(communePage(0)); refresh();
      if (!form.hidden) perform(search());
    }
    function openTerritory() {
      pendingCommunes = new Map(communes); ensemble.value="communes"; territory.hidden = false; territoryStateForSelection();
      $("#territoire-query").value = ""; $("#territoire-query").focus(); territoryCount(); perform(communePage(0));
    }
    function closeTerritory() {
      territoryGeneration++; territoryState=null; file.value=""; bilan.textContent="";
      cancel("etat-territoire"); cancel("affichage-territoire"); cancel("recherche-territoriale"); territory.hidden = true; choices.replaceChildren(); $("#territoire-current-state").textContent = "";
    }
    $("#open-map-territory").onclick = openTerritory;
    $("#close-territoire-modal").onclick = $("#cancel-territoire-modal").onclick = closeTerritory;
    $("#territoire-query").oninput = () => perform(communePage(0));
    $("#territoire-next").onclick = () => perform(communePage(communeOffset));
    $("#clear-territoire").onclick = () => {
      pendingCommunes.clear(); choices.querySelectorAll("input").forEach(input => { input.checked = false; }); territoryCount();
    };
    $("#territoire-form").onsubmit = event => {
      event.preventDefault();
      if (ensemble.value !== "communes" || event.submitter !== $("#submit-territoire")) return;
      if (pendingCommunes.size > 100) { $("#territoire-current-state").textContent = "Sélectionnez au plus 100 communes."; return; }
      communes = pendingCommunes;
      $("#open-map-territory").textContent = communes.size ? [...communes.values()].join(", ") : "Toutes les communes";
      closeTerritory(); refresh(); perform(search());
    };
    function filters() {
      const params = new URLSearchParams();
      for (const code of communes.keys()) params.append("commune",code);
      if (form.elements.archives.checked) params.set("archives","true");
      return params;
    }
    async function loadLayer(key) {
      const item = layers.get(key);
      const signal = begin(key);
      if (!ready || !item?.toggle.checked) return;
      const b = map.getBounds();
      const box = [Math.max(-180,b.getWest()),Math.max(-89,b.getSouth()),Math.min(180,b.getEast()),Math.min(89,b.getNorth())];
      const params = filters();
      const data = [];
      try {
        if (box[0] < box[2] && box[1] < box[3]) {
          params.set("bbox",box.join(","));
          let cursor;
          do {
            if (cursor) params.set("curseur",cursor);
            const page = await read(item.spec.couche+"?"+params,signal);
            data.push(...page.features); cursor = page.suite;
            if (cursor && data.length >= 2000) throw new Error(item.spec.titre+" · Rapprochez la carte pour afficher cette couche.");
          } while (cursor);
        }
        if (signal.aborted) return;
        item.features = data; paint(key);
      } catch (error) {
        if (!signal.aborted) { item.features = []; paint(key); report(error); }
      }
    }
    let viewportVersion = 0;
    function refresh() {
      const version = ++viewportVersion;
      map.getContainer().setAttribute("aria-busy",String(ready));
      clearTimeout(timer);
      for (const key of layers.keys()) cancel(key);
      timer = setTimeout(async () => {
        // Laisser les interactions utilisateur passer entre deux couches de fond.
        for (const [key,item] of layers) {
          if (!ready || version !== viewportVersion) return;
          if (item.toggle.checked) await loadLayer(key);
        }
        if (version === viewportVersion) map.getContainer().setAttribute("aria-busy","false");
      },90);
    }
    map.on("movestart", () => { viewportVersion++; for (const key of layers.keys()) cancel(key); });
    function syncUrl() {
      if (!ready || !identity) return;
      let mode = "position";
      try { mode = localStorage.getItem("gemapi:base:vues:"+encodeURIComponent(identity.login)+":url") || mode; } catch {}
      const center = map.getCenter();
      const url = EntityNavigation.automaticUrl(location.href,{view:"map",mode,
        position:{lat:center.lat,lon:center.lng,zoom:map.getZoom()},
        selected:active && {entityClass:active.famille,id:active.id}});
      history.replaceState(history.state,"",url);
    }
    addEventListener("storage", event => {
      if (identity && event.key === "gemapi:base:vues:"+encodeURIComponent(identity.login)+":url") syncUrl();
    });
    map.on("moveend",() => { refresh(); syncUrl(); });
    $(".view-switcher").addEventListener("click",event => {
      if (!identity || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      let newTab = true;
      try { newTab = localStorage.getItem("digues-app:interface-open-new-tab-enabled") !== "false"; } catch {}
      const target = new URL("/base",location.origin);
      if (selectedObject && HeritageSelectionSync.readPreference()) {
        target.searchParams.set("entity",selectedObject.resource);
        target.searchParams.set("id",selectedObject.item.id);
      }
      event.preventDefault();
      if (newTab) window.open(target.href,"gemapi-base")?.focus();
      else location.assign(target.href);
    });
    function fit(box) {
      if (box) map.fitBounds([[box[1],box[0]],[box[3],box[2]]],{padding:[25,25],maxZoom:17,animate:false});
    }
    async function zoom(key,id) {
      const response = await read("/api/consultation/"+key+"/"+id+"/emprise",begin("zoom"));
      if (response.bbox) fit(response.bbox);
      else status.textContent = "Cet objet ne porte pas de géométrie. Consultez ses rattachements.";
    }
    const heritage = HeritagePanel.createController({
      fetchJson:url => read(url,begin("arbre")), hiddenTronconIds:hiddenTroncons,
      canZoom:() => Boolean(identity),
      onZoom:(kind,item,ids,resource) => perform(zoom(canonical(resource),item.id)),
      onVisibilityChange:(_ids, selection, {origin}) => {
        paint("troncons");
        if (origin === "user" && HeritageSelectionSync.readPreference())
          window.InterPageBus?.publish(HeritageSelectionSync.EVENT_TYPE, selection);
      },
      onSelection:({item,resource}) => inspect(canonical(resource),item.id),
      onDataChange:() => { if (selectedObject) heritage.focusResource(selectedObject.resource,selectedObject.item.id); },
    });
    function setTree(open) {
      heritage.setOpen(open); main.classList.toggle("heritage-open",open);
      setTimeout(() => map.invalidateSize(),250);
    }
    heritage.toggleButton.addEventListener("click", () => setTree(heritage.toggleButton.getAttribute("aria-expanded") !== "true"));
    heritage.closeButton.addEventListener("click", () => setTree(false));
    function setLegend(open) {
      legend.hidden = !open; legendButton.setAttribute("aria-expanded",String(open));
    }
    legendButton.addEventListener("click", () => setLegend(legend.hidden));
    const legendHost = $("#legend-business-layers"), tronconLabel = $('[data-legend-category="troncons"]');
    const disorderBlock = $(".legend-disorders-group");
    function buildLegend() {
      for (const node of legendHost.querySelectorAll(":scope > details")) node.remove();
      for (const [title,keys] of Object.entries(groups)) {
        const section = document.createElement("details"), heading = document.createElement("summary");
        section.open = true; heading.textContent = title; section.append(heading); legendHost.append(section);
        for (const key of keys) {
          const spec = catalogue.get(key), checked = preference(key) ?? spec.initial;
          const group = L.layerGroup();
          let toggle;
          if (key === "desordres" || key === "troncons") {
            const row = key === "desordres" ? disorderBlock : tronconLabel;
            section.append(row); toggle = row.querySelector("input"); toggle.checked = checked;
          } else {
            ({toggle} = MapLayerControls.createBusinessLayerToggle({map,layer:group,label:spec.titre,
              geometryTypes:shapes(key),category:category(key),symbolClass:"",checked,container:section}));
          }
          toggle.dataset.mapLayer = key;
          toggle.onchange = () => {
            preference(key,toggle.checked);
            if (toggle.checked) group.addTo(map);
            else { map.removeLayer(group); layers.get(key).features = []; paint(key); }
            void loadLayer(key);
          };
          if (checked) group.addTo(map);
          layers.set(key,{spec,group,toggle,features:[]});
          if (key === "prestations") {
            const detail = document.createElement("details"), summary = document.createElement("summary");
            summary.textContent = "Formes et statuts"; detail.append(summary); section.append(detail);
            const choices = new Map(); layers.get(key).formes = choices;
            for (const [type,title] of [["Point","Ponctuelles"],["LineString","Linéaires"],["Polygon","Surfaciques"]]) {
              const label = document.createElement("label"), choice = document.createElement("input");
              choice.type = "checkbox"; choice.checked = preference(key+"."+type) ?? true;
              choice.onchange = () => { preference(key+"."+type,choice.checked); paint(key); };
              label.append(choice,title); detail.append(label); choices.set(type,choice);
            }
            const scale = document.createElement("small");
            scale.textContent = "Planifié · En cours · Terminé · Annulé";
            scale.className = "prestation-status-key"; detail.append(scale);
          }
        }
      }
    }
    function closePhoto() {
      cancel("photo"); $("#photo-lightbox").hidden = true;
      $("#lightbox-image").removeAttribute("src");
      $("#lightbox-title").textContent = ""; $("#lightbox-caption").textContent = "";
      if (photoUrl) URL.revokeObjectURL(photoUrl);
      photoUrl = null;
    }
    async function showPhoto(index) {
      closePhoto(); photoIndex = index;
      const item = gallery[index]; if (!item) return;
      $("#photo-lightbox").hidden = false; $("#lightbox-title").textContent = item.libelle;
      $("#lightbox-image").hidden = true; $("#lightbox-unavailable").hidden = true;
      $("#previous-photo").hidden = index === 0; $("#next-photo").hidden = index+1 >= gallery.length;
      const signal = begin("photo");
      try {
        const blob = await read(item.media || "/api/photos/"+item.id+"/content",signal,true);
        photoUrl = URL.createObjectURL(blob); const image = $("#lightbox-image");
        image.src = photoUrl; image.alt = item.libelle; image.hidden = false;
      } catch (err) { if (!signal.aborted) { $("#lightbox-unavailable").hidden = false; report(err); } }
    }
    $("#close-lightbox").onclick = closePhoto;
    $("#previous-photo").onclick = () => void showPhoto(photoIndex-1);
    $("#next-photo").onclick = () => void showPhoto(photoIndex+1);
    const formEditor=MapEditing.mount({map,host,panel:editor,
      onReturn:(key,id)=>{closeDetail();if(id)perform(inspect(key,id));},
      onSave:(key,id)=>{
        closeDetail();refresh();if(!heritage.panel.hidden)perform(heritage.reload());
        window.InterPageBus?.publish("edition-validee",{famille:key,id});
        if(id)perform(inspect(key,id));
      }});
    function closeDetail(force=false) {
      if (!formEditor.discard(force===true)) return false;
      closePhoto(); gallery = []; active = null; selectionGeometry = null; descendants = [];
      cancel("detail"); cancel("zoom"); highlight.clearLayers(); host.replaceChildren(); host.hidden = editor.hidden = true;
      main.classList.remove("editor-open"); map.invalidateSize(); syncUrl(); return true;
    }
    function publishSelection() {
      if (selectedObject && HeritageSelectionSync.readPreference())
        window.InterPageBus?.publish("map-selection", {famille:selectedObject.resource,
          id:selectedObject.item.id,libelle:selectedObject.item.libelle});
    }
    async function inspect(key,id,{focusDetail = false, announce = true} = {}) {
      if (!catalogue.has(key)) return false;
      if (!closeDetail()) return false; const signal = begin("detail");
      const data = await read(catalogue.get(key).fiche+encodeURIComponent(id),signal);
      active = data; selectedObject = {resource:key,item:{id,libelle:data.libelle}}; syncUrl();
      if (status) status.textContent = "";
      selectionGeometry = data.geometry && {type:"Feature", geometry:data.geometry,properties:{}};
      const values = {identite:data.id,...data.champs, geometry:({aucune:"Sans géométrie",propre:"Géométrie propre",
        rattachement:"Géométrie du rattachement",référence:"Géométrie de référence"})[data.origine]};
      const fields = {};
      for (const name of Object.keys(values)) {
        if (/^photo_[12]_presente$/.test(name) || (name.endsWith("_id") && name.slice(0,-3) in values)) continue;
        const section = name === "geometry" ? "geometry" : ["identite","nom","designation","libelle","intitule"].includes(name)
          ? "identification" : name.endsWith("_id") ? "classification" : "characteristics";
        (fields[section] ||= []).push({name,kind:"output",label:fieldLabel(name)});
      }
      const view = EntityFormView.create({descriptor:{family:key,fields},id:"map-read-detail",submitAction:false,
        onClose:closeDetail,onCancel:closeDetail});
      view.sync({mode:"read",objectId:id}); view.setSubject({objectName:data.libelle});
      for (const [name,control] of view.controls) control.textContent = typeof values[name] === "boolean" ? (values[name] ? "Oui" : "Non") : values[name] ?? "Non renseigné";
      host.replaceChildren(view.element); host.hidden = editor.hidden = false; main.classList.add("editor-open");
      if (focusDetail) view.element.querySelector("[data-role=close]")?.focus({preventScroll:true});
      map.invalidateSize(); paintSelection(); if (announce) publishSelection();
      if (data.localisable)
        view.extensions.append(button(data.geometry ? "Localiser" : "Localiser les descendants",() => perform(zoom(key,id))));
      if (GemapiEditing.capabilities.get(key)?.edition)
        view.extensions.prepend(button("Modifier",()=>perform(formEditor.open(key,id))));
      if (key === "photos") {
        gallery.push(data); view.extensions.append(button("Voir la photographie",() => void showPhoto(0)));
      }
      if (key === "prestations") {
        for (const slot of [1,2]) {
          if (!data.champs["photo_"+slot+"_presente"]) continue;
          const title = data.champs["photo_"+slot+"_commentaire"] || "Photographie "+slot;
          const index = gallery.push({libelle:title,media:"/api/consultation/prestations/"+id+"/photos/"+slot})-1;
          view.extensions.append(button("Voir la photographie "+slot,() => void showPhoto(index)));
        }
      }
      const objectLink = row => button(catalogue.get(row.famille).titre+" · "+row.libelle,
        () => perform(inspect(row.famille,row.id)));
      if (data.parent) {
        const parentHeading = document.createElement("h3"); parentHeading.textContent = "Rattachement";
        view.extensions.append(parentHeading,objectLink(data.parent));
        if (!data.geometry) view.extensions.append(button("Localiser le rattachement", () =>
          perform(zoom(data.parent.famille,data.parent.id))));
      }
      const heading = document.createElement("h3");
      heading.textContent = data.parent ? "Autres objets liés" : "Objets liés";
      view.extensions.append(heading);
      async function relations(offset) {
        const page = await read("/api/consultation/"+key+"/"+id+"/relations?offset="+offset,signal);
        const items = page.items.filter(row => row.famille !== data.parent?.famille || row.id !== data.parent?.id);
        if (!items.length && !offset && page.suite === null)
          heading.textContent = data.parent ? "Aucun autre objet lié" : "Aucun objet lié";
        for (const row of items) {
          const line = document.createElement("div"); line.className = "map-read-relation";
          line.append(objectLink(row));
          if (!data.geometry && (row.liens.includes("Parent direct") || row.liens.includes("Association explicite")))
            line.append(button("Localiser le rattachement",() => perform(zoom(row.famille,row.id))));
          if (row.famille === "photos") {
            const index = gallery.push(row)-1; line.append(button("Voir la photographie",() => void showPhoto(index)));
          }
          view.extensions.append(line);
        }
        paintSelection();
        if (page.suite !== null) {
          const more = button("Autres objets liés",() => { more.remove(); perform(relations(page.suite)); });
          view.extensions.append(more);
        }
      }
      await relations(0);
      if (["systemes","digues","ah"].includes(key)) {
        descendants = (await read("/api/consultation/"+key+"/"+id+"/descendants",signal)).features;
        paintSelection();
      }
      heritage.focusResource(key,id);
    }
    async function search(offset = 0) {
      const params = filters(); params.set("q",form.elements.q.value.trim()); params.set("offset",offset);
      if (form.elements.family.value) params.set("famille",form.elements.family.value);
      if (!offset) results.replaceChildren();
      const page = await read("/api/consultation/recherche?"+params,begin("recherche"));
      if (!page.items.length && !offset) results.textContent = "Aucun résultat.";
      for (const row of page.items) {
        results.append(button(catalogue.get(row.famille).titre+" · "+row.libelle,() => {
          setSearchOpen(false, true);
          perform(inspect(row.famille,row.id,{focusDetail:true}));
        }));
      }
      if (page.suite !== null) {
        const more = button("Résultats suivants",() => { more.remove(); perform(search(page.suite)); }); results.append(more);
      }
    }
    form.onsubmit = event => { event.preventDefault(); perform(search()); };
    form.elements.archives.onchange = () => { refresh(); perform(search()); };
    function reset() {
      selectedObject = null; BaseAccess.reset(null);
      ready = false; viewportVersion++; clearTimeout(timer); identity = null; preferenceKey = null; queue = Promise.resolve();
      map.getContainer().setAttribute("aria-busy","false");
      for (const slot of requests.keys()) cancel(slot);
      closeDetail(true); createList.replaceChildren(); createToggle.disabled=true; openCreate(false); setTree(false); heritage.reset(); setLegend(false);
      setSearchOpen(false); searchButton.disabled = true;
      setPrivateTools(false); heritage.toggleButton.disabled = legendButton.disabled = true;
      for (const item of layers.values()) { item.group.clearLayers(); map.removeLayer(item.group); }
      for (const key of overlays.keys()) hideOverlay(key);
      layers.clear(); catalogue.clear(); results.replaceChildren(); form.reset();
      form.elements.family.options.length = 1; communes.clear(); pendingCommunes?.clear(); closeTerritory();
      $("#territoire-query").value = ""; $("#open-map-territory").textContent = "Toutes les communes";
      if (status) status.textContent = "";
    }
    async function start(account) {
      reset(); if (!account) return;
      identity = account; BaseAccess.reset(account); map.getContainer().setAttribute("aria-busy","true");
      const signal = begin("démarrage");
      if (crypto.subtle) {
        const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(location.origin + "/" + account.login));
        if (signal.aborted) return;
        preferenceKey = "gemapi:carte:couches:" + [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2,"0")).join("");
      }
      const items = await read("/api/consultation/catalogue-carte",signal);
      for (const spec of items) {
        catalogue.set(spec.famille,spec); form.elements.family.add(new Option(spec.titre,spec.famille));
      }
      const permissions=await GemapiEditing.permissions();
      if (signal.aborted) return;
      createList.replaceChildren();
      for (const [label, keys] of Object.entries(createGroups)) {
        const permitted = keys.filter(key => permissions.get(key)?.creation);
        if (!permitted.length) continue;
        const group = document.createElement("details");
        const summary = document.createElement("summary");
        summary.textContent = label;
        group.append(summary);
        for (const key of permitted) {
          const label = createLabels[key] || EntityFormView.familyLabel(key) || catalogue.get(key).titre;
          const entry = button(label, () => {
            openCreate(false);
            if (closeDetail()) perform(formEditor.open(key));
          });
          entry.dataset.createType = key;
          entry.setAttribute("role","menuitem");
          group.append(entry);
        }
        createList.append(group);
      }
      createToggle.disabled=!createList.children.length;
      window.InterPageBus?.subscribe("edition-validee",item=>{
        refresh();if(!heritage.panel.hidden)perform(heritage.reload());
        if(active?.id===item?.id && !host.querySelector("#terrain-edition"))perform(inspect(item.famille,item.id));
      });
      buildLegend(); legendButton.disabled = heritage.toggleButton.disabled = searchButton.disabled = false; setPrivateTools(true);
      window.InterPageBus?.subscribe("request-selection",publishSelection);
      window.InterPageBus?.subscribe("base-selection",item => {
        if (HeritageSelectionSync.readPreference() && catalogue.has(item?.famille)
            && (active?.id !== item.id || active.famille !== item.famille) && !host.querySelector("#terrain-edition"))
          perform(inspect(item.famille,item.id,{announce:false}));
      });
      window.InterPageBus?.subscribe(HeritageSelectionSync.EVENT_TYPE, selection => {
        if (HeritageSelectionSync.readPreference()) perform(heritage.applySelection(selection));
      });
      window.InterPageBus?.subscribe("locate-selection", item => {
        if (catalogue.has(item?.famille)) perform(zoom(item.famille,item.id));
      });
      const link = new URLSearchParams(location.search);
      const position = ["lat","lon","zoom"].map(key => link.has(key) && link.get(key) !== "" ? Number(link.get(key)) : NaN);
      try {
        if (position.every(Number.isFinite) && Math.abs(position[0]) <= 90 && Math.abs(position[1]) <= 180
            && Number.isInteger(position[2]) && position[2] >= 0 && position[2] <= map.getMaxZoom())
          map.setView(position.slice(0,2),position[2]);
        else fit((await read("/api/consultation/emprise-initiale",signal)).bbox);
      }
      catch (err) { if (signal.aborted) return; report(err); }
      ready = true; refresh(); syncUrl();
      if(await formEditor.resume()) return;
      const family = canonical(link.get("entity")), id = link.get("id");
      if (catalogue.has(family) && /^[0-9a-f-]{36}$/i.test(id || "")) {
        await inspect(family,id); await zoom(family,id);
      }

    }
    window.FieldTerrain?.mount(map,()=>active && {famille:active.famille,id:active.id},()=>{
      refresh();
      if (!heritage.panel.hidden) perform(heritage.reload());
      if (active && !host.querySelector("#terrain-edition")) perform(inspect(active.famille,active.id));
    });
    addEventListener("gemapi:session",event => perform(start(event.detail)));
  }
  window.MapConsultation = {attach};
})();
