(() => {
  const online = location.origin === "https://northen-hollow.netlify.app";
  if (!online && location.origin !== "http://127.0.0.1:1893") return;
  const cash =
    "https://salvation-portafoglio.salvation-newsboard-bridge.workers.dev";
  const tables = "/members/azar/tavoli/";
  if (["/js/visit.html", "/js/visit", "/js/visit/"].includes(location.pathname)) {
    const [key, id] = location.hash.slice(1).split(".");
    history.replaceState(null, "", location.pathname);
    const visit = JSON.parse(sessionStorage.getItem("gnh-check") || "null");
    sessionStorage.removeItem("gnh-check");
    if (!visit || visit.key !== key || Date.now() - visit.time > 90000) {
      location.replace("/members/");
      return;
    }
    sessionStorage.setItem(
      "gnh-visit",
      JSON.stringify({ uid: Number(id), time: Date.now() }),
    );
    location.replace(tables);
    return;
  }
  const button = document.querySelector(".to-tables");
  if (!button) return;
  button.onclick = (e) => {
    e.preventDefault();
    const key =
      (online ? "gno-" : "gnh-") +
      Array.from(crypto.getRandomValues(new Uint8Array(24)), (v) =>
        v.toString(16).padStart(2, "0"),
      ).join("");
    sessionStorage.setItem(
      "gnh-check",
      JSON.stringify({ key, time: Date.now() }),
    );
    location.assign(
      "https://salvation.forumcommunity.net/?pag=gnhaccess&v=3#" + key,
    );
  };
  const frame = document.getElementById("officialTables");
  if (!frame) return;
  const visit = JSON.parse(sessionStorage.getItem("gnh-visit") || "null");
  sessionStorage.removeItem("gnh-visit");
  if (!visit || Date.now() - visit.time > 15000) return;
  if (!Number.isSafeInteger(visit.uid) || visit.uid < 1) {
    const note = document.createElement("p");
    note.textContent = "Accedete a Salvation e riprovate.";
    button.after(note);
    return;
  }
  addEventListener("message", (e) => {
    if (e.source !== frame.contentWindow || e.origin !== cash) return;
    if (e.data?.azarExit) location.replace("/members/azar/");
    if (Number.isFinite(e.data?.azarHeight))
      frame.height = Math.min(30000, Math.max(620, e.data.azarHeight));
  });
  frame.src = cash + "/azar/#" + visit.uid;
  frame.hidden = false;
  document.querySelector("main").hidden = true;
  addEventListener("pageshow", (e) => {
    if (e.persisted) location.reload();
  });
})();
