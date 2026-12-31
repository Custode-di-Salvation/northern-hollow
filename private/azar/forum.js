// Include in the Salvation skin on a page with an iframe[data-el-azar].
(() => {
  if (location.origin !== "https://salvation.forumcommunity.net") return;
  const frame = document.querySelector("iframe[data-el-azar]");
  if (!frame) return;
  const target = new URL(frame.dataset.elAzar);
  if (
    target.origin !== "http://127.0.0.1:1895" ||
    target.pathname !== "/members/azar/tavoli/"
  )
    return;
  const current = () => (typeof ff_mid === "undefined" ? 0 : Number(ff_mid));
  if (!Number.isSafeInteger(current()) || current() <= 0) return;
  window.addEventListener("message", (e) => {
    if (
      e.source !== frame.contentWindow ||
      e.origin !== target.origin ||
      e.data !== "azar:viewer"
    )
      return;
    frame.contentWindow.postMessage(
      { type: "azar:viewer", uid: current() },
      target.origin,
    );
  });
  frame.src = target.href;
})();
