const fs = require("node:fs");
module.exports = function (config) {
  for (const dir of ["css", "js", "fonts", "photos", "img/favicon.svg"])
    config.addPassthroughCopy("src/" + dir);
  const photos = require("./src/_data/photos");
  config.addFilter("caption", (key, alt) => photos[key]?.alt || alt);
  config.addFilter(
    "absolute",
    (path) =>
      new URL(path, process.env.SITE_URL || "http://127.0.0.1:1893").href,
  );
  config.addFilter("encoded", encodeURIComponent);
  config.addFilter("exists", (key) =>
    fs.existsSync("src/photos/" + key + "-1100.webp"),
  );
  config.addFilter("link", (key) => (key ? "/" + key + "/" : "/"));
  config.addFilter("schema", (p) =>
    JSON.stringify({
      "@context": "https://schema.org",
      "@type": p.id === "ember" ? "Restaurant" : "Hotel",
      name: p.title,
      ...(!p.path
        ? {
            numberOfRooms: 84,
            address: {
              "@type": "PostalAddress",
              addressRegion: "WV",
              addressCountry: "US",
              addressLocality: "Salvation",
            },
            telephone: "+13045550119",
          }
        : {}),
    }),
  );
  return { dir: { input: "src", output: "_site" } };
};
