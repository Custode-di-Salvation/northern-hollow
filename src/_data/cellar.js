// Prezzi della casa in USD. Null indica un vino senza annata o non servito al calice.
const sections = [
  [
    "bollicine",
    "Bollicine",
    [
      [
        "Bisol1542",
        "Crede Brut",
        "Valdobbiadene Prosecco Superiore",
        2023,
        16,
        75,
      ],
      [
        "Raventós i Blanc",
        "Blanc de Blancs",
        "Conca del Riu Anoia",
        2022,
        19,
        90,
      ],
      ["Dom Pérignon", "Vintage", "Champagne", 2013, null, 625],
      ["Louis Roederer", "Cristal", "Champagne", 2015, null, 795],
    ],
  ],
  [
    "bianchi",
    "Bianchi",
    [
      ["Pazo Señorans", "Albariño", "Rías Baixas", 2023, 18, 85],
      [
        "R. López de Heredia",
        "Viña Gravonia Crianza",
        "Rioja",
        2016,
        null,
        175,
      ],
      ["Jermann", "Vintage Tunina", "Venezia Giulia", 2022, 32, 155],
      [
        "William Fèvre",
        "Montée de Tonnerre",
        "Chablis Premier Cru",
        2022,
        null,
        235,
      ],
    ],
  ],
  [
    "rosati",
    "Rosati",
    [
      ["Bodegas Muga", "Muga Rosado", "Rioja", 2023, 15, 70],
      ["Château d’Esclans", "Garrus", "Côtes de Provence", 2021, null, 295],
    ],
  ],
  [
    "spagna",
    "Rossi di Spagna",
    [
      ["Álvaro Palacios", "Les Terrasses", "Priorat", 2021, 26, 125],
      ["R. López de Heredia", "Viña Tondonia Reserva", "Rioja", 2012, 37, 180],
      ["La Rioja Alta", "Gran Reserva 904", "Rioja", 2015, 52, 255],
      ["La Rioja Alta", "Gran Reserva 904", "Rioja", 2011, null, 325],
      ["La Rioja Alta", "Gran Reserva 904", "Rioja", 2010, null, 385],
      ["Vega Sicilia", "Valbuena 5º", "Ribera del Duero", 2019, null, 495],
      ["Vega Sicilia", "Único", "Ribera del Duero", 2014, null, 1250],
    ],
  ],
  [
    "francia",
    "Rossi di Francia",
    [
      ["Louis Jadot", "Gevrey-Chambertin", "Borgogna", 2020, 43, 210],
      [
        "Château Lynch-Bages",
        "Château Lynch-Bages",
        "Pauillac",
        2016,
        null,
        445,
      ],
      [
        "Château Margaux",
        "Grand Vin du Château Margaux",
        "Margaux",
        2010,
        null,
        2350,
      ],
    ],
  ],
  [
    "italia",
    "Rossi d’Italia",
    [
      ["Marchesi Antinori", "Tignanello", "Toscana", 2020, 79, 385],
      ["Biondi-Santi", "Brunello di Montalcino", "Toscana", 2017, null, 535],
      ["Tenuta San Guido", "Sassicaia", "Bolgheri Sassicaia", 2019, null, 695],
      ["Giacomo Conterno", "Barolo Francia", "Piemonte", 2018, null, 745],
    ],
  ],
  [
    "jerez",
    "Jerez",
    [
      ["González Byass", "Tío Pepe Fino", "Jerez", null, 13, 65],
      ["Lustau", "East India Solera", "Jerez", null, 17, 95],
      ["Lustau", "Pedro Ximénez San Emilio", "Jerez", null, 19, 110],
    ],
  ],
  [
    "fine-pasto",
    "A fine pasto",
    [
      ["Blandy’s", "Bual Colheita", "Madeira", 2008, 28, 155],
      ["Graham’s", "Vintage Port", "Porto", 2011, 39, 295],
      ["Château d’Yquem", "Château d’Yquem", "Sauternes", 2015, 95, 890],
    ],
  ],
];
module.exports = sections.map(([id, title, items]) => ({
  id,
  title,
  items: items.map(([producer, label, region, year, glass, bottle]) => ({
    producer,
    label,
    region,
    year,
    glass,
    bottle: bottle.toLocaleString("en-US"),
  })),
}));
