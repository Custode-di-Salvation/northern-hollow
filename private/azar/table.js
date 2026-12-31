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
  if (ok && action !== "state") animatePlay(action);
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
  if (!state.rooms)
    all(".mast [data-tab]")
      .filter((b) => extras.includes(b.dataset.tab))
      .forEach((b) => (b.hidden = true));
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
  if (extras.includes(tab)) displayExtra();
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
  const strip = typeof id === "string" ? $(id) : id;
  strip.replaceChildren();
  for (const text of cards) {
    if (text === "back") {
      strip.append(element("span", "", "card back"));
      continue;
    }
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
    ? '"Carta" per pescare, "Stai" per fermarvi. Il banco si ferma a 17.'
    : 'Scegliete le fiches e premete "Distribuisci" per confermare la puntata e ricevere due carte.';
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
  if (
    ok &&
    guest() &&
    [
      "roulette",
      "blackjack",
      "history",
      ...(state.rooms ? extras : []),
    ].includes(last)
  )
    navigate(last);
});

const extras = ["baccarat", "three", "sic", "slot", "poker"];
const titles = {
  baccarat: "Baccarat",
  three: "Three Card Poker",
  sic: "Sic Bo",
  slot: "Le quattro slot",
  poker: "Texas Hold’em",
};
const stakeBy = { baccarat: 10, three: 5, sic: 5, slot: 5 };
const choices = { baccarat: "player", sic: "low" };
let machine = 0,
  audioCtx,
  sound = localStorage.getItem("azar-sound") === "on",
  rolling = false;
