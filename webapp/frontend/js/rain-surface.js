(() => {
  "use strict";
  const fmt = new Intl.NumberFormat("fr-FR",{maximumSignificantDigits:4});
  function attribution(licenses) {
    const node=document.createElement("small");
    node.append(document.createTextNode("Infoclimat"));
    const seen=new Set();
    for(const license of licenses) {
      const label=[license.source,license.license].filter(Boolean).join(" · ");
      const key=label+" "+(license.url||"");
      if(!label || seen.has(key)) continue;
      seen.add(key);
      node.append(document.createTextNode(" · "));
      let url;
      try { url=new URL(license.url); } catch { /* Libellé disponible seul. */ }
      if(url?.protocol==="https:" && !url.username && !url.password) {
        const link=document.createElement("a");
        link.href=url.href;
        link.target="_blank";
        link.rel="noopener noreferrer";
        link.textContent=label;
        node.append(link);
      } else node.append(document.createTextNode(label));
    }
    return node;
  }
  function attach(map, read) {
    const method = document.getElementById("rain-method");
    const forecast = document.querySelector('[data-layer-toggle="precipitations"]');
    const legend = document.getElementById("rain-scale");
    const memo = new Map();
    let layer, controller, current;
    function clear() {
      controller?.abort();
      layer?.remove();
      current = layer = null;
      legend.replaceChildren();
    }
    function row(color,text,dashed=false) {
      const line = document.createElement("div");
      line.className = "weather-legend-row";
      const swatch = document.createElement("i");
      swatch.className = "weather-legend-swatch";
      swatch.style.background = color;
      if (dashed) swatch.style.border = "1px dashed #245174";
      line.append(swatch,document.createTextNode(text));
      legend.append(line);
    }
    function draw(data) {
      const color = value => value === null ? "#acb4ba" : value === 0 ? "transparent" :
        (data.classes.find(c=>value<=c.max) || data.classes.at(-1)).color;
      layer = L.geoJSON(data,{
        pane:LeafletLayerOrder.PANES.WEATHER.name,
        style: f => ({stroke:f.properties.partial, weight:1.5, color:"#245174",dashArray:"4 4",
          fillColor:color(f.properties.mm),fillOpacity:f.properties.mm === 0 ? 0 : .58,fill:true}),
        onEachFeature(f,poly) {
          const info=document.createElement("span");
          const p=f.properties;
          const site=data.sites[p.site];
          info.textContent = [site?.members.map(m=>m.name+" ("+m.valid+"/"+m.expected+" h)").join(" / "),
            data.method==="idw"?"Interpolation IDW":"",p.extrapolated?"Hors enveloppe des stations":"",p.mm===null?"Sans données":fmt.format(p.mm)+" mm",
            p.partial?"Observations incomplètes":""].filter(Boolean).join(" · ");
          poly.bindTooltip(info,{sticky:true});
        }
      }).addTo(map);
      legend.replaceChildren();
      if(data.reason) legend.append(document.createTextNode(data.reason));
      if (data.grid) {
        const description=document.createElement("small");
        description.textContent="Interpolation IDW · maille "+fmt.format(data.grid.step_m/1000)+" km · puissance "+data.grid.power;
        legend.append(description);
      }
      row("transparent","0 mm");
      let lower=0;
      for(const c of data.classes) {
        row(c.color,"> "+fmt.format(lower)+" à "+fmt.format(c.max)+" mm");
        lower=c.max;
      }
      row("#acb4ba","Sans données");
      if(data.sites.some(s=>s.partial)) row("transparent","Observations incomplètes",true);
      legend.append(attribution(data.sites.flatMap(s=>s.members.flatMap(m=>[m.license,...m.sources]))));
    }
    async function render(days, payload) {
      if (!method.value || !payload) { clear(); return; }
      const key=method.value+"/"+days;
      if (current===key) return;
      clear();
      current=key;
      controller=new AbortController();
      const signal=controller.signal;
      try {
        if (!memo.has(key)) {
          legend.textContent="Calcul de la surface…";
          const data=await read("/api/environnement/pluviometrie/surface?method="+method.value+"&days="+days,signal);
          if(signal.aborted) return;
          memo.set(key,data);
        }
        draw(memo.get(key));
      } catch(error) {
        if(!signal.aborted) { current=null; legend.textContent=error.message; }
      }
    }
    method.addEventListener("change",()=>{
      if(method.value && forecast.checked) {
        forecast.checked=false;
        forecast.dispatchEvent(new Event("change"));
      }
    });
    forecast.addEventListener("change",()=>{
      if(forecast.checked && method.value) {
        method.value="";
        method.dispatchEvent(new Event("change"));
      }
    });
    return {method,render,clear, invalidate(){ clear(); memo.clear(); }};
  }
  window.RainSurface = {attach,attribution};
})();
