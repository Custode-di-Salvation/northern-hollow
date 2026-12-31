const entry = document.querySelector("#entry");
if (entry)
  entry.onsubmit = async (e) => {
    e.preventDefault();
    entry.querySelector("button").disabled = true;
    const display = entry.querySelector("output");
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    entry.querySelector("p").textContent = "Verifica della tessera…";
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let code = "";
    for (const letter of "ECLISSI") {
      code += letter;
      display.textContent = code.padEnd(7, "–").split("").join(" ");
      if (!reduced) await wait(140);
    }
    entry.querySelector("p").textContent = "Benvenuti al club";
    if (!reduced) await wait(480);
    entry.submit();
  };
const proofs = [...document.querySelectorAll(".proofs button")];
if (proofs.length) {
  let index = 0;
  const hero = document.querySelector(".salon img");
  function display(n) {
    index = (n + proofs.length) % proofs.length;
    const item = proofs[index];
    hero.src = item.dataset.full;
    hero.alt = item.getAttribute("aria-label");
    document.querySelector(".strip span").textContent = hero.alt;
    document.querySelector(".controls output").textContent = [
      index + 1,
      proofs.length,
    ]
      .map((x) => String(x).padStart(2, "0"))
      .join(" / ");
    proofs.forEach((b, j) => b.setAttribute("aria-pressed", j === index));
  }
  proofs.forEach(
    (b, n) =>
      (b.onclick = () => {
        display(n);
        hero.scrollIntoView({ block: "center" });
      }),
  );
  document
    .querySelectorAll(".controls button")
    .forEach((b, n) => (b.onclick = () => display(index + (n ? 1 : -1))));
}
