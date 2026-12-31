const { check, shoe } = require("./games");
const slotNames = [
  "La Fortuna Ciega",
  "Blackwater",
  "The Coal Baron",
  "Room 1893",
];
const rank = (c) =>
  [
    "",
    "",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "10",
    "J",
    "Q",
    "K",
    "A",
  ].indexOf(c.slice(0, -1));
function baccarat(cards, bet) {
  check(["player", "bank", "tie"].includes(bet));
  const value = (c) => (rank(c) === 14 ? 1 : Math.min(10, rank(c)) % 10);
  const total = (h) => h.reduce((a, c) => a + value(c), 0) % 10;
  const player = [cards[0], cards[2]],
    bank = [cards[1], cards[3]];
  const b = total(bank);
  if (Math.max(total(player), b) < 8) {
    if (total(player) <= 5) player.push(cards[4]);
    const t = player.length === 3 ? value(player[2]) : null;
    if (
      t === null
        ? b <= 5
        : b <= 2 ||
          (b === 3 && t !== 8) ||
          (b === 4 && t >= 2 && t <= 7) ||
          (b === 5 && t >= 4 && t <= 7) ||
          (b === 6 && [6, 7].includes(t))
    )
      bank.push(cards[t === null ? 4 : 5]);
  }
  const a = total(player),
    d = total(bank),
    winner = a === d ? "tie" : a > d ? "player" : "bank";
  return {
    player,
    bank,
    a,
    d,
    winner,
    bet,
    mult:
      winner === bet
        ? winner === "tie"
          ? 9
          : winner === "bank"
            ? 1.95
            : 2
        : winner === "tie"
          ? 1
          : 0,
  };
}
function sicbo(dice, bet) {
  const sum = dice.reduce((a, b) => a + b),
    triple = new Set(dice).size === 1;
  const pay = {
    low: !triple && sum <= 10 ? 2 : 0,
    high: !triple && sum >= 11 ? 2 : 0,
    triple: triple ? 25 : 0,
  };
  for (let i = 1; i <= 6; i++) {
    const n = dice.filter((d) => d === i).length;
    pay["n" + i] = n ? n + 1 : 0;
    pay["t" + i] = n === 3 ? 151 : 0;
  }
  for (let i = 4; i <= 17; i++)
    pay["s" + i] =
      sum === i ? [61, 31, 18, 13, 9, 7, 7][Math.min(i, 21 - i) - 4] : 0;
  check(typeof bet === "string" && Object.hasOwn(pay, bet));
  return { dice, sum, triple, bet, mult: pay[bet] };
}
const kinds = [
  "Carta alta",
  "Coppia",
  "Colore",
  "Scala",
  "Tris",
  "Scala colore",
];
function three(cards) {
  const v = cards.map(rank).sort((a, b) => b - a),
    [a, b, c] = v;
  const flush = cards.every((x) => x.endsWith(cards[0].slice(-1)));
  const low = a === 14 && b === 3 && c === 2,
    straight = low || (a === b + 1 && b === c + 1);
  const type =
    flush && straight
      ? 5
      : a === c
        ? 4
        : straight
          ? 3
          : flush
            ? 2
            : a === b || b === c
              ? 1
              : 0;
  const score = [
    type,
    ...(low ? [3, 2, 1] : type === 1 ? [b, b, a === b ? c : a] : v),
  ].reduce((x, y) => x * 15 + y);
  return { type, score, label: kinds[type], qualifies: type > 0 || a >= 12 };
}
function resolveThree(hand, fold) {
  const a = three(hand.player),
    b = three(hand.bank);
  const bonus = [0, 0, 0, 1, 4, 5][a.type];
  const mult = fold
    ? 0
    : (!b.qualifies ? 3 : a.score > b.score ? 4 : a.score === b.score ? 2 : 0) +
      bonus;
  return {
    ...hand,
    done: true,
    playerName: a.label,
    bankName: b.label,
    bonus: fold ? 0 : bonus,
    paid: mult * hand.stake,
    result: fold
      ? "Passo"
      : !b.qualifies
        ? "Banco non qualificato"
        : a.score === b.score
          ? "Parità"
          : a.score > b.score
            ? "Mano vinta"
            : "Vince il banco",
  };
}
// Each reel has 20 physical stops. The last symbol is the shared jackpot.
const strip = [0, 1, 2, 0, 4, 1, 3, 2, 0, 5, 1, 0, 3, 4, 2, 1, 0, 2, 3, 1];
const factors = [
  [10, 14, 22, 40, 90],
  [8, 12, 24, 51, 110],
  [6, 10, 26, 60, 130],
  [4, 8, 30, 70, 152],
];
function slots(index, stops, stake, pool) {
  check(Number.isInteger(index) && index >= 0 && index < 4);
  const symbols = stops.map((i) => strip[i]);
  const triple = symbols.every((n) => n === symbols[0]);
  const jackpot = triple && symbols[0] === 5;
  const pot = pool + stake;
  // Pool is stored in tenths of a chip. Settle whole chips and carry the rest.
  const paid = jackpot
    ? Math.floor(pot / 10)
    : triple
      ? stake * factors[index][symbols[0]]
      : symbols.filter((x) => x === 5).length === 2
        ? stake * 2
        : 0;
  return {
    index,
    stops,
    symbols,
    paid,
    jackpot,
    pool: jackpot ? 10000 + (pot % 10) : pot,
  };
}
function salon({ get, pool, setPool, put }, rng, deck) {
  function view(id) {
    const data = get(id);
    if (data.three && !data.three.done) delete data.three.bank;
    return data;
  }
  function play(p, q) {
    const data = get(p.id),
      n = q.amount,
      action = q.action;
    const decision = action === "threePlay" || action === "threeFold";
    if (!decision)
      check(
        Number.isSafeInteger(n) && n >= 1 && n <= 1000 && n <= p.chips,
        "Controllate la puntata e il saldo.",
      );
    let name, hand;
    if (action === "baccarat") {
      check(n % 10 === 0, "Puntate in multipli di 10 fiches.");
      name = "Baccarat";
      hand = baccarat(deck(), q.bet);
      hand.paid = Math.round(n * hand.mult * 2) / 2;
    } else if (action === "sic") {
      name = "Sic Bo";
      hand = sicbo(
        Array.from({ length: 3 }, () => rng(6) + 1),
        q.bet,
      );
      hand.paid = n * hand.mult;
    } else if (action === "slot") {
      name = slotNames[q.index];
      hand = slots(
        q.index,
        Array.from({ length: 3 }, () => rng(20)),
        n,
        pool(),
      );
      setPool(hand.pool);
      if (hand.jackpot) name += " · Jackpot";
    } else if (action === "three") {
      check(!data.three || data.three.done, "Concludete la mano in corso.");
      check(
        n <= 500 && p.chips >= 2 * n,
        "Tenete a disposizione anche la puntata di gioco.",
      );
      const d = deck();
      data.three = {
        player: d.slice(0, 3),
        bank: d.slice(3, 6),
        done: false,
        stake: n,
      };
      p.chips -= n;
      name = "Three Card Poker · Ante";
    } else {
      check(decision && data.three && !data.three.done, "Nessuna mano aperta.");
      const fold = action === "threeFold";
      check(
        fold || p.chips >= data.three.stake,
        "Fiches insufficienti per giocare.",
      );
      const h = (data.three = resolveThree(data.three, fold));
      p.chips += h.paid - (fold ? 0 : h.stake);
      h.net = h.paid - h.stake * (fold ? 1 : 2);
      name = "Three Card Poker · " + h.result;
    }
    if (hand) {
      hand.stake = n;
      hand.net = hand.paid - n;
      p.chips += hand.net;
      data[action] = hand;
    }
    put(p.id, data);
    return name;
  }
  return { play, view, pool };
}
module.exports = {
  salon,
  rank,
  baccarat,
  sicbo,
  three,
  resolveThree,
  slots,
  factors,
  strip,
  slotNames,
};
