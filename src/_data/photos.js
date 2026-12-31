// The order follows the numbered photographs within each room or venue.
const photos = {};
function series(key, captions, room = false) {
  captions.split("|").forEach((alt, i) => {
    photos[key + (room && !i ? "" : i + 1)] = { alt };
  });
}
series(
  "estate",
  "La tenuta e il labirinto sopra il Blackwater River|La facciata vista dal giardino|Le poltrone sulla terrazza d’ingresso|Le porte in legno del portico|Il padiglione tra le siepi|La valle dal padiglione panoramico|Busto in pietra lungo il sentiero|Il cancello del labirinto|Le siepi e le sculture nel labirinto|La meridiana di pietra al centro del labirinto",
);
series(
  "gallery",
  "La sala espositiva fra le alte finestre|I tavoli della sala da ballo|La tavola per i ricevimenti|Pianoforte e sedute da concerto|I dipinti esposti nella sala storica|El jardín de las horas, allegoria ambientata in un giardino al crepuscolo|Lampadari a più livelli",
);
series(
  "spa",
  "Corsia della piscina sotto le volte in pietra|Il banco della spa|La vasca interna e le arcate|Panche in legno nella sauna|La sala per i trattamenti|Lettini davanti al camino|Vapore sulla vasca esterna|Terrazza innevata e acqua termale|La sala per il movimento",
);
series(
  "ember",
  "I tavoli accanto alle vetrate|Un tavolo per due|La sala con camino|Pietanze servite a tavola|Le bottiglie nella sala da pranzo|La cucina del ristorante",
);
series(
  "kiln",
  "Il lungo bancone illuminato|Gli sgabelli davanti alle bottiglie|Le sedute in velluto|Un tavolino nella nicchia|Il pianoforte nel salone|Due cocktail sul marmo rosso",
);
series(
  "coalbox",
  "Il salotto del cigar lounge|Poltrone in cuoio e divano verde|Gli scaffali dell’humidor|Il mobile bar|La parete con le opere incorniciate|Un bicchiere accanto alla poltrona",
);
series(
  "bodega",
  "Ingresso ad arco|Il tavolo della Rotonda|Tavola per la degustazione|Il corridoio della cantina|La Reserva Privada di Isabel|Il salotto per le degustazioni private|La postazione del sommelier|Anfore di terracotta|Natura morta con frutta",
);
for (const [id, caption] of Object.entries({
  attic:
    "Letto sotto le capriate|Lo scrittoio nell’abbaino|Il bagno mansardato",
  woodland: "La camera affacciata sul bosco|La doccia in piastrelle verdi",
  woodlandtwin:
    "Due letti con tessili color salvia|Bagno con rivestimento ardesia",
  chestnut: "Letto e travi in castagno|Vasca e lavabo",
  grand: "Letto e salotto granata|Bagno in marmo rosso",
  blackwater:
    "Salotto con vetrate sul bosco|La camera verde|La vasca davanti alla finestra",
  collector:
    "Il salotto con i dipinti|Camera con testiera imbottita|Il bagno in pietra",
  family:
    "Soggiorno e tavola da pranzo|Prima camera|Seconda camera con letti separati|La kitchenette|Il bagno con vasca|Il bagno con doccia",
  horne:
    "Grand Salon|La camera padronale|Il bagno padronale|La cabina armadio|La terrazza sopra la valle",
}))
  series("room" + id, caption, true);
module.exports = photos;
