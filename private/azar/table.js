"use strict";
const $ = (id) => document.getElementById(id);
const all = (selector) => [...document.querySelectorAll(selector)];
const fmt = (n) => n.toLocaleString("it-IT", { maximumFractionDigits: 2 });
const signed = (n) => (n > 0 ? "+" + fmt(n) : fmt(n));
const money = (n) => "$" + fmt(n);
const element = (tag, text, cls) => {
  const el = document.createElement(tag);
  el.textContent = text;
  if (cls) el.className = cls;
  return el;
};
const button = (text, click) => {
  const b = element("button", text);
  b.onclick = click;
  return b;
};
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let state,
  seat,
  busy = false,
  tab = "cash",
  mode = "buy",
  adding = false,
  bets = [],
  chip = 5,
  bj = 0;
const guest = () => state?.seats.find((s) => s.id === seat);
const total = () => bets.reduce((n, b) => n + b.amount, 0);
function warn(message = "") {
  $("alert").textContent = message;
  if (message && $("alert").getBoundingClientRect().top < 0)
    $("alert").scrollIntoView({ block: "center" });
}
function resetDraft() {
  bets = [];
  bj = 0;
  $("confirmation").textContent = "";
}
function navigate(id) {
  if (busy) return;
  if (id !== "cash" && id !== "history" && !guest()) {
    navigate("cash");
    warn("Aprite prima un conto alla cassa.");
    $("name").focus();
    return;
  }
  tab = id;
  sessionStorage.setItem("azar-tab", tab);
  warn();
  all(".page").forEach((s) => (s.hidden = s.id !== id));
  all("[data-tab]").forEach((b) =>
    b.dataset.tab === id
      ? b.setAttribute("aria-current", "page")
      : b.removeAttribute("aria-current"),
  );
  if (state) render();
}
all("[data-tab],[data-go]").forEach(
  (b) => (b.onclick = () => navigate(b.dataset.tab || b.dataset.go)),
);
const forumOrigin = "https://salvation.forumcommunity.net";
let boundViewer;
async function silentProof() {
  const meta = document.querySelector('meta[name="azar-login"]');
  if (!meta) return undefined;
  const { authorize, client, redirect } = JSON.parse(
    decodeURIComponent(meta.content),
  );
  const encode = (b) =>
    btoa(String.fromCharCode(...new Uint8Array(b)))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replace(/=+$/, "");
  const random = () => encode(crypto.getRandomValues(new Uint8Array(32)));
  const state = random(),
    nonce = random(),
    verifier = random();
  const challenge = encode(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)),
  );
  const url = new URL(authorize);
  for (const [k, v] of Object.entries({
    client_id: client,
    scope: "openid",
    response_type: "code",
    redirect_uri: redirect,
    prompt: "none",
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }))
    url.searchParams.set(k, v);
  return new Promise((resolve, reject) => {
    const frame = document.createElement("iframe");
    frame.hidden = true;
    const finish = (code) => {
      clearTimeout(timer);
      window.removeEventListener("message", receive);
      frame.remove();
      if (code) resolve({ code, nonce, verifier });
      else reject(Error("Sessione non verificata."));
    };
    const receive = (e) => {
      if (
        e.origin === location.origin &&
        e.source === frame.contentWindow &&
        e.data?.type === "azar:code" &&
        e.data.state === state
      )
        finish(e.data.code);
    };
    const timer = setTimeout(() => finish(null), 9000);
    window.addEventListener("message", receive);
    frame.src = url.href;
    document.body.append(frame);
  });
}
async function forumViewer() {
  if (parent === window) return undefined;
  const uid = await new Promise((resolve) => {
    const finish = (value) => {
      clearTimeout(timer);
      window.removeEventListener("message", receive);
      resolve(value);
    };
    const receive = (e) => {
      if (
        e.origin === forumOrigin &&
        e.source === parent &&
        e.data?.type === "azar:viewer"
      )
        finish(e.data.uid);
    };
    const timer = setTimeout(() => finish(null), 3000);
    window.addEventListener("message", receive);
    parent.postMessage("azar:viewer", forumOrigin);
  });
  if (
    !Number.isSafeInteger(uid) ||
    uid < 1 ||
    (boundViewer && uid !== boundViewer)
  ) {
    document.getElementById("tables").hidden = true;
    throw Error("Sessione scaduta.");
  }
  return (boundViewer = uid);
}
function clearIdentity() {
  state = undefined;
  seat = undefined;
  resetDraft();
  $("tables").hidden = true;
  $("wallet").textContent = $("balance").textContent = "—";
  $("guest").replaceChildren();
  $("log").replaceChildren();
}
async function request(action, data = {}) {
  if (busy) return;
  busy = true;
  warn();
  $("confirmation").textContent = "";
  const focused = document.activeElement;
  $("tables").inert = true;
  $("guest").disabled = true;
  let ok = false;
  try {
    const response = await fetch("api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        rev: state?.rev,
        seat,
        ...data,
        viewer: await forumViewer(),
        proof: await silentProof(),
      }),
      signal: AbortSignal.timeout(12000),
    });
    const result = await response.json();
    if (result.state) {
      if (action === "spin" && response.ok)
        await rotate(result.state.seats.find((x) => x.id === seat).wheel.n);
      state = result.state;
      if (!guest() || action === "join") {
        seat =
          result.seat ||
          state.seats.find(
            (x) => x.id === Number(sessionStorage.getItem("azar-seat")),
          )?.id ||
          state.seats[0]?.id;
        resetDraft();
      }
      if (response.status === 409) resetDraft();
      if (seat) sessionStorage.setItem("azar-seat", seat);
    }
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) clearIdentity();
      warn(result.error);
      if (response.status === 401)
        $("alert").append(button("Rientra", () => location.reload()));
    } else {
      ok = true;
      if (action === "join") {
        adding = false;
        $("name").value = "";
        mode = "buy";
      }
      if (action === "spin") bets = [];
      if (action === "deal") bj = 0;
      if (action === "buy" || action === "redeem")
        $("confirmation").textContent =
          action === "buy"
            ? fmt(data.amount) + " fiches accreditate."
            : money(data.amount) + " restituiti al portafoglio.";
    }
  } catch {
    if (boundViewer || document.querySelector('meta[name="azar-login"]'))
      clearIdentity();
    warn("Collegamento interrotto. Aggiornate il saldo prima di riprovare.");
  } finally {
    busy = false;
    $("tables").inert = false;
    $("guest").disabled = false;
    $("loading").hidden = true;
    if (state) render();
    if (focused?.isConnected && focused !== document.body)
      focused.focus({ preventScroll: true });
  }
  return ok;
}
$("refresh").onclick = () => request("state");
$("guest").onchange = () => {
  seat = Number($("guest").value);
  sessionStorage.setItem("azar-seat", seat);
  adding = false;
  resetDraft();
  warn();
  render();
};
$("add").onclick = () => {
  if (busy || !state) return;
  adding = true;
  navigate("cash");
  $("name").focus();
};
$("cancelJoin").onclick = () => {
  adding = false;
  warn();
  render();
};
$("join").onsubmit = (e) => {
  e.preventDefault();
  request("join", { name: $("name").value });
};
$("refill").onclick = () => request("refill");
function exchange() {
  const p = guest();
  if (!p) return;
  const buy = mode === "buy",
    max = buy ? state.wallet : p.chips;
  $("amount").max = max;
  $("amountLabel").textContent = buy
    ? "Dollari da cambiare"
    : "Fiches da riscuotere";
  $("buy").setAttribute("aria-pressed", buy);
  $("redeem").setAttribute("aria-pressed", !buy);
  const n = $("amount").valueAsNumber;
  const valid = n > 0 && n <= max && Number.isSafeInteger(n * 2);
  $("quote").textContent = valid
    ? buy
      ? "Riceverete " + fmt(n) + " fiches."
      : "Riceverete " + money(n) + "."
    : "Disponibilità: " + (buy ? money(max) : fmt(max) + " fiches");
  $("exchange").textContent = buy ? "Acquista fiches" : "Riscuoti fiches";
  $("exchange").disabled = !valid;
}
for (const id of ["buy", "redeem"])
  $(id).onclick = () => {
    mode = id;
    $("confirmation").textContent = "";
    exchange();
  };
