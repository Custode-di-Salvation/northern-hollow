const spaces = require("./spaces");
const read = (name) =>
  require("node:fs").readFileSync("private/" + name, "utf8");
const ids = Object.keys(spaces);
const attr = (text) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;");
const number = (n) => String(n).padStart(2, "0");
function shell(content, inside) {
  return `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><link rel="icon" href="/img/favicon.svg"><title>Private Members’ Portal</title><link rel="stylesheet" href="/css/hollow.css"><link rel="stylesheet" href="/css/members.css"><script defer src="/js/entry.js"></script><script defer src="/js/guest.js"></script></head><body class="night">
<header><a href="/">← &nbsp; Hotel</a><a href="/members/" class="brand">Grand Northern Hollow<small>Private Members’ Portal</small></a>
${inside ? '<form action="/members/logout" method="post"><button>Esci &nbsp; ↗</button></form>' : '<span class="mono">GNH</span>'}</header><main>${content}</main></body></html>`;
}
function gate() {
  return shell(`<section class="gate"><div><i class="maze"></i><small>Grand Northern Hollow · Est. 1893</small><h1>Private <em>Members</em></h1>
<form method="post" id="entry"><output aria-hidden="true">– – – – – – –</output><button class="btn">Entra &nbsp; ⟶</button><p role="status"></p></form></div></section>`);
}
function room(id) {
  const x = spaces[id],
    i = ids.indexOf(id),
    next = ids[(i + 1) % ids.length];
  const links = ids
    .map(
      (k, j) =>
        `<a href="/members/${k}/" ${id === k ? 'aria-current="page"' : ""}><small>${number(j + 1)}</small>${spaces[k].title}</a>`,
    )
    .join("");
  const src = (n, w) => "/members/" + id + "/photo/" + n + "/" + w;
  return shell(
    `<section class="club"><aside><small>Le sale &nbsp; / &nbsp; ${number(ids.length)}</small><nav aria-label="Le sale">${links}</nav></aside>
<div class="salon"><img src="${src(0, 1280)}" alt="${attr(x.captions[0])}" fetchpriority="high"><div><small>${x.tag}</small><h1>${x.title}</h1>${id === "azar" ? '<a class="btn to-tables" href="/members/azar/tavoli/">Cassa e tavoli di gioco &nbsp; ↗</a>' : ""}</div></div></section>
<div class="strip"><span aria-live="polite">${x.captions[0]}</span><div class="controls"><button aria-label="Foto precedente">⟵</button><output>01 / ${number(x.images.length)}</output><button aria-label="Foto successiva">⟶</button></div></div>
<section class="folio"><div><small>Grand Northern Hollow &nbsp; / &nbsp; ${number(i + 1)}</small><h2>${x.heading}</h2></div><div><p>${x.lead}</p><p>${x.body}</p></div></section>
<div class="proofs">${x.images.map((_, j) => `<button aria-label="${attr(x.captions[j])}" aria-pressed="${j === 0}" data-full="${src(j, 1280)}"><img loading="lazy" src="${src(j, 640)}" alt="${attr(x.captions[j])}" width="640" height="427"></button>`).join("")}</div>
${id === "onyx" ? read("lounge.html") : ""}
<a class="next" href="/members/${next}/"><small>Prossima sala</small><span>${spaces[next].title} ⟶</span></a>`,
    true,
  );
}
module.exports = { gate, room };
