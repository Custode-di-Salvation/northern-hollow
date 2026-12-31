const menuSeasons = document.getElementById("menuSeasons");
if (menuSeasons) {
  const month = new Date().getMonth(); // 0 = gennaio ... 11 = dicembre
  let season = "inverno";
  if (month >= 2 && month <= 4) season = "primavera";
  else if (month >= 5 && month <= 7) season = "estate";
  else if (month >= 8 && month <= 10) season = "autunno";

  menuSeasons.querySelectorAll(".menu-season").forEach((el) => {
    el.classList.toggle("active", el.dataset.season === season);
  });
  menuSeasons.classList.add("js-filtered");

  const labels = {
    primavera: "In tavola ora: il menù di primavera",
    estate: "In tavola ora: il menù d'estate",
    autunno: "In tavola ora: il menù d'autunno",
    inverno: "In tavola ora: il menù d'inverno",
  };
  const seasonLabel = document.getElementById("seasonLabel");
  if (seasonLabel) seasonLabel.textContent = labels[season];
}

// Widget cielo: alba, tramonto e fase lunare reali (Salvation, WV)
const skyWidget = document.getElementById("skyWidget");
if (skyWidget) {
  const LAT = 39.11072;
  const LNG = -79.499545;
  const rad = Math.PI / 180;

  // Equazione del sorgere/tramontare del sole (formula astronomica standard)
  const sunUtcHours = (date, isRising) => {
    const start = Date.UTC(date.getUTCFullYear(), 0, 0);
    const dayOfYear = Math.floor(
      (Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) -
        start) /
        86400000,
    );
    const lngHour = LNG / 15;
    const t = dayOfYear + ((isRising ? 6 : 18) - lngHour) / 24;
    const M = 0.9856 * t - 3.289;
    let L =
      M + 1.916 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 282.634;
    L = ((L % 360) + 360) % 360;
    let RA = Math.atan(0.91764 * Math.tan(L * rad)) / rad;
    RA = ((RA % 360) + 360) % 360;
    const Lquadrant = Math.floor(L / 90) * 90;
    const RAquadrant = Math.floor(RA / 90) * 90;
    RA = (RA + (Lquadrant - RAquadrant)) / 15;
    const sinDec = 0.39782 * Math.sin(L * rad);
    const cosDec = Math.cos(Math.asin(sinDec));
    const cosH =
      (Math.cos(90.833 * rad) - sinDec * Math.sin(LAT * rad)) /
      (cosDec * Math.cos(LAT * rad));
    if (cosH > 1 || cosH < -1) return null; // sole sempre sopra o sotto l'orizzonte
    let H = isRising ? 360 - Math.acos(cosH) / rad : Math.acos(cosH) / rad;
    H /= 15;
    const T = H + RA - 0.06571 * t - 6.622;
    return (((T - lngHour) % 24) + 24) % 24;
  };

  const formatUtcHours = (date, utcHours) => {
    if (utcHours === null) return "n/d";
    const d = new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
    );
    d.setUTCMinutes(Math.round(utcHours * 60));
    return d.toLocaleTimeString("it-IT", {
      timeZone: "America/New_York",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const today = new Date();
  const sunriseEl = document.getElementById("sunriseTime");
  const sunsetEl = document.getElementById("sunsetTime");
  if (sunriseEl)
    sunriseEl.textContent = formatUtcHours(today, sunUtcHours(today, true));
  if (sunsetEl)
    sunsetEl.textContent = formatUtcHours(today, sunUtcHours(today, false));

  // Fase lunare, calcolata dal ciclo sinodico rispetto a una luna nuova nota
  const synodic = 29.53058867;
  const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14);
  const diffDays = (today.getTime() - knownNewMoon) / 86400000;
  let phase = (diffDays % synodic) / synodic;
  if (phase < 0) phase += 1;
  const phaseSteps = [
    [0.02, "Luna nuova"],
    [0.24, "Luna crescente"],
    [0.26, "Primo quarto"],
    [0.49, "Gibbosa crescente"],
    [0.51, "Luna piena"],
    [0.74, "Gibbosa calante"],
    [0.76, "Ultimo quarto"],
    [0.98, "Luna calante"],
    [1.01, "Luna nuova"],
  ];
  let phaseName = "Luna piena";
  for (const [limit, name] of phaseSteps) {
    if (phase <= limit) {
      phaseName = name;
      break;
    }
  }
  const moonEl = document.getElementById("moonPhase");
  if (moonEl) moonEl.textContent = phaseName;
}
const $ = (selector) => document.querySelector(selector);
$("#open")?.addEventListener("click", () => $("#menu").showModal());
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog && e.clientX > dialog.getBoundingClientRect().right)
      dialog.close();
  });
}
function carousel(container, length, change) {
  let i = 0;
  function go(n) {
    i = (n + length) % length;
    change(i);
    container.querySelector("output").textContent = [i + 1, length]
      .map((x) => String(x).padStart(2, "0"))
      .join(" / ");
  }
  container
    .querySelectorAll("[data-step]")
    .forEach((b) => (b.onclick = () => go(i + Number(b.dataset.step))));
  container.onkeydown = (e) => {
    if (e.key === "ArrowRight") go(i + 1);
    if (e.key === "ArrowLeft") go(i - 1);
  };
  return go;
}
const hero = $("[data-gallery]");
if (hero) {
  const keys = hero.dataset.gallery.split(",");
  const img = hero.querySelector("img");
  carousel(hero, keys.length, (i) => {
    img.srcset = [640, 1100, 1800]
      .map((w) => "/photos/" + keys[i] + "-" + w + ".webp " + w + "w")
      .join(",");
    img.src = "/photos/" + keys[i] + "-1100.webp";
    img.alt = hero.dataset.alt.split("|")[i];
  });
}
const photos = document.querySelectorAll("[data-photo]");
if (photos.length) {
  const light = $("#light");
  const show = carousel(light, photos.length, (i) => {
    const img = photos[i].querySelector("img");
    light.querySelector("img").src = img.src.replace("-1100", "-1800");
    light.querySelector("img").alt = img.alt;
  });
  photos.forEach(
    (b, i) =>
      (b.onclick = () => {
        show(i);
        light.showModal();
      }),
  );
}
const params = new URLSearchParams(location.search);
if ($("#kind")) {
  const apply = () => {
    let n = 0;
    for (const card of document.querySelectorAll("[data-kind]")) {
      card.hidden =
        ($("#kind").value && card.dataset.kind !== $("#kind").value) ||
        Number(card.dataset.max) < Number($("#guests").value);
      if (!card.hidden) n++;
    }
    $("#result").textContent = n
      ? "Sistemazioni per voi · " + n
      : "Nessuna sistemazione corrisponde alla selezione. Modificate i filtri.";
  };
  if (/^[1-5]$/.test(params.get("ospiti")))
    $("#guests").value = params.get("ospiti");
  $(".filters").onchange = apply;
  apply();
}
const today = new Date();

for (const input of document.querySelectorAll("[type=date]"))
  input.min = [
    input.min,
    new Intl.DateTimeFormat("sv-SE", { timeZone: "America/New_York" }).format(
      today,
    ),
  ]
    .sort()
    .pop();
for (const form of document.querySelectorAll(".booking")) {
  const { arrivo, partenza, ospiti } = form.elements;
  if (arrivo) {
    for (const el of [arrivo, partenza, ospiti])
      if (params.has(el.name) && el.closest("#reserve"))
        el.value = params.get(el.name);
    const update = () => {
      partenza.min = arrivo.value
        ? new Date(arrivo.valueAsNumber + 86400000).toISOString().slice(0, 10)
        : arrivo.min;
      if (partenza.value < partenza.min) partenza.value = "";
    };
    form.addEventListener("change", update);
    update();
  }
  if (form.dataset.mail)
    form.onsubmit = (e) => {
      e.preventDefault();
      const body = [...new FormData(form)]
        .filter(([, v]) => v)
        .map(([k, v]) => k + " — " + v)
        .join("\n");
      location.href =
        "mailto:reception@grandnorthernhollow.com?subject=" +
        encodeURIComponent(form.dataset.mail) +
        "&body=" +
        encodeURIComponent(body);
    };
}