$("amount").oninput = exchange;
all(".quick button").forEach(
  (b) =>
    (b.onclick = () => {
      $("amount").value = Number(b.textContent) || $("amount").max;
      exchange();
    }),
);
$("change").onsubmit = (e) => {
  e.preventDefault();
  request(mode, { amount: $("amount").valueAsNumber });
};
function history() {
  $("log").replaceChildren();
  if (!state.log.length) $("log").textContent = "Nessun movimento.";
  for (const m of state.log) {
    const row = element("div", "", "line");
    row.append(
      element(
        "span",
        new Date(m.created * 1000).toLocaleString("it-IT", {
          day: "2-digit",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        }),
      ),
      element("span", state.seats.find((s) => s.id === m.seat).name),
      element("span", m.reason),
      element("b", m.wallet_delta ? signed(m.wallet_delta) + " $" : ""),
      element("b", signed(m.chip_delta) + " fiches"),
    );
    $("log").append(row);
  }
}
function render() {
  const p = guest();
  $("tables").hidden = false;
  $("guest").replaceChildren(
    ...state.seats.map((s) => new Option(s.name, s.id, false, s.id === seat)),
  );
  $("guest").disabled = !p;
  if (state.linked) {
    $("wallet").previousElementSibling.textContent = "Portafoglio";
    document.querySelector("#cash .notice").textContent =
      "1 dollaro = 1 fiche. Ogni ospite ha le proprie fiches.";
    $("log").previousElementSibling.textContent =
      "Ultime 50 operazioni della sala.";
  }
  $("wallet").textContent = money(state.wallet);
  $("balance").textContent = p ? fmt(p.chips) : "—";
  $("join").hidden = !!p && !adding;
  $("cancelJoin").hidden = !p;
  $("change").hidden = $("shortcuts").hidden = !p || adding;
  $("refill").hidden =
    state.linked ||
    !p ||
    adding ||
    state.wallet +
      state.seats.reduce(
        (a, s) => a + s.chips + (s.hand && !s.hand.done ? s.hand.stake : 0),
        0,
      ) >=
      1;
  if (tab === "history") history();
  if (!p) return;
  $("toBlackjack").textContent =
    p.hand && !p.hand.done ? "Riprendi la mano ↗" : "Blackjack ↗";
  if (tab === "cash") exchange();
  if (tab === "roulette") roulette();
  if (tab === "blackjack") blackjack();
}
function canBet(n) {
  if (n > state.limit) {
    warn("Limite del tavolo: 1.000 fiches.");
    return false;
  }
  if (n > guest().chips) {
    warn("Fiches insufficienti. Potete cambiarle alla cassa.");
    return false;
  }
  warn();
  return true;
}
function rack(node, roulette) {
  node.replaceChildren(
    ...state.denominations.map((n) => {
      const b = button(n, () => {
        if (roulette) {
          chip = n;
          warn();
          rack(node, true);
        } else if (canBet(bj + n)) {
          bj += n;
          bjControls();
        }
      });
      b.className = "chip v" + n;
      b.setAttribute(
        "aria-label",
        (roulette ? "Seleziona " : "Aggiungi ") + n + " fiches",
      );
      if (roulette) b.setAttribute("aria-pressed", chip === n);
      return b;
    }),
  );
}
const wheelOrder = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24,
  16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];
