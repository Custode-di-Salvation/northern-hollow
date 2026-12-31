// Prezzi in USD per 45 ml. La terza colonna indica la selezione del fumoir.
const spirits = [
  [
    "bourbon",
    "Bourbon",
    [
      ["Buffalo Trace Kentucky Straight", 22, true],
      ["Four Roses Single Barrel", 24, true],
      ["Woodford Reserve Double Oaked", 26, true],
      ["Eagle Rare 10 anni", 30, true],
      ["Blanton’s Original Single Barrel", 34, true],
      ["Pappy Van Winkle’s Family Reserve 15 anni", 85, true],
    ],
  ],
  [
    "rye",
    "Rye whiskey",
    [
      ["Sazerac Rye", 18, true],
      ["Michter’s US★1 Single Barrel Rye", 23, true],
      ["High West Rendezvous Rye", 26],
      ["WhistlePig Small Batch Rye 10 anni", 32, true],
    ],
  ],
  [
    "scozia",
    "Single malt scozzesi",
    [
      ["Talisker 10 anni", 24],
      ["Ardbeg Uigeadail", 32, true],
      ["Lagavulin 16 anni", 36, true],
      ["Highland Park 18 anni", 46, true],
      ["The Macallan Sherry Oak 18 anni", 48, true],
      ["Glenmorangie Signet", 65],
    ],
  ],
  [
    "irlanda",
    "Irlanda e Giappone",
    [
      ["Redbreast 12 anni", 24, true],
      ["Nikka From the Barrel", 28, true],
      ["Hibiki Japanese Harmony", 36],
      ["The Yamazaki 12 anni", 54, true],
    ],
  ],
  [
    "cognac",
    "Cognac e brandy",
    [
      ["Ferrand 1840 Original Formula", 19],
      ["Cardenal Mendoza Clásico Solera Gran Reserva", 24, true],
      ["Delamain Pale & Dry XO", 44, true],
      ["Rémy Martin XO", 52, true],
      ["Hennessy Paradis", 190, true],
    ],
  ],
  [
    "rum",
    "Rum",
    [
      ["Diplomático Reserva Exclusiva", 18, true],
      ["Appleton Estate 12 Rare Casks", 21, true],
      ["Ron Zacapa N.º 23", 24, true],
      ["El Dorado 15 anni", 26, true],
    ],
  ],
  [
    "agave",
    "Tequila e mezcal",
    [
      ["Fortaleza Reposado", 27],
      ["Del Maguey Chichicapa", 29],
      ["Clase Azul Reposado", 46],
      ["Don Julio 1942", 52],
    ],
  ],
  [
    "gin",
    "Gin e vodka",
    [
      ["Gin Mare", 17],
      ["The Botanist Islay Dry Gin", 18],
      ["Monkey 47 Schwarzwald Dry Gin", 24],
      ["Chopin Potato Vodka", 17],
      ["Belvedere Organic Vodka", 18],
    ],
  ],
  [
    "riserva",
    "Dalla riserva",
    [
      ["Grappa Nonino Riserva 8 anni", 32, true],
      [
        "Riserva di quercia bianca appalachiana",
        115,
        false,
        "Oltre quarant’anni di affinamento. Selezione della casa.",
      ],
    ],
  ],
];
// Marca, vitola, lunghezza in mm, cepo, prezzo per singolo sigaro.
const humidor = [
  [
    "dominicana",
    "Repubblica Dominicana",
    [
      ["Arturo Fuente", "Hemingway Short Story", 102, 49, 21],
      ["Arturo Fuente", "Don Carlos Robusto", 127, 50, 29],
      ["Fuente Fuente", "OpusX Robusto", 133, 50, 38],
      ["Ashton", "VSG Robusto", 140, 50, 34],
      ["Davidoff", "Signature N.º 2", 152, 38, 39],
      ["Davidoff", "Aniversario Special R", 124, 50, 45],
      ["Davidoff", "Nicaragua Toro", 140, 54, 46],
      ["E.P. Carrillo", "Encore Majestic", 137, 52, 28],
      ["La Flor Dominicana", "Andalusian Bull", 165, "52–64", 56],
    ],
  ],
  [
    "nicaragua",
    "Nicaragua",
    [
      ["Oliva", "Serie G Churchill", 178, 50, 19],
      ["Oliva", "Serie V Melanio Figurado", 165, 52, 36],
      ["Padrón", "1964 Anniversary Exclusivo", 140, 50, 32],
      ["Padrón", "Serie 1926 N.º 9 Maduro", 133, 56, 48],
      ["My Father", "Le Bijou 1922 Torpedo Box Pressed", 156, 52, 33],
      ["Drew Estate", "Liga Privada N.º 9 Toro", 152, 52, 39],
      ["Perdomo", "10th Anniversary Champagne Epicure", 152, 54, 25],
    ],
  ],
  [
    "honduras",
    "Honduras",
    [
      ["Alec Bradley", "Prensado Churchill", 178, 48, 29],
      ["Rocky Patel", "Decade Robusto", 127, 50, 28],
    ],
  ],
  [
    "cuba",
    "Cuba",
    [
      ["Cohiba", "Robustos", 124, 50, 110],
      ["Montecristo", "N.º 2", 156, 52, 72],
    ],
  ],
];
const cocktails = {
  kiln: [
    ["Kiln Old Fashioned", 20, "Bourbon locale e bitter d’arancia bruciata."],
    ["Sidecar d’annata", 19, "Cognac, Cointreau e limone fresco."],
    ["Vieux Carré", 19, "Rye, cognac, vermouth e un velo di assenzio."],
    [
      "Blackwater Martini",
      22,
      "Gin, vermouth secco, salamoia d’oliva e scorza di limone.",
    ],
    [
      "Cordovano",
      21,
      "Mezcal, sherry oloroso, arancia rossa e bitter al cacao.",
    ],
    [
      "After the Recital",
      20,
      "Rum, caffè espresso, liquore alla nocciola e sale.",
    ],
  ],
  coalbox: [
    [
      "Old Fashioned d’annata",
      19,
      "Bourbon della casa e bitter d’arancia affumicata.",
    ],
    ["Sazerac della Coalbox", 19, "Rye whiskey, bitter e un velo di assenzio."],
    [
      "Manhattan al rye",
      18,
      "Vermouth rosso e ciliegie sotto whiskey della casa.",
    ],
    [
      "Hot Toddy invernale",
      16,
      "Whiskey, miele locale, chiodi di garofano e scorza di limone.",
    ],
  ],
};
function selection(room) {
  const lounge = room === "coalbox";
  const list = spirits
    .map(([id, title, items]) => ({
      id,
      title,
      items: items
        .filter((row) => !lounge || row[2])
        .map(([name, price, , note]) => ({ name, price, note })),
    }))
    .filter((group) => group.items.length);
  if (lounge)
    list
      .at(-1)
      .items.push({
        name: "Riserva della casa",
        price: 28,
        note: "Affinata nelle botti della nostra cantina.",
      });
  list.push({
    id: "cocktail",
    title: lounge ? "Cocktail da fumoir" : "Cocktail del Kiln",
    items: cocktails[room].map(([name, price, note]) => ({
      name,
      price,
      note,
    })),
  });
  return list;
}
module.exports = {
  kiln: selection("kiln"),
  coalbox: selection("coalbox"),
  humidor: humidor.map(([id, title, items]) => ({
    id,
    title,
    items: items.map(([brand, format, length, ring, price]) => ({
      brand,
      format,
      length,
      ring,
      price,
    })),
  })),
};