function soundLabel() {
  $("sound").textContent = sound ? "Audio on" : "Audio off";
  $("sound").setAttribute("aria-pressed", String(sound));
}
soundLabel();
function fx(kind, delay = 0) {
  if (!sound || !window.AudioContext) return;
  const c = (audioCtx ??= new AudioContext());
  if (c.state === "suspended") c.resume();
  const t = c.currentTime + delay;
  const len = kind === "card" ? 0.14 : kind === "win" ? 0.32 : 0.08;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(
    kind === "card" ? 0.085 : 0.045,
    t + 0.004,
  );
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
  gain.connect(c.destination);
  let src;
  if (kind === "card" || kind === "dice") {
    src = c.createBufferSource();
    const buffer = (src.buffer = c.createBuffer(
      1,
      Math.floor(c.sampleRate * len),
      c.sampleRate,
    ));
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = kind === "dice" ? 850 : 3900;
    src.connect(filter);
    filter.connect(gain);
  } else {
    src = c.createOscillator();
    src.frequency.value = kind === "win" ? 1180 : 1800;
    src.frequency.exponentialRampToValueAtTime(
      kind === "win" ? 1160 : 990,
      t + len,
    );
    src.connect(gain);
  }
  src.start(t);
  src.stop(t + len);
}
$("sound").onclick = () => {
  sound = !sound;
  localStorage.setItem("azar-sound", sound ? "on" : "off");
  soundLabel();
  if (sound) fx("chip");
  else if (audioCtx) {
    audioCtx.close();
    audioCtx = null;
  }
};
document.addEventListener(
  "click",
  (e) => {
    const target = e.target.closest(
      ".chip,[data-key],#deal,#hit,#stand,#double,#spin,#exchange,.extra .primary,.pokerActions input ~ button:not(:last-child)",
    );
    if (!target || target.disabled) return;
    fx("chip");
    if (reduced.matches) return;
    const rect = target.getBoundingClientRect();
    const coin = element("span", "", "toss");
    coin.style.left = rect.left + rect.width / 2 - 13 + "px";
    coin.style.top = rect.top + "px";
    document.body.append(coin);
    coin
      .animate(
        [
          { transform: "translate(-28px,25px) rotateX(0)" },
          { transform: "translate(0,-38px) rotateX(210deg)", offset: 0.48 },
          { transform: "translate(16px,5px) rotateX(365deg)", opacity: 0 },
        ],
        { duration: 480, easing: "ease-out" },
      )
      .finished.then(() => coin.remove());
  },
  true,
);
function animatePlay(action) {
  if (
    [
      "baccarat",
      "three",
      "threePlay",
      "threeFold",
      "deal",
      "hit",
      "stand",
      "double",
    ].includes(action)
  )
    fx("card");
  if (action === "sic" || action === "spin" || action === "slot")
    for (let i = 0; i < 6; i++) fx("dice", i * 0.085);
  if (["slot", "sic"].includes(action) && !reduced.matches) {
    const panel = $(action);
    rolling = true;
    panel.inert = true;
    panel.classList.add("spinning");
    setTimeout(
      () => {
        panel.classList.remove("spinning");
        panel.inert = false;
        rolling = false;
        if (guest()?.salon?.[action]?.net > 0) fx("win");
      },
      action === "slot" ? 1600 : 1100,
    );
  }
}
function tag(t, c, text = "") {
  return element(t, text, c);
}
function control(text, click, cls = "", disabled = false) {
  const el = button(text, click);
  el.className = cls;
  el.disabled = disabled;
  return el;
}
function pick(parent, key, caption) {
  const b = control(
    caption,
    () => {
      choices[tab] = key;
      displayExtra();
    },
    "pick",
  );
  b.setAttribute("aria-pressed", String(choices[tab] === key));
  parent.append(b);
}
function rules(node, lines) {
  const detail = tag("details", "guide");
  const heading = tag("summary", "");
  heading.append(tag("span", "", "Regole e pagamenti"), tag("i", ""));
  detail.append(heading);
  for (const line of lines) detail.append(tag("p", "guideNote", line));
  node.append(detail);
}
function stripCards(id, cards) {
  const line = tag("div", "cards");
  line.setAttribute("aria-label", id);
  const box = tag("div", "");
  box.append(line);
  // Render detached hands with the same card artwork as blackjack.
  showHand(line, cards, false);
  return box;
}
function handPanel(title, cards, count, sub) {
  const group = tag("div", "handPanel");
  group.append(
    tag("small", "", title),
    stripCards(title, cards || Array(count).fill("back")),
    tag("b", "", sub ?? ""),
  );
  return group;
}
function bar(node, caption, action) {
  const n = stakeBy[tab],
    area = tag("div", "bank"),
    rack = tag("div", "rack");
  const values =
    tab === "baccarat"
      ? [10, 20, 50, 100, 200, 500, 1000]
      : [1, 5, 10, 25, 50, 100, 500, ...(tab === "three" ? [] : [1000])];
  for (const v of values) {
    const c = control(
      v,
      () => {
        stakeBy[tab] = v;
        displayExtra();
      },
      "chip v" + ({ 10: 5, 20: 25, 50: 100, 200: 500 }[v] || v),
    );
    c.setAttribute("aria-pressed", String(v === n));
    c.setAttribute("aria-label", v + " fiches");
    rack.append(c);
  }
  area.append(
    rack,
    tag("b", "", "Puntata · " + fmt(n)),
    control(
      caption,
      () => request(action, { amount: n, bet: choices[tab], index: machine }),
      "primary",
      guest().chips < n * (tab === "three" ? 2 : 1),
    ),
  );
  node.append(area);
  if (guest().chips < n * (tab === "three" ? 2 : 1))
    node.append(
      tag(
        "p",
        "advice",
        tab === "three"
          ? "Servono fiches per l’ante e per la seconda puntata."
          : "Saldo insufficiente per questa puntata.",
      ),
    );
}
function result(node, h, label) {
  const msg = tag(
    "div",
    "verdict",
    h ? label + " · " + signed(h.net) + " fiches" : label,
  );
  msg.setAttribute("role", "status");
  node.append(msg);
}
function displayExtra() {
  const node = $(tab),
    open = node.querySelector("details")?.open;
  const title = tag("div", "sectionTitle");
  title.append(
    tag("h2", "", titles[tab]),
    control("Cassa ↗", () => navigate("cash")),
  );
  node.replaceChildren(title);
  if (tab === "poker") {
    displayPoker(node);
    if (open) node.querySelector("details").open = true;
    return;
  }
  const h = guest().salon?.[tab],
    felt = tag("div", "felt newFelt");
  node.append(felt);
  const hands = tag("div", "duel"),
    opts = tag("div", "options");
  if (tab === "baccarat") {
    const names = { player: "Punto", bank: "Banco", tie: "Parità" };
    hands.append(
      handPanel("Punto", h?.player, 2, h?.a),
      handPanel("Banco", h?.bank, 2, h?.d),
    );
    felt.append(hands);
    result(
      felt,
      h,
      h
        ? "Puntata su " +
            names[h.bet] +
            " · " +
            names[h.winner] +
            " · " +
            h.a +
            " / " +
            h.d
        : "Vince chi si avvicina di più a 9",
    );
    for (const [k, v] of Object.entries(names))
      pick(
        opts,
        k,
        v + " · " + { player: "1 a 1", bank: "0,95 a 1", tie: "8 a 1" }[k],
      );
    felt.append(opts);
    bar(node, "Distribuisci", "baccarat");
    rules(node, [
      "Puntate su Punto, Banco o Parità. Ogni mano usa un mazzo di 52 carte appena mescolato. L’asso vale 1, il 10 e le figure valgono 0. Del totale conta solo l’ultima cifra.",
      "Con 8 o 9 nelle prime due carte la mano termina. Altrimenti Punto pesca fino a 5. Se Punto sta, Banco pesca fino a 5. Se Punto pesca, Banco segue la regola della terza carta.",
      "Banco pesca sempre da 0 a 2. Con 3 pesca salvo un 8, con 4 se la terza carta vale da 2 a 7, con 5 da 4 a 7 e con 6 solo con 6 o 7.",
      "In parità le puntate su Punto e Banco sono restituite. Su una vincita del Banco si trattiene il 5%. Puntate da 10 a 1.000, in multipli di 10.",
    ]);
  } else if (tab === "three") {
    hands.append(
      handPanel("La vostra mano", h?.player, 3, h?.playerName),
      handPanel("Banco", h?.bank, 3, h?.bankName),
    );
    felt.append(hands);
    if (h && !h.done) {
      result(felt, null, "Ante · " + h.stake + " fiches");
      opts.append(
        control("Passo", () => request("threeFold")),
        control(
          "Gioca · " + h.stake,
          () => request("threePlay"),
          "primary",
          guest().chips < h.stake,
        ),
      );
      felt.append(opts);
    } else {
      result(
        felt,
        h,
        h
          ? h.result + (h.bonus ? " · Bonus ×" + h.bonus : "")
          : "Tre carte a testa, una sfida contro il banco",
      );
      bar(node, "Ante e carte", "three");
    }
    rules(node, [
      'Versate l’ante. Con "Gioca" puntate di nuovo la stessa cifra. Con "Passo" perdete solo l’ante.',
      "Il banco si qualifica con donna alta o meglio. Se non si qualifica, vincete l’ante alla pari e recuperate la seconda puntata. Altrimenti entrambe pagano 1 a 1 in caso di vittoria. A parità recuperate entrambe.",
      "Dalla mano più forte alla più debole: scala colore, tris, scala, colore, coppia e carta alta. L’asso può precedere il 2 o seguire il re.",
      "Se giocate, ricevete un bonus sull’ante anche se perdete. Scala ×1, tris ×4, scala colore ×5. Ante massimo 500 fiches.",
    ]);
  } else if (tab === "sic") {
    const tray = tag("div", "diceTray");
    for (const n of h?.dice || [1, 3, 5]) tray.append(die(n));
    felt.append(tray);
    result(
      felt,
      h,
      h
        ? "Totale " +
            h.sum +
            (h.triple ? " · Tris" : "") +
            " · " +
            ({ low: "Piccolo", high: "Grande", triple: "Qualsiasi tris" }[
              h.bet
            ] ||
              { n: "Numero ", s: "Somma ", t: "Tris di " }[h.bet[0]] +
                h.bet.slice(1))
        : "Scegliete un esito per i tre dadi",
    );
    pick(opts, "low", "Piccolo · 4–10");
    pick(opts, "high", "Grande · 11–17");
    pick(opts, "triple", "Qualsiasi tris");
    felt.append(opts);
    for (const [name, prefix, start, len] of [
      ["Somma esatta", "s", 4, 14],
      ["Numero presente", "n", 1, 6],
      ["Tris esatto", "t", 1, 6],
    ]) {
      const row = tag("div", "diceRow");
      row.append(tag("small", "", name));
      for (let i = start; i < start + len; i++)
        pick(row, prefix + i, String(i));
      felt.append(row);
    }
    bar(node, "Lancia", "sic");
    rules(node, [
      "Scegliete un solo esito. Piccolo e Grande pagano alla pari, ma perdono su qualsiasi tris. Un tris qualsiasi paga 24 a 1, il tris scelto paga 150 a 1.",
      "Numero presente paga 1, 2 o 3 volte la puntata secondo quante volte compare il numero.",
      "Somma esatta · 4 o 17 pagano 60 a 1, 5 o 16 pagano 30 a 1, 6 o 15 pagano 17 a 1, 7 o 14 pagano 12 a 1, 8 o 13 pagano 8 a 1, da 9 a 12 pagano 6 a 1.",
    ]);
  } else displaySlots(node, felt, h);
  if (open) node.querySelector("details").open = true;
}
function die(n) {
  const wrap = tag("div", "dieWrap"),
    cube = tag("div", "die");
  const faces = [
    "rotateX(0deg)",
    "rotateY(90deg)",
    "rotateX(-90deg)",
    "rotateX(90deg)",
    "rotateY(-90deg)",
    "rotateY(180deg)",
  ];
  const ends = [
    "rotateY(0deg)",
    "rotateY(-90deg)",
    "rotateX(90deg)",
    "rotateX(-90deg)",
    "rotateY(90deg)",
    "rotateY(-180deg)",
  ];
  cube.style.setProperty("--end", ends[n - 1]);
  faces.forEach((transform, i) => {
    const f = tag("div", "dieFace");
    f.style.transform = transform + " translateZ(calc(var(--size)/2))";
    for (let k = 0; k < 9; k++)
      f.append(
        tag(
          "i",
          ["4", "08", "048", "0268", "02468", "023568"][i].includes(k)
            ? "dot"
            : "",
        ),
      );
    cube.append(f);
  });
  wrap.setAttribute("aria-label", "Dado " + n);
  wrap.append(cube);
  return wrap;
}
const machines = [
  [
    "La Fortuna Ciega",
    "#633243",
    "Occhio",
    "Tarocco",
    "Stella",
    "Corona",
    "Sole",
  ],
  ["Blackwater", "#17474a", "Luna", "Abete", "Corvo", "Onda", "Stella"],
  [
    "The Coal Baron",
    "#663d23",
    "Piccone",
    "Lanterna",
    "Diamante",
    "Carrello",
    "Corona",
  ],
  ["Room 1893", "#3d365c", "Chiave", "Campana", "Orologio", "Candela", "Luna"],
];
const art = {
  Occhio:
    "M5 32Q32 0 59 32Q32 64 5 32ZM42 32A10 10 0 1 1 22 32A10 10 0 1 1 42 32M32 5V12M32 52V59M12 12L17 17M47 47L52 52M12 52L17 47M47 17L52 12",
  Tarocco: "M14 5H50V59H14ZM19 10H45V54H19ZM32 16L41 32L32 48L23 32Z",
  Stella: "M32 4L39 23L60 24L44 37L49 57L32 45L15 57L20 37L4 24L25 23Z",
  Corona: "M6 17L20 31L32 10L44 31L58 17L51 46H13ZM14 52H50M32 26V38M26 32H38",
  Sole: "M46 32A14 14 0 1 1 18 32A14 14 0 1 1 46 32M32 3V12M32 52V61M3 32H12M52 32H61M11 11L18 18M46 46L53 53M53 11L46 18M18 46L11 53",
  Luna: "M41 6A26 26 0 1 0 58 42A23 23 0 0 1 41 6ZM47 14V30M39 22H55",
  Abete: "M32 4L16 25H23L10 40H20L8 51H56L44 40H54L41 25H48ZM32 39V60",
  Corvo:
    "M6 53L20 33Q26 10 39 15Q52 0 60 23L50 22Q46 45 26 45L16 55ZM13 48L36 27M26 45L30 54H37M45 15H46",
  Onda: "M4 35Q18 32 23 19Q32 3 52 17Q30 19 39 32Q46 41 60 32M4 44Q14 36 23 44T42 44T60 44M4 53Q14 45 23 53T42 53T60 53",
  Piccone: "M9 10Q50 12 54 54L39 31L27 23ZM8 52L42 11L49 18L15 59Z",
  Lanterna:
    "M14 22H50L39 12H25ZM17 22L20 49H44L47 22M20 49L14 56H50L44 49M26 12Q32 -2 38 12M32 27Q18 46 32 45Q45 44 32 27Z",
  Diamante:
    "M4 24L17 9H47L60 24L32 56ZM4 24H60M17 9L32 56L47 9M21 24L32 9L43 24",
  Carrello:
    "M6 19H58L51 43H13ZM12 19L22 8L30 13L38 6L53 19M25 51A5 5 0 1 1 15 51A5 5 0 1 1 25 51M49 51A5 5 0 1 1 39 51A5 5 0 1 1 49 51M5 57H59",
  Chiave:
    "M32 21A13 13 0 1 1 19 8A13 13 0 0 1 32 21ZM28 30L54 56L60 50M48 50L55 43M40 42L47 35M17 17L21 21",
  Campana:
    "M8 43H56Q48 38 48 28A16 16 0 0 0 16 28Q16 38 8 43ZM7 49H57M25 49Q32 63 39 49M32 6V12",
  Orologio:
    "M57 32A25 25 0 1 1 7 32A25 25 0 1 1 57 32M32 13V18M32 46V51M13 32H18M46 32H51M32 20V32L42 38",
  Candela:
    "M22 28H42V55H22ZM32 4Q15 26 32 24Q47 24 32 4ZM14 56H50M28 28V39M36 28V34",
  Jackpot:
    "M6 16L15 6H49L58 16V48L49 58H15L6 48ZM17 30V19H46L30 47H21L37 25H24V30Z",
};
function symbol(label) {
  const el = tag("span", "symbol" + (label === "Jackpot" ? " seven" : ""));
  el.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 64 64"><path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="' +
    art[label] +
    '"/></svg>';
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", label);
  return el;
}
function displaySlots(node, felt, h) {
  if (h?.index !== machine) h = null;
  const [title, color, ...icons] = machines[machine];
  icons.push("Jackpot");
  const menu = tag("div", "options machines");
  machines.forEach(([label], i) => {
    const btn = control(
      label,
      () => {
        machine = i;
        displayExtra();
      },
      "pick",
    );
    btn.setAttribute("aria-pressed", String(machine === i));
    menu.append(btn);
  });
  node.insertBefore(menu, felt);
  felt.classList.add("machineFace");
  felt.style.setProperty("--tone", color);
  const crown = tag("div", "crown");
  crown.append(
    tag("h3", "", title),
    tag("small", "", "Jackpot condiviso"),
    tag("strong", "pool", fmt(state.jackpot) + " fiches"),
  );
  const box = tag("div", "reels");
  for (const stop of h?.stops || [0, 6, 9]) {
    const reel = tag("div", "reel"),
      roll = tag("div", "roll");
    for (let j = -12; j <= 1; j++)
      roll.append(symbol(icons[state.strips[(stop + j + 20) % 20]]));
    reel.append(roll);
    box.append(reel);
  }
  felt.append(crown, box);
  result(
    felt,
    h,
    h
      ? h.jackpot
        ? "Jackpot"
        : h.symbols.map((n) => icons[n]).join(" · ")
      : "Conta la linea centrale",
  );
  const legend = tag("div", "legend");
  state.pays[machine].forEach((amount, i) => {
    const pair = tag("span", "");
    pair.append(symbol(icons[i]), tag("span", "", icons[i] + " ×" + amount));
    legend.append(pair);
  });
  felt.append(legend);
  bar(node, "Gira", "slot");
  rules(node, [
    "Tre simboli identici sulla linea centrale restituiscono la puntata moltiplicata per il valore indicato. Due 7 restituiscono il doppio della puntata.",
    "Tre 7 assegnano il jackpot condiviso dalle quattro macchine. Il 10% di ogni puntata alimenta il fondo. Il premio è pagato in fiches intere e il fondo riparte da 1.000 più i decimali residui.",
  ]);
}
let roomSignature = "",
  nextPoll = 0;
