/* Consultation Base : constructeur, navigation centrale, patrimoine et fiches desktop. */
(() => {
  "use strict";
  const $ = selector => document.querySelector(selector);
  const main = $("main"), workspace = $("#app-workspace");
  const statistics = $("#data-statistics-view"), detailPanel = $("#data-entity-detail");
  const statsButton = $("#show-statistics"), viewsButton = $("#toggle-views");
  const toolsButton = $("#toggle-tools-menu"), toolsMenu = $("#tools-menu-list");
  const status = $("#status"), selectionSync = $("#sync-heritage-selection");
  const privateControls = [$("#show-statistics"),$("#toggle-views"),$("#toggle-tools-menu"),$("#toggle-heritage"),$("#toggle-help"),$("#url-content-mode")];
  const definitions = Object.create(null);
  function loadSetting(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function saveSetting(key,value) {
    try { localStorage.setItem(key,value); } catch { /* Session courante en mémoire. */ }
  }
  let account, preferenceKey, central = "statistics", scope, selected, remoteSelection, focusedRow;
  const {request,json} = BaseAccess;
  const followup = BaseFollowup.create({request,json});
  const prefs = {
    load() { try { return JSON.parse(localStorage.getItem(preferenceKey) || "null"); } catch { return null; } },
    save(p) { try { if (preferenceKey) localStorage.setItem(preferenceKey,JSON.stringify(p)); } catch {} },
  };
  const exports = [DataGeoPackage.createController({button:$("#data-view-export-gpkg"),status:$("#data-view-export-status"),fetchImpl:request}),
    DataGeoPackage.createCsvController({button:$("#data-view-export-csv"),status:$("#data-view-export-status"),fetchImpl:request})];
  const builder = DataViewBuilder.createController({
    fetchJson:json, preference:prefs, onDatasetChange:data => exports.forEach(e => e.setDataset(data)),
    onOpenEntity:(key,id,_entities,row) => { focusedRow = row || id; void detail.open(key,id); },
  });
  const canonical = k => ({amenagements_hydrauliques:"ah",zones_stockage:"ah_stockage"})[k] || k;
  const geo = {aucune:"Sans localisation", propre:"Géométrie propre", référence:"Géométrie de référence", rattachement:"Géométrie du rattachement"};
  function objectUrl(key,id) { return EntityNavigation.mapUrl(key,id); }
  function locate(key,id) {
    const url = objectUrl(key,id);
    if ($("#open-interface-in-new-tab").checked) window.open(url,"gemapi-carte")?.focus();
    else {
      history.replaceState({...history.state,baseReturn:{context:account.context,key:selected?.key,id:selected?.id,row:focusedRow,view:builder.snapshot()}}, "");
      location.assign(url);
    }
    return true;
  }
  async function read(key,id) {
    const def = definitions[key];
    const data = await json(def.fiche + encodeURIComponent(id));
    const links = await json(`/api/consultation/${key}/${id}/relations`);
    const values = {...data.champs, id, localisation:geo[data.origine]};
    const fields = [];
    const captions = {cree_le:"Créé le",date_modification:"Dernière modification",modifie_par:"Modifié par",
      localisation:"Localisation",id:"Identifiant",urgence_recente:"Urgence récente",origine_mesures:"Origine des mesures"};
    const legacy = BaseDetailRegistry.definitions[key]?.fields || [];
    for (const [name,value] of Object.entries(values)) {
      if (value == null || value === "" || /^photo_[12]_presente$/.test(name) || ["id_cible", "famille_cible"].includes(name) ||
          (name.endsWith("_id") && links.items.some(link => link.id === value)) ||
          (name.endsWith("_id") && values[name.slice(0,-3)] != null)) continue;
      const known = legacy.find(f => f.key === name);
      const section = ["version","cree_le","modifie_par","date_modification","id"].includes(name) ? "technical"
        : name === "localisation" ? "geometry" : ["designation","intitule","nom","libelle"].includes(name)
        ? "identification" : "characteristics";
      fields.push({key:name,section,label:BaseDetailView.fieldLabel(name,captions[name] || def.labels?.[name] || known?.label),
        format:typeof value === "boolean" ? "boolean" : name.startsWith("date_") ? "date" :
          typeof value === "number" ? "number" : "text", reference:name.endsWith("_id")});
    }
    return {resource:key,id, definition:def,payload:data,values,fields,links,relations:{},errors:[],
      title:data.libelle,subtitle:def.group || "Consultation",map:data.localisable};
  }
  function extensions(view,item,navigate,isCurrent,createRelated) {
    const {resource:key,id} = item;
    followup.open({view,item,navigate,isCurrent,createRelated,
      canCreate:key => Boolean(GemapiEditing.capabilities.get(key)?.creation),
      canEdit:key => Boolean(GemapiEditing.capabilities.get(key)?.edition),
      editRelated:async (key,id) => { if (await navigate(key,id)) await detail.startEditing(); }});
    function append(page) {
      for (const row of page.items) {
        if ((item.definition.observationParent && row.famille === "observations" && row.liens.includes("Enfant direct")) ||
            (key === "observations" && row.famille === "photos")) continue;
        const block = view.slot(row.liens.join("-"),row.liens.join(" · "));
        const entry = view.node("div","base-relation");
        entry.append(view.button(definitions[row.famille].label+" · "+row.libelle,() => navigate(row.famille,row.id)));
        if (!item.map && (row.liens.includes("Parent direct") || row.liens.includes("Association explicite")))
          entry.append(view.button("Localiser le rattachement",() => locate(row.famille,row.id)));
        block.append(entry);
      }
      if (page.suite != null) {
        const button = view.button("Afficher la suite",async () => {
          button.disabled = true;
          try {
            const next = await json(`/api/consultation/${key}/${id}/relations?offset=${page.suite}`);
            if (isCurrent()) { button.remove(); append(next); }
          } catch (e) { if (isCurrent()) { view.error.textContent=e.message; button.disabled=false; } }
        });
        view.extensions.append(button);
      }
    }
    append(item.links);
    if (key === "desordres") {
      const block = view.slot("reports","Documents"), button = view.button("Fiche PDF",() => {});
      block.append(button);
      DisorderReports.createDisorderPdfController({button,status:view.status,getDisorderId:() => id,fetchImpl:request});
    }
  }
  function setMode(mode) {
    central = mode; main.dataset.centralView = mode;
    statistics.hidden = mode !== "statistics"; detailPanel.hidden = mode !== "detail";
    builder.setOpen(mode === "views");
    viewsButton.setAttribute("aria-expanded",String(mode === "views"));
    statsButton.setAttribute("aria-expanded",String(mode === "statistics"));
  }
  function syncUrl() {
    if (!account) return;
    const mode = $("#url-content-mode").value;
    const current = EntityNavigation.automaticUrl(location.href,{view:"data",mode,selected:selected && {entityClass:selected.key,id:selected.id}});
    history.replaceState(history.state,"",current);
  }
  const detail = BaseDetailController.createController({
    definitions, readOnly:true, createEditor:BaseEditing.create,
    canEditResource:key=>Boolean(GemapiEditing.capabilities.get(key)?.edition),
    onMutationConfirmed:item=>{
      if (central==="views") void builder.refresh();
      if (!heritage.panel.hidden) void heritage.reload();
      void refreshStatistics();
      window.InterPageBus?.publish("edition-validee",item);
    },
    repository:{read}, readExtensions:extensions, onLocate:locate,
    getSource:() => central, onShow:() => { followup.clear(); setMode("detail"); },
    onReady:({entityClass:key,entityId:id}) => {
      selected = {key,id};
      scope = {resource:key,item:{id}};
      heritage.focusResource(key,id);
      syncUrl();
      const received = remoteSelection?.famille === key && remoteSelection.id === id;
      if (selectionSync.checked && !received) window.InterPageBus?.publish("base-selection",{famille:key,id});
    },
    onClose:({source}) => { followup.clear(); selected = null; syncUrl(); setMode(source);
      if (focusedRow) workspace.querySelector(`button[data-entity-id="${CSS.escape(focusedRow)}"]`)?.focus(); },
  });
  const heritage = HeritagePanel.createController({
    onDataChange:() => { if (selected) heritage.focusResource(selected.key,selected.id); },
    fetchJson:json, canZoom:() => Boolean(account), onZoom:(_kind,item,_ids,key) => locate(canonical(key),item.id),
    onSelection:async (s,{origin}) => {
      if (origin !== "restore") return detail.open(canonical(s.resource),s.item.id);
      if (!selected) scope = s;
      return true;
    },
    onVisibilityChange:(ids,s,{origin}) => {
      builder.setHiddenTronconIds(ids);
      if (origin === "user" && selectionSync.checked) window.InterPageBus?.publish(HeritageSelectionSync.EVENT_TYPE,s);
    },
  });
  const navigation = TopNavigation.createController({entries:{
    heritage:{panel:heritage.panel,toggleButton:heritage.toggleButton,closeButton:heritage.closeButton,setOpen:heritage.setOpen},
    tools:{toggleButton:toolsButton,setOpen:open => { toolsMenu.hidden = !open; toolsButton.setAttribute("aria-expanded",String(open)); AppHeaderController.positionMenus(); }},
  },onChange:(state,mode) => {main.dataset.layout=mode; main.classList.toggle("heritage-open",state.heritage);}});
  new ResizeObserver(() => navigation.setLayout(workspace.clientWidth,innerHeight)).observe(workspace);
  DisorderReports.createCatalogueController({button:$('[data-tool-action=disorder-catalogue]'),status,
    getScope:() => selected ? {resource:selected.key,item:selected} : scope, getContext:() => account?.context,fetchImpl:request,onInvoke:() => navigation.close("tools")});
  function openMode(mode) { if (central === "detail" && !detail.close()) return; setMode(mode); }
  statsButton.onclick = () => openMode("statistics");
  viewsButton.onclick = () => openMode(central === "views" ? "statistics" : "views");
  $("#toggle-queries").disabled = true; $("#toggle-queries").title = "Qualification SQL à venir";
  $('[data-tool-action=offline-consultation]').hidden = true;
  const newTab = $("#open-interface-in-new-tab"), urlMode = $("#url-content-mode");
  newTab.checked = loadSetting("digues-app:interface-open-new-tab-enabled") !== "false";
  newTab.onchange = () => saveSetting("digues-app:interface-open-new-tab-enabled",String(newTab.checked));
  selectionSync.checked = HeritageSelectionSync.readPreference();
  selectionSync.onchange = () => {
    HeritageSelectionSync.writePreference(selectionSync.checked);
    if (!selectionSync.checked) $("#map-selection-return")?.remove();
    if (selectionSync.checked && account) {
      window.InterPageBus?.publish(HeritageSelectionSync.EVENT_TYPE,heritage.getSelection());
      if (selected) window.InterPageBus?.publish("base-selection",{famille:selected.key,id:selected.id});
    }
  };
  addEventListener("storage", event => {
    if (event.key === HeritageSelectionSync.PREFERENCE_KEY) {
      selectionSync.checked = HeritageSelectionSync.readPreference();
      if (!selectionSync.checked) $("#map-selection-return")?.remove();
    }
    if (event.key === "digues-app:interface-open-new-tab-enabled") newTab.checked = event.newValue !== "false";
    if (account && event.key === preferenceKey+":url") {
      urlMode.value = event.newValue || "position";
      syncUrl();
    }
  });
  urlMode.closest("label").hidden = false;
  urlMode.onchange = () => { saveSetting(preferenceKey+":url",urlMode.value); syncUrl(); };
  $(".view-switcher").onclick = e => {
    if (!account || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (selected && selectionSync.checked) { e.preventDefault(); locate(selected.key,selected.id); }
    else if (newTab.checked) { e.preventDefault(); window.open("/carte","gemapi-carte")?.focus(); }
  };
  const communeInput = $("#view-filters [name=commune]"), communeList = $("#view-communes");
  let communeTimer;
  function suggestCommunes() {
    const captured = account, term = communeInput.value;
    clearTimeout(communeTimer);
    communeTimer = setTimeout(async () => {
      try {
        const rows = await json("/api/territoire-administratif?q="+encodeURIComponent(term));
        if (captured === account && term === communeInput.value)
          communeList.replaceChildren(...rows.map(row => new Option(row.nom,row.insee)));
      } catch (error) {
        if (captured === account && error.name !== "AbortError") status.textContent=error.message;
      }
    },200);
  }
  communeInput.addEventListener("focus",suggestCommunes);
  communeInput.addEventListener("input",suggestCommunes);
  let statsCatalog=null, statsGeneration=0;
  async function refreshStatistics() {
    const identity=account, generation=++statsGeneration;
    if (!identity || !statsCatalog) return;
    try {
      const data=await json("/api/base-summary");
      if (identity===account && generation===statsGeneration) renderStatistics(statsCatalog,data);
    } catch(e) {
      if (identity===account && generation===statsGeneration) status.textContent=e.message;
    }
  }
  function reset() {
    statsCatalog=null;++statsGeneration;
    clearTimeout(communeTimer); communeList.replaceChildren();
    account=null; preferenceKey=null; BaseAccess.reset(null); selected=scope=remoteSelection=null;
    focusedRow=null; followup.clear(); privateControls.forEach(c => c.disabled=true);
    $(".settings-menu").open=false;
    urlMode.value="position";
    workspace.hidden=true;
    navigation.close("heritage"); navigation.close("tools");
    if (detail.getState().open) detail.close({force:true});
    heritage.reset(); builder.reset(); setMode("statistics");
    detail.getView().subtitle.textContent=""; detail.getView().error.textContent=""; detail.getView().status.textContent="";
    detail.getView().grid.querySelectorAll(".base-detail__column").forEach(n=>n.replaceChildren());
    detail.getView().extensions.replaceChildren(); detail.getView().title.textContent="";
    $("#family-statistics").replaceChildren(); $("#data-view-export-status").textContent="";
    $("#base-summary-crs").textContent=""; status.textContent="";
    for (const key of Object.keys(definitions)) delete definitions[key];
    help.close();
  }
  async function start(identity) {
    reset(); if (!identity) return;
    account=identity; BaseAccess.reset(identity);
    if (history.state?.baseReturn && history.state.baseReturn.context !== identity.context)
      history.replaceState({...history.state,baseReturn:null},"");
    preferenceKey="gemapi:base:vues:"+encodeURIComponent(identity.login);
    urlMode.value=loadSetting(preferenceKey+":url") || "position";
    const mapCatalog=await json("/api/consultation/catalogue-carte");
    const catalog=await json("/api/data/view-catalog");
    await GemapiEditing.permissions();
    if (identity !== account) return;
    for (const item of mapCatalog) {
      const table=catalog.tables.find(t=>t.id===item.famille);
      definitions[item.famille]={label:item.titre,fiche:item.fiche,sections:BaseDetailRegistry.SECTIONS,
        observationParent:catalog.observation_parents?.[item.famille],
        group:catalog.roots.find(r=>r.id===item.famille)?.group,labels:Object.fromEntries((table?.fields || []).map(f=>[f.id,f.label]))};
    }
    privateControls.forEach(c=>c.disabled=false); workspace.hidden=false;
    const bus=window.InterPageBus;
    bus?.subscribe(HeritageSelectionSync.EVENT_TYPE,s=>{ if (selectionSync.checked) void heritage.applySelection(s); });
    bus?.subscribe("edition-validee",item=>{
      const related = ["observations","photos"].includes(item?.famille) &&
        (definitions[selected?.key]?.observationParent || selected?.key === "observations");
      if (selected && !detail.getState().editing && (item?.terrain || selected.id===item?.id || related)) void detail.reloadCurrent();
      if (central==="views") void builder.refresh();
      if (!heritage.panel.hidden) void heritage.reload();
      void refreshStatistics();
    });
    bus?.subscribe("map-selection",async item=>{
      if (!selectionSync.checked || detail.getState().editing || !definitions[item?.famille]) return;
      if (item.famille === selected?.key && item.id === selected?.id) return;
      remoteSelection = item;
      try { await detail.open(item.famille,item.id); }
      finally { if (remoteSelection === item) remoteSelection = null; }
    });
    let link;
    try { link=EntityNavigation.fromSearch(location.search); } catch { status.textContent="Lien de consultation invalide."; }
    const back=history.state?.baseReturn;
    const draft=GemapiEditing.recover(GemapiEditing.owner(),"base");
    if (draft?.parent && definitions[draft.parent.key] && GemapiEditing.capabilities.get(draft.key)?.creation) {
      await detail.open(draft.parent.key,draft.parent.id);
      if (account === identity) await detail.createRelated(draft.key,draft.fixed);
    } else if(draft && definitions[draft.key] && GemapiEditing.capabilities.get(draft.key)?.edition) {
      await detail.open(draft.key,draft.id);
      if(account===identity) await detail.startEditing();
    } else if (back?.context===identity.context && definitions[back.key]) {
      history.replaceState({...history.state,baseReturn:null},"");
      setMode("views"); await builder.restore(back.view);
      focusedRow=back.row; await detail.open(back.key,back.id,"views");
    } else if (link && definitions[canonical(link.entityClass)]) void detail.open(canonical(link.entityClass),link.id);
    else if (selectionSync.checked) bus?.publish("request-selection",null);
    if (identity !== account) return;
    statsCatalog=catalog;await refreshStatistics();
  }
  function renderStatistics(catalog,data) {
    $("#base-summary-crs").textContent=data.crs.label; $("#base-summary").hidden=false;
    const grid=$("#family-statistics");grid.replaceChildren();
    for (const group of new Set(catalog.roots.map(r=>r.group))) {
      const section=document.createElement("section"); section.className="base-summary";
      const title=document.createElement("h2"); title.textContent=group;
      const list=document.createElement("dl"); list.className="base-summary-grid";
      const items=catalog.roots.filter(r=>r.group===group);
      if (items.some(r=>r.id==="desordres")) items.push({id:"desordres_actifs",label:"Désordres actifs"},{id:"desordres_archives",label:"Désordres archivés"});
      for (const item of items) {
        const block=document.createElement("div"); block.className="base-summary-item";
        const term=document.createElement("dt"), value=document.createElement("dd");
        term.textContent=item.label; value.textContent=data.effectifs[item.id]; block.append(term,value); list.append(block);
      }
      section.append(title,list); grid.append(section);
    }
  }
  addEventListener("gemapi:session",e=>start(e.detail).catch(err=>{ if (e.detail===account && err.name!=="AbortError") status.textContent=err.message; }));
  const help = HelpPanel.mount({root:window,documentTarget:document,fetchImpl:request});
})();
