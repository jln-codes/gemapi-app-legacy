/* Suivi direct et photographies dans la fiche desktop. */
(() => {
  "use strict";
  const date = value => value?.split("-").reverse().join("/");
  const photoPath = id => `/api/photos/${encodeURIComponent(id)}/content`;
  const followupPath = (key, id) => `/api/base/suivi/${key}/${encodeURIComponent(id)}`;
  function create({json, request}) {
    const dialog = document.createElement("dialog");
    dialog.className = "base-photo-dialog";
    dialog.setAttribute("aria-labelledby", "base-photo-title");
    const title = document.createElement("strong");
    title.id = "base-photo-title";
    const heading = document.createElement("header");
    const close = document.createElement("button");
    const size = document.createElement("button");
    size.type = "button";
    size.textContent = "Taille réelle";
    size.onclick = () => { size.textContent = dialog.toggleAttribute("data-original-size") ? "Ajuster à la fenêtre" : "Taille réelle"; };
    close.type = "button";
    close.textContent = "Fermer";
    close.onclick = () => dialog.close();
    heading.append(title, size, close);
    const message = document.createElement("p");
    message.setAttribute("role", "status");
    const image = document.createElement("img");
    image.hidden = true;
    dialog.append(heading, message, image);
    document.body.append(dialog);
    let originalUrl, previewGeneration = 0, album;
    function resetPreview() {
      ++previewGeneration;
      if (originalUrl) URL.revokeObjectURL(originalUrl);
      originalUrl = null;
      image.removeAttribute("src");
      image.classList.remove("base-photo-preview");
      image.hidden = true;
      size.hidden = true;
      size.textContent = "Taille réelle";
      dialog.removeAttribute("data-original-size");
    }
    dialog.addEventListener("close", () => { if (!dialog.open) resetPreview(); });
    function clear() {
      album?.observer.disconnect();
      for (const url of album?.urls || []) URL.revokeObjectURL(url);
      album = null;
      if (dialog.open) dialog.close();
      resetPreview();
    }
    async function show(url, label, active) {
      resetPreview();
      const generation = previewGeneration;
      title.textContent = image.alt = label;
      message.textContent = "Chargement de la photographie…";
      dialog.showModal();
      close.focus();
      try {
        const res = await request(url);
        if (!res.ok) throw new Error("Photographie indisponible.");
        const data = await res.blob();
        if (!active() || !dialog.open || generation !== previewGeneration) return;
        originalUrl = URL.createObjectURL(data);
        image.src = originalUrl;
        await image.decode();
        if (generation !== previewGeneration || !dialog.open) return;
        image.hidden = false;
        image.classList.add("base-photo-preview");
        size.hidden = false;
        message.textContent = "";
      } catch (error) {
        if (active() && dialog.open && generation === previewGeneration)
          message.textContent = "Photographie indisponible.";
      }
    }
    function open({view, item, navigate, isCurrent, canCreate, canEdit, createRelated, editRelated}) {
      clear();
      const {resource, id, definition, payload} = item;
      const pending = new WeakMap();
      const current = {urls: new Set(), observer: new IntersectionObserver(entries => {
        for (const entry of entries) if (entry.isIntersecting) {
          current.observer.unobserve(entry.target);
          void pending.get(entry.target)?.();
        }
      }, {root: view.scroll})};
      album = current;
      const active = () => album === current && isCurrent();
      const media = (url, label) => view.button(label, () => show(url, label, active));
      function page(container, path, render, empty, offset = 0, restore = 0) {
        const status = view.node("p", "base-followup__status", "Chargement…");
        status.setAttribute("role", "status");
        container.append(status);
        return json(`${path}?offset=${offset}`).then(result => {
          if (!active()) return;
          status.remove();
          if (!offset && !result.items.length) container.append(view.node("p", "base-followup__status", empty));
          for (const row of result.items) render(row);
          if (result.suite != null && result.suite < restore) return page(container,path,render,empty,result.suite,restore);
          if (result.suite != null) container.append(view.button("Afficher la suite", () => {
            container.lastElementChild.remove();
            void page(container, path, render, empty, result.suite);
          }));
        }).catch(error => {
          if (!active() || error.name === "AbortError") return;
          status.textContent = error.message;
          const retry = view.button("Réessayer", () => {
            status.remove(); retry.remove(); void page(container, path, render, empty, offset, restore);
          });
          container.append(retry);
        });
      }
      function gallery(container, observationId) {
        const path = followupPath("observations", observationId);
        const albumView = view.node("div", "base-followup__album");
        container.append(albumView);
        const controls = view.node("div", "base-followup__actions");
        if (canCreate("photos")) controls.append(view.button("Ajouter une photographie", () =>
          createRelated("photos", {observation_id: observationId})));
        if (controls.childElementCount) albumView.append(controls);
        const figures = view.node("div", "base-followup__photos");
        albumView.append(figures);
        void page(figures, path, photo => {
          const label = photo.designation || "Photographie";
          const figure = view.node("figure"), caption = view.node("figcaption");
          const legend = view.button(label, () => navigate("photos", photo.id));
          caption.append(legend);
          const details = [date(photo.date_photo), photo.photographe, photo.commentaire].filter(Boolean);
          if (details.length) caption.append(view.node("small", null, details.join(" · ")));
          const url = photoPath(photo.id);
          const thumb = view.node("button", "base-followup__thumbnail");
          thumb.type = "button";
          thumb.setAttribute("aria-label", `Ouvrir en grand · ${label}`);
          thumb.onclick = () => show(url, label, active);
          const placeholder = view.node("span", null, photo.media ? "Photographie" : "Photographie indisponible");
          thumb.append(placeholder);
          thumb.disabled = !photo.media;
          if (photo.media) {
            pending.set(thumb, async () => {
              if (!active()) return;
              try {
                const res = await request(`${url}?miniature=true`);
                if (!res.ok) throw new Error("Photographie indisponible.");
                const blob = await res.blob();
                if (!active()) return;
                const source = URL.createObjectURL(blob);
                current.urls.add(source);
                const mini = view.node("img");
                mini.alt = "";
                mini.src = source;
                await mini.decode();
                if (active()) thumb.replaceChildren(mini);
              } catch (error) {
                if (active()) { placeholder.textContent = "Photographie indisponible"; thumb.disabled = true; }
              }
            });
            current.observer.observe(thumb);
          }
          if (canEdit("photos")) caption.append(view.button("Modifier la photographie", () => editRelated("photos", photo.id)));
          figure.append(thumb, caption);
          figures.append(figure);
        }, "Aucune photographie.");
      }
      if (definition.observationParent) {
        const restored = item.followupState;
        const block = view.slot("suivi", "Observations");
        view.extensions.prepend(block);
        if (canCreate("observations")) block.append(view.button("Ajouter une observation", () =>
          createRelated("observations", {[definition.observationParent]: id})));
        const timeline = view.node("div", "base-followup__timeline");
        block.append(timeline);
        void page(timeline, followupPath(resource, id), row => {
          const card = view.node("details", "base-followup__observation");
          card.dataset.observationId = row.id;
          const summary = view.node("summary");
          summary.append(view.node("time", null, date(row.date_observation)),
            view.node("strong", null, row.designation || "Observation"));
          summary.querySelector("time").dateTime = row.date_observation;
          const badges = [row.observateur, row.urgence].filter(Boolean).join(" · ");
          if (badges) summary.append(view.node("small", null, badges));
          const body = view.node("div", "base-followup__observation-body");
          const details = view.node("div", "base-followup__observation-meta");
          const fields = [["Évolution",row.evolution], ["Suite",row.suite], ["Suite à apporter",row.suite_apporter],
            ["Nombre de désordres",row.nombre_desordres], ["Validée",row.valid ? "Oui" : "Non"]];
          const list = view.node("dl", "base-detail__properties");
          for (const [title, value] of fields) if (value != null && value !== "") {
            const cell = view.node("div", title === "Évolution" || title === "Suite" ? "base-field--wide" : "");
            cell.append(view.node("dt", null, title), view.node("dd", null, value)); list.append(cell);
          }
          const commands = view.node("div", "base-followup__actions");
          commands.append(view.button("Ouvrir l’observation", () => navigate("observations", row.id)));
          if (canEdit("observations")) commands.append(view.button("Modifier l’observation", () => editRelated("observations", row.id)));
          details.append(list, commands);
          body.append(details);
          card.append(summary, body);
          timeline.append(card);
          let loaded = false;
          card.addEventListener("toggle", () => {
            if (!card.open || loaded || !active()) return;
            loaded = true;
            gallery(body, row.id);
          });
          card.open = restored?.observations.includes(row.id) || false;
        }, "Aucune observation.", 0, restored?.observationCount).then(() => {
          if (active() && restored?.scroll) view.scroll.scrollTop = restored.scroll;
        });
      } else if (resource === "observations") {
        const block = view.slot("photos", "Photographies de l’observation");
        view.extensions.prepend(block);
        gallery(block, id);
      } else if (resource === "photos") {
        view.slot("photo", "Photographie").append(media(photoPath(id), "Afficher la photographie"));
      } else if (resource === "prestations") {
        for (const n of [1,2]) if (payload.champs[`photo_${n}_presente`]) {
          const url = `/api/consultation/prestations/${encodeURIComponent(id)}/photos/${n}`;
          view.slot("photos-prestation", "Photographies de la prestation").append(media(url, `Photographie ${n}`));
        }
      }
    }
    return {open, clear};
  }
  window.BaseFollowup = {create};
})();