function input(type, placeholder, value = "") {
  const e = tag("input", "");
  e.type = type;
  e.placeholder = placeholder;
  e.setAttribute("aria-label", placeholder);
  e.value = value;
  e.autocomplete = "off";
  return e;
}
function displayPoker(node) {
  const room = state.rooms.find((r) => r.mine);
  roomSignature = JSON.stringify(state.rooms);
  const operate = (move, data = {}) =>
    request("poker", { move, room: room?.id, version: room?.version, ...data });
  if (!room) {
    const lobby = tag("div", "lobby"),
      left = tag("div", ""),
      right = tag("div", "");
    const title = input("text", "Nome del tavolo"),
      fee = input("number", "Quota in fiches", "50"),
      pass = input("password", "Password facoltativa");
    title.maxLength = 32;
    fee.min = 10;
    fee.max = 1000;
    pass.maxLength = 80;
    const type = tag("select", "");
    type.setAttribute("aria-label", "Formato");
    type.append(
      new Option("Partita libera", "cash"),
      new Option("Torneo", "tournament"),
    );
    const hint = tag("p", "advice");
    type.onchange = () =>
      (hint.textContent =
        type.value === "cash"
          ? "La quota diventa il vostro saldo al tavolo. Bui 1 / 2."
          : "Partite con 1.000 gettoni ciascuno. Il vincitore riceve tutte le quote.");
    type.onchange();
    left.append(
      tag("h3", "", "Nuovo tavolo"),
      title,
      type,
      tag("label", "", "Quota per persona · da 10 a 1.000 fiches"),
      fee,
      pass,
      hint,
      control(
        "Crea e versa la quota",
        () =>
          operate("create", {
            title: title.value.trim(),
            password: pass.value,
            fee: +fee.value,
            tournament: type.value === "tournament",
          }),
        "primary",
      ),
    );
    right.append(tag("h3", "", "Sale aperte"));
    const list = tag("div", "");
    list.id = "roomList";
    right.append(list);
    lobby.append(left, right);
    node.append(lobby);
    updateRooms();
  } else if (room.mine !== seat) {
    node.append(
      tag(
        "p",
        "advice",
        "Avete già un posto. Selezionate " +
          state.seats.find((p) => p.id === room.mine)?.name +
          " per tornare al tavolo.",
      ),
    );
  } else {
    const { players, phase, turn } = room;
    const mine = players.findIndex((p) => p.self),
      me = players[mine];
    const name = tag("div", "sectionTitle");
    name.append(
      tag("h3", "", room.name),
      tag(
        "small",
        "",
        room.tournament
          ? "Torneo · premio " + fmt(room.fee * players.length)
          : "Libera · ingresso " + fmt(room.fee),
      ),
    );
    const board = tag("div", "felt newFelt pokerFelt");
    const head = tag("div", "sectionTitle");
    const waiting = phase === "waiting",
      end = phase === "end",
      pause = phase === "pause",
      acting = turn === mine;
    const phaseName = waiting
      ? "In attesa"
      : end
        ? "Torneo concluso"
        : pause
          ? "Fine mano"
          : phase;
    const clock = tag("b", "clock");
    clock.id = "clock";
    head.append(
      tag(
        "small",
        "",
        phaseName +
          (waiting
            ? ""
            : " · Mano " +
              room.number +
              " · Bui " +
              room.bb / 2 +
              " / " +
              room.bb),
      ),
      clock,
    );
    const seats = tag("div", "pokerSeats");
    players.forEach((p, i) => {
      const group = tag(
        "div",
        "participant" +
          (i === turn ? " acting" : "") +
          (p.fold || p.left ? " faded" : ""),
      );
      group.append(
        tag(
          "strong",
          "",
          (room.button === i ? "Ⓓ " : "") +
            p.name +
            (mine === i ? " · Voi" : ""),
        ),
        tag(
          "div",
          "",
          fmt(p.stack) +
            " · " +
            (p.left
              ? "Uscito"
              : waiting
                ? "Pronto"
                : p.won
                  ? "+" + p.won
                  : p.fold
                    ? "Passo"
                    : !p.stack
                      ? "All-in"
                      : "Puntata " + p.bet),
        ),
      );
      if (!waiting)
        group.append(
          stripCards(
            "Carte di " + p.name,
            p.cards.length ? p.cards : p.in ? ["back", "back"] : [],
          ),
        );
      if (p.label) group.append(tag("span", "", p.label));
      seats.append(group);
    });
    board.append(head, seats);
    if (!waiting) {
      board.append(
        tag(
          "small",
          "",
          pause || end
            ? "Carte comuni"
            : "Piatto · " + fmt(players.reduce((n, p) => n + p.total, 0)),
        ),
        stripCards(
          "Carte comuni",
          room.board.concat(Array(5 - room.board.length).fill("back")),
        ),
      );
    }
    result(
      board,
      null,
      waiting
        ? "Da 2 a 6 giocatori · " + players[0].name + " dà il via"
        : end || pause
          ? room.news[0]
          : acting
            ? "Tocca a voi"
            : "Turno di " + players[turn].name,
    );
    const controls = tag("div", "bank pokerActions");
    if (waiting && mine === 0)
      controls.append(
        control(
          "Inizia partita",
          () => operate("start"),
          "primary",
          players.length < 2,
        ),
      );
    if (acting) {
      const due = Math.min(me.stack, room.price - me.bet),
        max = me.bet + me.stack,
        min = Math.min(max, room.price + room.raise);
      controls.append(
        control("Passo", () => operate("fold")),
        control(
          due ? "Vedo · " + due : "Check",
          () => operate("call"),
          "primary",
        ),
      );
      if (me.canRaise) {
        const n = input("number", "Totale rilancio", min);
        n.min = min;
        n.max = max;
        controls.append(
          n,
          control("Rilancia a " + min, () =>
            operate("raise", { amount: +n.value }),
          ),
          control("All-in · " + max, () => operate("raise", { amount: max })),
        );
        const raise = n.nextSibling;
        n.oninput = () => (raise.textContent = "Rilancia a " + n.value);
      }
    }
    if (!room.tournament || waiting || end || (pause && !me.stack))
      controls.append(
        control(
          waiting
            ? "Esci e ritira la quota"
            : end || room.tournament
              ? "Chiudi"
              : "Lascia il tavolo",
          () => {
            if (
              waiting ||
              pause ||
              end ||
              confirm(
                "Lasciare la mano e ritirare le fiches residue a fine giro?",
              )
            )
              operate("leave");
          },
          "",
          me.leaving,
        ),
      );
    node.append(
      name,
      board,
      controls,
      tag("p", "advice", room.news.slice(0, 4).join("   /   ")),
    );
  }
  rules(node, [
    "Ogni ospite versa la stessa quota. Per una sala privata scegliete una password di almeno 4 caratteri e comunicatela agli invitati. Senza password il tavolo è pubblico. Il primo giocatore avvia la partita.",
    "Formate la migliore mano di cinque carte con le due personali e le cinque comuni. Dopo i bui si punta prima del flop, poi dopo il flop, il turn e il river. Potete passare, vedere, fare check se non dovete nulla o rilanciare indicando il totale.",
    "Avete 45 secondi per decidere. Alla scadenza fate check se possibile, altrimenti passate. Nelle partite libere lasciate anche il tavolo a fine mano. Le mani successive iniziano dopo 10 secondi. I tavoli in attesa si chiudono con rimborso dopo 30 minuti.",
    "Nel torneo i bui partono da 10 / 20 e raddoppiano ogni cinque mani fino a 1.000 / 2.000. Dopo il via non si può ritirare la quota. Chi rimane con tutti i gettoni incassa il montepremi.",
  ]);
}
function updateRooms() {
  const list = $("roomList");
  if (!list) return;
  const rooms = state.rooms.filter((r) => r.phase === "waiting");
  if (!rooms.length) {
    list.replaceChildren(
      tag("p", "advice", "Nessun tavolo in attesa. Potete aprire il primo."),
    );
    return;
  }
  const items = rooms.map((r) => {
    const block = tag("div", "roomEntry");
    block.append(
      tag("strong", "", r.name),
      tag(
        "small",
        "",
        (r.private ? "Privato" : "Pubblico") +
          " · " +
          (r.tournament ? "Torneo" : "Libera") +
          " · " +
          r.count +
          "/6 · " +
          r.fee +
          " fiches",
      ),
    );
    const pass = input("password", "Password del tavolo");
    if (r.private) block.append(pass);
    block.append(
      control(
        "Entra · " + r.fee,
        () =>
          request("poker", { move: "join", room: r.id, password: pass.value }),
        "primary",
        r.count >= 6,
      ),
    );
    return block;
  });
  list.replaceChildren(...items);
}
setInterval(async () => {
  if (
    document.hidden ||
    busy ||
    rolling ||
    !state ||
    !extras.includes(tab) ||
    !guest()
  )
    return;
  const r = state.rooms?.find((x) => x.mine);
  if ($("clock") && r)
    $("clock").textContent =
      (r.phase === "pause"
        ? "Prossima mano · "
        : r.turn >= 0
          ? "Turno · "
          : "") +
      (r.phase === "end"
        ? ""
        : Math.max(0, Math.ceil((r.deadline - Date.now()) / 1000)) + " s");
  if (!["slot", "poker"].includes(tab) || Date.now() < nextPoll) return;
  nextPoll = Date.now() + 1400;
  const prev = state;
  try {
    const res = await fetch("api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "state",
        viewer: await forumViewer(),
        proof: await silentProof(),
      }),
      signal: AbortSignal.timeout(4500),
    });
    const fresh = (await res.json()).state;
    if (!res.ok || !fresh) throw Error();
    if (busy || prev !== state) return;
    if (tab === "slot") {
      const pool = document.querySelector(".pool");
      if (pool) pool.textContent = fmt(fresh.jackpot) + " fiches";
      return;
    }
    if (tab !== "poker") return;
    const signature = JSON.stringify(fresh.rooms);
    if (signature === roomSignature && fresh.rev === state.rev) return;
    const previous = state.rooms.find((x) => x.mine);
    const current = fresh.rooms.find((x) => x.mine);
    state = fresh;
    if (
      previous &&
      current &&
      previous.version === current.version &&
      previous.id === current.id &&
      prev.rev === fresh.rev
    ) {
      roomSignature = signature;
      return;
    }
    if (!previous && !current && prev.rev === fresh.rev) {
      if (!$("roomList")?.contains(document.activeElement)) {
        roomSignature = signature;
        updateRooms();
      }
      return;
    }
    render();
    if (current?.turn >= 0) fx("card");
  } catch {
    warn("Connessione al tavolo interrotta. Nuovo tentativo in corso.");
  }
}, 500);
