/* Édition des attributs depuis la fiche large de Base. La Carte possède le dessin de terrain. */
(() => {
  const api = GemapiEditing;
  function create({ host, onReturn, onStateChange, onMutationConfirmed }) {
    let state = null,
      seq = 0;
    function close(force = false) {
      if (
        state &&
        !force &&
        !EntityFormSession.mayLeave({
          pending: state.pending,
          dirty: state.dirty,
          confirm: () => confirm("Abandonner les modifications de la fiche ?"),
        })
      )
        return false;
      ++seq;
      state = null;
      host.replaceChildren();
      return true;
    }
    addEventListener("gemapi:suspend-edition", () => state?.hold?.());
    addEventListener("beforeunload", (e) => {
      if (state?.dirty || state?.pending) e.preventDefault();
    });
    async function open(key, id) {
      const token = ++seq,
        spec = await api.loadForm(key, id);
      if (token !== seq) return false;
      const owner = api.owner(),
        held = api.recover(owner, "base", key, id);
      const resume = held && held.key === key && held.id === id;
      if (resume) spec.objet = held.original;
      const current = { dirty: false, pending: false };
      state = current;
      const form = document.createElement("form");
      form.className = "base-detail-editor";
      const heading = document.createElement("h2");
      heading.textContent = "Modifier · " + EntityFormView.familyLabel(key);
      const grid = document.createElement("div");
      grid.className = "base-detail__grid";
      const fields = spec.champs.filter(
        (f) => !f.types && !(key === "digues_reperes" && f.name === "digue_id"),
      );
      const controls = new Map(),
        initial = new Map();
      const status = document.createElement("p");
      status.setAttribute("role", "status");
      for (const group of [false, true]) {
        const column = document.createElement("div");
        column.className = "base-detail__column";
        for (const field of fields.filter((f) => Boolean(f.reference) === group)) {
          const value = spec.objet.champs[field.name],
            descriptor = api.descriptor(field, value);
          const input = document.createElement(
            ["select", "textarea"].includes(descriptor.kind) ? descriptor.kind : "input",
          );
          if (input.tagName === "INPUT") {
            input.type = descriptor.kind;
            if (descriptor.step) input.step = descriptor.step;
          }
          input.required = descriptor.required;
          input.name = field.name;
          for (const [v, text] of descriptor.options || []) input.add(new Option(text, v));
          input.value = value ?? "";
          initial.set(field.name, input.value);
          controls.set(field.name, input);
          const label = document.createElement("label");
          label.className = "entity-form__field";
          label.append(field.label, input);
          column.append(label);
          if (field.reference)
            api.attachOptions(
              input,
              "/api/edition/" + key + "/options/" + field.name,
              () => state === current,
              (msg) => (status.textContent = msg),
            );
        }
        grid.append(column);
      }
      let signature;
      const river = controls.get("cours_eau_id") || controls.get("riviere_id");
      if (river) {
        river.addEventListener("change", () => (signature = null));
        form.append(
          api.button("Vérifier la référence hydrographique", async () => {
            try {
              const id = river.value;
              const r = await api.send("/api/edition/reference/" + id + "/apercu");
              if (state === current && id === river.value) {
                signature = r.signature;
                status.textContent = r.nom + " · référence vérifiée";
              }
            } catch (e) {
              if (state === current) status.textContent = e.message;
            }
          }),
        );
      }
      const actions = document.createElement("div");
      actions.className = "base-detail__actions";
      const save = document.createElement("button");
      save.type = "submit";
      save.textContent = "Enregistrer";
      const cancel = api.button("Annuler", () => {
        if (close()) onReturn();
      });
      actions.append(cancel, save);
      form.prepend(heading, grid);
      form.append(status, actions);
      host.replaceChildren(form);
      current.hold = () => {
        if (current.dirty || current.pending)
          api.preserve(owner, "base", {
            key,
            id,
            original: spec.objet,
            uncertain: current.pending || current.uncertain,
            values: [...controls].map(([name, input]) => [
              name,
              input.value,
              input.selectedOptions?.[0]?.textContent,
            ]),
          });
      };
      if (resume) {
        for (const [name, value, label] of held.values) {
          const input = controls.get(name);
          if (input.tagName === "SELECT" && value && ![...input.options].some((o) => o.value === value))
            input.add(new Option(label || value, value));
          input.value = value;
        }
        current.dirty = true;
        current.uncertain = held.uncertain;
        save.disabled = held.uncertain;
        status.textContent = held.uncertain
          ? "Résultat à vérifier avant une nouvelle saisie."
          : "Saisie de cet onglet retrouvée.";
        api.forget(owner, "base", held);
      }
      form.oninput = () => (current.dirty = true);
      form.onsubmit = async (event) => {
        event.preventDefault();
        if (state !== current || current.pending || current.uncertain) return;
        const changes = {};
        for (const field of fields) {
          const el = controls.get(field.name);
          if (el.value !== initial.get(field.name)) changes[field.name] = api.value(field, el);
        }
        if (!Object.keys(changes).length) {
          close(true);
          onReturn();
          return;
        }
        current.pending = true;
        save.disabled = cancel.disabled = true;
        onStateChange();
        try {
          const result = await api.mutation(key, spec.objet, changes, signature ? { signature } : {});
          if (state !== current) return;
          close(true);
          onMutationConfirmed?.({ famille: key, id: result.id });
          await onReturn();
        } catch (e) {
          if (state !== current) return;
          current.pending = false;
          current.uncertain = !e.status || e.status >= 500;
          save.disabled = Boolean(e.status === 409 || current.uncertain);
          cancel.disabled = false;
          status.textContent = e.message;
          onStateChange();
        }
      };
      return true;
    }
    return {
      open,
      close,
      hasDraft: () => Boolean(state?.dirty),
      isBlocked: () => Boolean(state?.pending),
      getState: () => ({ pending: Boolean(state?.pending) }),
      invalidate: () => false,
    };
  }
  window.BaseEditing = { create };
})();
