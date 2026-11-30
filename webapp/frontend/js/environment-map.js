// Commandes météo de la légende reprises de digues-app (ebd35689).
(() => {
  "use strict";
  function attach(map) {
    const $ = selector => document.querySelector(selector);
    const group = $(".legend-external-group");
    const rain = $('[data-layer-toggle="precipitations"]');
    const weatherLegend = $("#weather-legend");
    const weatherLegendToggle = $("#toggle-weather-legend");
    const weatherTimeline = $("#weather-timeline");
    const weatherTimelineLabels = $("#weather-timeline-labels");
    const weatherTimelineRange = $("#weather-timeline-range");
    const weatherTimelineProvenance = $("#weather-timeline-provenance");
    const weatherStatus = $("#weather-status");
    const WEATHER_PANE = LeafletLayerOrder.PANES.WEATHER.name;
    let context, precipitationLayer, weatherForecastSession, controller, selectedWeatherStepIndex = 0;
    const WEATHER_LEGEND_CLASSES = Object.freeze([
      ["0 mm", "transparent"],
      [">0–1 mm", "#d7ecfb"],
      ["1–5 mm", "#96cdec"],
      ["5–10 mm", "#4b9fd8"],
      ["10–20 mm", "#2377b7"],
      ["20–40 mm", "#15508a"],
      [">40 mm", "#6f2c8f"],
    ]);
    function precipitationColor(value) {
      if (value === null || value === undefined || value <= 0) return "transparent";
      if (value < 1) return "#d7ecfb";
      if (value < 5) return "#96cdec";
      if (value < 10) return "#4b9fd8";
      if (value < 20) return "#2377b7";
      if (value < 40) return "#15508a";
      return "#6f2c8f";
    }
    function precipitationLabel(value) {
      if (value === null || value === undefined) return "NoData";
      return `${Number(value).toFixed(1)} mm`;
    }
    function formatWeatherDate(value) {
      if (!value) return "non précisée";
      const date = new Date(value);
      return Number.isNaN(date.getTime())
        ? value
        : date.toLocaleString("fr-FR", {
          dateStyle: "short",
          timeStyle: "short",
          timeZone: "UTC",
        });
    }
    function clearPrecipitationLayer() {
      if (precipitationLayer) {
        map.removeLayer(precipitationLayer);
        precipitationLayer = null;
      }
    }
    function clearWeatherLegend() {
      if (!weatherLegend) return;
      weatherLegend.hidden = true;
      weatherLegend.replaceChildren();
      if (weatherLegendToggle) {
        weatherLegendToggle.hidden = true;
        weatherLegendToggle.setAttribute("aria-expanded", "false");
        weatherLegendToggle.setAttribute(
          "aria-label",
          "Déplier la légende des précipitations",
        );
      }
    }
    function setWeatherLegendExpanded(expanded) {
      if (!weatherLegend || !weatherLegendToggle) return;
      const isExpanded = !weatherLegendToggle.hidden && Boolean(expanded);
      weatherLegend.hidden = !isExpanded;
      weatherLegendToggle.setAttribute("aria-expanded", String(isExpanded));
      weatherLegendToggle.setAttribute(
        "aria-label",
        `${isExpanded ? "Replier" : "Déplier"} la légende des précipitations`,
      );
    }
    function toggleWeatherLegend() {
      setWeatherLegendExpanded(
        weatherLegendToggle?.getAttribute("aria-expanded") !== "true",
      );
    }
    function renderWeatherLegend() {
      if (!weatherLegend) return;
      const wasAvailable = weatherLegendToggle && !weatherLegendToggle.hidden;
      const wasExpanded = weatherLegendToggle?.getAttribute("aria-expanded") === "true";
      weatherLegend.replaceChildren();
      WEATHER_LEGEND_CLASSES.forEach(([label, color]) => {
        const row = document.createElement("div");
        row.className = "weather-legend-row";
        const swatch = document.createElement("i");
        swatch.className = "weather-legend-swatch";
        swatch.style.background = color;
        const textNode = document.createElement("span");
        textNode.textContent = label;
        row.append(swatch, textNode);
        weatherLegend.append(row);
      });
      if (weatherLegendToggle) weatherLegendToggle.hidden = false;
      setWeatherLegendExpanded(wasAvailable && wasExpanded);
    }
    function renderPrecipitationLayer(data) {
      clearPrecipitationLayer();
      if (!Array.isArray(data?.cells)) {
        throw new Error("Réponse météo invalide.");
      }
      precipitationLayer = L.layerGroup();
      data.cells.forEach((cell) => {
        const bounds = cell.bounds;
        if (!Array.isArray(bounds) || bounds.length !== 2) {
          return;
        }
        const value = cell.value_mm;
        const rectangle = L.rectangle(bounds, {
          pane: WEATHER_PANE,
          interactive: true,
          className: "weather-precipitation-cell",
          stroke: false,
          fillColor: precipitationColor(value),
          fillOpacity: value && value > 0 ? 0.48 : 0,
        });
        rectangle.bindTooltip(
          `Précipitations 24 h : ${precipitationLabel(value)}<br>Échéance : ${formatWeatherDate(data.valid_time)} UTC`
        );
        rectangle.addTo(precipitationLayer);
      });
      precipitationLayer.addTo(map);
      renderWeatherLegend();
    }
    function clearWeatherTimeline() {
      if (!weatherTimeline) return;
      weatherTimeline.hidden = true;
      weatherTimelineLabels.replaceChildren();
      if (weatherTimelineProvenance) weatherTimelineProvenance.textContent = "";
      weatherTimelineRange.min = "0";
      weatherTimelineRange.max = "0";
      weatherTimelineRange.value = "0";
    }
    function renderWeatherTimeline() {
      const steps = weatherForecastSession?.forecast_steps;
      if (!weatherTimeline || !Array.isArray(steps) || !steps.length) {
        clearWeatherTimeline();
        return;
      }
      weatherTimelineLabels.replaceChildren();
      steps.forEach((step) => {
        const label = document.createElement("span");
        label.textContent = step.label;
        label.dataset.status = step.status || "pending";
        weatherTimelineLabels.append(label);
      });
      weatherTimelineRange.min = "0";
      weatherTimelineRange.max = String(steps.length - 1);
      weatherTimelineRange.step = "1";
      weatherTimelineRange.value = String(selectedWeatherStepIndex);
      weatherTimelineRange.disabled = steps.length < 2;
      const selected = steps[selectedWeatherStepIndex];
      if (weatherTimelineProvenance) {
        weatherTimelineProvenance.textContent = selected?.model
          ? `${selected.model} · cumul 24 h`
          : "Cumul 24 h";
      }
      weatherTimeline.hidden = false;
    }

    async function read(url, signal) {
      const owner = context;
      if (!owner || signal.aborted) throw new DOMException("Session terminée", "AbortError");
      const response = await fetch(url, {signal, cache:"no-store", credentials:"same-origin",
        headers:{"X-Gemapi-Context":owner}});
      const data = await response.json();
      if (owner !== context || signal.aborted) throw new DOMException("Session terminée", "AbortError");
      if (response.status === 401) dispatchEvent(new Event("gemapi:access-lost"));
      if (!response.ok) throw new Error(data.detail || "Service indisponible.");
      return data;
    }
    function clearWeather() {
      controller?.abort();
      weatherForecastSession = null;
      selectedWeatherStepIndex = 0;
      clearPrecipitationLayer();
      clearWeatherLegend();
      clearWeatherTimeline();
      weatherStatus.textContent = "";
    }
    async function loadWeather() {
      controller?.abort();
      if (!rain.checked) return clearWeather();
      const signal = (controller = new AbortController()).signal;
      weatherStatus.textContent = "Chargement des prévisions…";
      try {
        const timeline = weatherForecastSession || await read("/api/meteo/precipitations/echances", signal);
        if (signal.aborted) return;
        weatherForecastSession = timeline;
        if (!timeline.forecast_steps?.length) throw new Error("Aucune échéance disponible.");
        renderWeatherTimeline();
        const step = weatherForecastSession.forecast_steps[selectedWeatherStepIndex];
        const grid = await read("/api/meteo/precipitations?valid_time="+encodeURIComponent(step.valid_time), signal);
        if (signal.aborted || grid.valid_time !== step.valid_time) return;
        renderPrecipitationLayer(grid);
        step.model = grid.model;
        renderWeatherTimeline();
        weatherStatus.textContent = "";
      } catch (error) {
        if (!signal.aborted) {
          clearPrecipitationLayer();
          weatherStatus.textContent = error.message;
        }
      }
    }
    rain.addEventListener("change", loadWeather);
    weatherLegendToggle.addEventListener("click", toggleWeatherLegend);
    weatherTimelineRange.addEventListener("input", () => {
      selectedWeatherStepIndex = Number(weatherTimelineRange.value);
      void loadWeather();
    });
    function reset() {
      clearWeather();
      rain.checked = false;
      group.hidden = !context;
    }
    addEventListener("gemapi:session", event => {
      context = event.detail?.context;
      reset();
    });
    addEventListener("gemapi:territoire-service", reset);
  }
  window.EnvironmentMap = {attach};
})();
