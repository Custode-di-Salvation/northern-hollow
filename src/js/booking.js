(() => {
  const form = document.querySelector("#reserve"),
    choices = document.querySelector("#choices"),
    identity = form.querySelector(".identity"),
    stock = document.querySelector("#stock"),
    receipt = document.querySelector("#receipt");
  const radios = [...choices.querySelectorAll("input")];
  let version = 0,
    submitting = false,
    request = crypto.randomUUID();
  const values = () => Object.fromEntries(new FormData(form));
  const date = (s) => s.split("-").reverse().join("/");
  async function post(action, data) {
    const response = await fetch("/api/" + action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(12000),
    });
    const result = await response.json();
    if (!response.ok)
      throw Object.assign(new Error(result.error), { status: response.status });
    return result;
  }
  async function refresh(message = "", quiet = false) {
    if (submitting || form.hidden) return;
    const seq = ++version;
    const { arrivo, partenza, ospiti } = values();
    if (!quiet) {
      choices.hidden = identity.hidden = true;
      stock.textContent = "Indicate le date di arrivo e partenza.";
    }
    if (
      !arrivo ||
      !partenza ||
      !form.elements.arrivo.validity.valid ||
      !form.elements.partenza.validity.valid
    )
      return;
    if (!quiet) stock.textContent = "Verifica delle camere in corso…";
    try {
      const { free } = await post("availability", { arrivo, partenza, ospiti });
      if (seq !== version) return;
      let total = 0;
      const selected = radios.find((r) => r.checked);
      for (const radio of radios) {
        const n = free[radio.value];
        total += n;
        radio.disabled = radio.parentElement.hidden = !n;
        radio.parentElement.querySelector("small").textContent =
          n === 1 ? "1 libera" : n + " libere";
        if (!n) radio.checked = false;
      }
      choices.hidden = identity.hidden = !total;
      if (!total)
        stock.textContent =
          "Nessuna camera libera per l’intero periodo. Provate altre date.";
      else if (message || selected?.disabled)
        stock.textContent =
          message ||
          "La camera scelta non è disponibile. Scegliete un’altra categoria.";
      else if (
        !quiet ||
        !stock.dataset.total ||
        stock.dataset.total !== String(total)
      )
        stock.textContent =
          total +
          (total === 1 ? " camera libera" : " camere libere") +
          " · " +
          date(arrivo) +
          " – " +
          date(partenza);
      stock.dataset.total = total;
    } catch (e) {
      if (seq !== version) return;
      choices.hidden = identity.hidden = true;
      stock.textContent = e.status
        ? e.message
        : "Impossibile verificare le camere. Riprovate tra poco.";
    }
  }
  form.onchange = (e) => {
    request = crypto.randomUUID();
    if (["arrivo", "partenza", "ospiti"].includes(e.target.name)) refresh();
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (submitting || choices.hidden) return;
    const q = { ...values(), request };
    submitting = true;
    version++;
    const title = radios.find((r) => r.checked).nextElementSibling.textContent;
    const controls = [...form.elements].filter((x) => !x.disabled);
    controls.forEach((x) => (x.disabled = true));
    stock.textContent = "Prenotazione in corso…";
    try {
      const result = await post("book", q);
      receipt.querySelector("p").textContent =
        q.nome +
        " · " +
        title +
        " · " +
        date(q.arrivo) +
        " – " +
        date(q.partenza) +
        " · Ospiti " +
        q.ospiti;
      receipt.querySelector("input").value = result.reference;
      form.hidden = true;
      receipt.hidden = false;
      receipt.focus();
    } catch (err) {
      submitting = false;
      controls.forEach((x) => (x.disabled = false));
      await refresh(
        err.status
          ? err.message
          : "Esito non verificato. Riprovate senza modificare i dati.",
      );
      stock.scrollIntoView({ block: "center" });
    }
  };
  receipt.querySelector("button").onclick = () =>
    location.assign(location.pathname + "#richiesta");
  const cancel = document.querySelector("#cancel");
  cancel.onsubmit = async (e) => {
    e.preventDefault();
    if (!confirm("Annullare definitivamente questo soggiorno?")) return;
    const ref = cancel.elements.reference.value.trim();
    const status = cancel.querySelector("p");
    try {
      await post("cancel", { reference: ref });
      status.textContent =
        "Abbiamo annullato la vostra prenotazione.";
      cancel.reset();
      if (receipt.querySelector("input").value === ref)
        receipt.querySelector("h3").textContent = "Prenotazione annullata";
      await refresh();
    } catch (err) {
      status.textContent = err.status
        ? err.message
        : "Errore di connessione. Riprovate.";
    }
  };
  refresh();
  window.addEventListener("focus", () => refresh("", true));
  setInterval(() => {
    if (!document.hidden) refresh("", true);
  }, 10000);
})();