const shade = (n) => (!n ? "green" : state.red.includes(n) ? "red" : "black");
const angle = (n) => (-wheelOrder.indexOf(n) * 360) / 37;
function draw() {
  const ctx = $("wheel").getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 450, 450);
  function disc(r, c) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 2 * Math.PI);
    ctx.fillStyle = c;
    ctx.fill();
  }
  const wood = ctx.createRadialGradient(0, 0, 290, 0, 0, 446);
  ["#331710", "#a66038", "#532619", "#a76639", "#2e1711"].forEach((c, i) =>
    wood.addColorStop(i / 4, c),
  );
  disc(448, "#d1ae77");
  disc(442, wood);
  disc(404, "#20170e");
  disc(394, "#c49b62");
  const unit = (2 * Math.PI) / 37;
  ctx.save();
  for (const n of wheelOrder) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 388, -Math.PI / 2 - unit / 2, -Math.PI / 2 + unit / 2);
    ctx.closePath();
    ctx.fillStyle = { green: "#286547", red: "#a13331", black: "#24231e" }[
      shade(n)
    ];
    ctx.fill();
    ctx.strokeStyle = "#c6a575";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = "bold 32px Georgia";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff6e2";
    ctx.fillText(n, 0, -339);
    ctx.rotate(unit);
  }
  ctx.restore();
  disc(324, "#c4a26c");
  disc(318, "#171915");
  for (let i = 0; i < 37; i++) {
    ctx.rotate(unit);
    ctx.save();
    ctx.rotate(unit / 2);
    ctx.fillStyle = "#c4a26c";
    ctx.fillRect(-2, -318, 4, 53);
    ctx.restore();
  }
  disc(269, "#c19862");
  disc(263, wood);
  disc(223, "#b49561");
  disc(219, "#37241a");
  disc(163, "#b49561");
  disc(158, "#38261e");
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = "#c7a773";
    ctx.fillRect(-10, -152, 20, 152);
    ctx.beginPath();
    ctx.arc(0, -153, 23, 0, 2 * Math.PI);
    ctx.fill();
  }
  disc(73, "#5a3b22");
  disc(66, "#cba774");
  disc(44, "#73532f");
  disc(36, "#e3ce9e");
}
async function rotate(n) {
  const machine = document.querySelector(".machine");
  if (machine.getBoundingClientRect().top < 0)
    machine.scrollIntoView({ block: "center" });
  if (reduced.matches) return;
  const prev = guest().wheel?.n ?? 0;
  $("number").textContent = "Rien ne va plus";
  const end = angle(n) + 1080;
  const config = { duration: 2450, easing: "cubic-bezier(.15,.55,.18,1)" };
  await Promise.all([
    $("wheel").animate(
      [
        { transform: "rotate(" + angle(prev) + "deg)" },
        { transform: "rotate(" + end + "deg)" },
      ],
      config,
    ).finished,
    document
      .querySelector(".rotor i")
      .animate(
        [{ transform: "rotate(0deg)" }, { transform: "rotate(-1800deg)" }],
        config,
      ).finished,
  ]);
}
function cell(key, label, cls) {
  const b = button(label, () => {
    if (canBet(total() + chip)) {
      bets.push({ key, amount: chip });
      paint();
    }
  });
  b.dataset.key = key;
  b.className = cls || "";
  b.dataset.label = label;
  return b;
}
function roulette() {
  const w = guest().wheel;
  if (!$("grid").children.length) {
    draw();
    $("grid").append(cell("0", "0", "green zero"));
    for (let r = 3; r >= 1; r--) {
      for (let n = r; n <= 36; n += 3)
        $("grid").append(cell(String(n), String(n), shade(n)));
      $("grid").append(cell("c" + r, "2:1", "column"));
    }
    ["1–12", "13–24", "25–36"].forEach((s, i) =>
      $("outside").append(cell("d" + (i + 1), s, "dozen")),
    );
    for (const [k, v] of Object.entries({
      basso: "1–18",
      pari: "Pari",
      rosso: "Rosso",
      nero: "Nero",
      dispari: "Dispari",
      alto: "19–36",
    }))
      $("outside").append(
        cell(k, v, k === "rosso" ? "red" : k === "nero" ? "black" : ""),
      );
  }
  $("wheel").style.transform = "rotate(" + angle(w?.n ?? 0) + "deg)";
  $("number").textContent = w
    ? w.n + " " + w.color + " · " + signed(w.net) + " fiches"
    : "Fate il vostro gioco";
  $("recent").replaceChildren(
    ...(w?.recent || []).slice(0, 6).map((n) => element("span", n, shade(n))),
  );
  rack(document.querySelector("#roulette .rack"), true);
  paint();
}
function paint() {
  for (const b of all("[data-key]")) {
    const k = b.dataset.key;
    const n = bets.filter((x) => x.key === k).reduce((a, v) => a + v.amount, 0);
    b.textContent = b.dataset.label;
    if (n) b.append(element("span", n, "marker"));
    b.setAttribute(
      "aria-label",
      (k.startsWith("c") ? "2:1 · Colonna " + k[1] : b.dataset.label) +
        (n ? ", puntata " + n : ""),
    );
    b.classList.toggle("winner", String(guest().wheel?.n) === k);
  }
  $("stake").textContent = fmt(total());
  $("undo").disabled = $("clear").disabled = !bets.length;
  $("spin").disabled = !bets.length || total() > guest().chips;
  $("repeat").disabled = !guest().wheel;
}
$("undo").onclick = () => {
  bets.pop();
  warn();
  paint();
};
$("clear").onclick = () => {
  bets = [];
  warn();
  paint();
};
$("repeat").onclick = () => {
  if (canBet(guest().wheel.stake)) {
    bets = guest().wheel.bets.slice();
    paint();
  }
};
$("spin").onclick = () => request("spin", { bets });
function showHand(id, cards, back) {
  const strip = $(id);
  strip.replaceChildren();
  for (const text of cards) {
    const suit = text.slice(-1),
      rank = text.slice(0, -1);
    const card = element(
      "span",
      "",
      "card" + (/[♦♥]/.test(text) ? " ruby" : ""),
    );
    card.setAttribute("role", "img");
    card.setAttribute(
      "aria-label",
      rank +
        " di " +
        { "♥": "cuori", "♦": "quadri", "♠": "picche", "♣": "fiori" }[suit],
    );
    card.append(element("b", rank + suit));
    const design = element("i", "", "pips");
    const positions = {
      2: [1, 13],
      3: [1, 7, 13],
      4: [0, 2, 12, 14],
      5: [0, 2, 7, 12, 14],
      6: [0, 2, 6, 8, 12, 14],
      7: [0, 2, 4, 6, 8, 12, 14],
      8: [0, 2, 4, 6, 8, 10, 12, 14],
      9: [0, 2, 3, 5, 7, 9, 11, 12, 14],
      10: [0, 2, 3, 4, 5, 9, 10, 11, 12, 14],
    };
    if (positions[rank]) {
      for (let i = 0; i < 15; i++)
        design.append(element("span", positions[rank].includes(i) ? suit : ""));
    } else {
      design.className = "face";
      design.textContent = { K: "♚", Q: "♛", J: "♞" }[rank] || suit;
    }
    card.append(design, element("b", rank + suit));
    strip.append(card);
  }
  if (back) strip.append(element("span", "", "card back"));
}
function blackjack() {
  const h = guest().hand;
  const live = h && !h.done;
  showHand("dealer", h?.dealer || [], live);
  showHand("player", h?.player || [], false);
  $("dealerScore").textContent = h?.dealerScore || "";
  $("playerScore").textContent = h?.playerScore || "";
  $("bjResult").textContent = live
    ? "A voi la mano"
    : h
      ? h.result + " · " + signed(h.net) + " fiches"
      : "Blackjack paga 3 a 2";
  $("hit").hidden = $("stand").hidden = $("double").hidden = !live;
  $("deal").hidden =
    $("bjClear").hidden =
    document.querySelector("#blackjack .rack").hidden =
      !!live;
  $("double").disabled =
    !live ||
    h.player.length !== 2 ||
    guest().chips < h.stake ||
    h.stake * 2 > state.limit;
  $("bjAdvice").textContent = live
    ? "«Carta» per pescare, «Stai» per fermarvi. Il banco si ferma a 17."
    : "Scegliete le fiches e premete «Distribuisci» per confermare la puntata e ricevere due carte.";
  rack(document.querySelector("#blackjack .rack"), false);
  bjControls();
}
function bjControls() {
  const h = guest().hand;
  $("bjStake").textContent = fmt(h && !h.done ? h.stake : bj);
  $("deal").disabled = !bj || bj > guest().chips;
  $("bjClear").disabled = !bj;
}
$("bjClear").onclick = () => {
  bj = 0;
  warn();
  bjControls();
};
$("deal").onclick = () => request("deal", { amount: bj });
for (const action of ["hit", "stand", "double"])
  $(action).onclick = () => request(action);
request("state").then((ok) => {
  const last = sessionStorage.getItem("azar-tab");
  if (ok && guest() && ["roulette", "blackjack", "history"].includes(last))
    navigate(last);
});
