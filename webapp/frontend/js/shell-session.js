// La session PostgreSQL gouverne les échanges réseau. Le dossier personnel se déverrouille localement.
(() => {
  "use strict";
  const button = document.querySelector("#session-logout");
  if (!button) return;
  const loginLink = document.querySelector("#session-login");
  const status = document.querySelector("#status");
  const channel = new BroadcastChannel("gemapi-session");
  let identity = null;
  let generation = 0;
  let retry;
  let lastActivity = 0;
  let activityInterval = 30000;
  const options = {credentials: "same-origin", cache: "no-store"};

  function showAccountAction(connected) {
    button.hidden = !connected;
    loginLink.hidden = connected;
    loginLink.setAttribute("aria-disabled", String(!navigator.onLine));
    if (navigator.onLine) loginLink.setAttribute("href", "/");
    else loginLink.removeAttribute("href");
  }
  function clear() {
    if(identity) window.dispatchEvent(new Event("gemapi:suspend-edition"));
    generation++;
    clearTimeout(retry);
    window.InterPageBus?.close();
    window.InterPageBus = null;
    document.querySelector("#map-selection-return")?.remove();
    identity = null;
    lastActivity = 0;
    showAccountAction(false);
    window.BusinessRuntime?.stop();
    window.dispatchEvent(new CustomEvent("gemapi:session", {detail:null}));
  }
  async function refresh() {
    const captured = ++generation;
    try {
      const res = await fetch("/api/auth/me", options);
      const next = res.ok ? await res.json() : null;
      if (res.status === 503 && generation === captured) {
        clear();
        if (navigator.onLine && !document.hidden) retry = setTimeout(refresh,1500);
        return;
      }
      if (generation !== captured) return;
      if (!next || next.context !== identity?.context) clear();
      const changed = next && next.context !== identity?.context;
      identity = next;
      if (changed) {
        const source = document.body.dataset.interface === "map" ? "map" : "data";
        const bus = window.InterPageBusFactory?.createBus(source, {BroadcastChannelClass: BroadcastChannel,
          channelName: "gemapi:carte-base:" + next.context});
        window.InterPageBus = bus;
        if (source === "data" && bus) {
          bus.subscribe("map-selection", item => {
            if (!item || typeof item.libelle !== "string") return;
            let control = document.querySelector("#map-selection-return");
            if (!control) {
              control = document.createElement("button");
              control.id = "map-selection-return";
              document.querySelector("#app-workspace").before(control);
            }
            control.textContent = "Localiser sur Carte · " + item.libelle;
            control.onclick = () => bus.publish("locate-selection", {famille:item.famille, id:item.id});
          });
          bus.publish("request-selection", null);
        }
        window.dispatchEvent(new CustomEvent("gemapi:session", {detail:next}));
      }
      activityInterval = Number(res.headers.get("X-Gemapi-Activity-Interval")) || 30000;
      showAccountAction(Boolean(identity));
    } catch {
      if (generation === captured) clear();
    }
  }
  function submit(path) {
    return fetch("/api/auth/" + path, {...options, method: "POST",
      headers: {"X-Gemapi-CSRF": "1", "X-Gemapi-Context": identity.context}});
  }
  async function activity(event) {
    if (!event.isTrusted || !identity || Date.now() - lastActivity < activityInterval) return;
    lastActivity = Date.now();
    const captured = generation;
    try {
      const res = await submit("activity");
      if (!res.ok && captured === generation) await refresh();
    } catch { if (generation === captured) clear(); }
  }
  button.addEventListener("click", async () => {
    if (!identity) return;
    button.disabled = true;
    try {
      const res = await submit("logout");
      if (res.ok) {
        clear();
        channel.postMessage("changed");
        history.replaceState(null, "", location.pathname);
      } else {
        await refresh();
        status.textContent = "La session a changé. Vérifiez la déconnexion.";
      }
    } catch { status.textContent = "Déconnexion non confirmée. Réessayez en ligne."; }
    finally { button.disabled = false; }
  });
  channel.onmessage = () => { clear(); void refresh(); };
  addEventListener("pagehide", clear);
  addEventListener("gemapi:access-lost", () => { clear(); void refresh(); });
  setInterval(() => { if (identity && !document.hidden) void refresh(); }, 30000);
  addEventListener("offline", clear);
  addEventListener("online", refresh);
  addEventListener("DOMContentLoaded", refresh);
  addEventListener("pageshow", refresh);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void refresh(); });
  document.addEventListener("pointerdown", activity);
  document.addEventListener("keydown", activity);
})();
