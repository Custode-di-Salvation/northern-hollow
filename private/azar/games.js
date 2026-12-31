const red = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
const chips = [1, 5, 25, 100, 500, 1000];
const limit = 1000;
class Invalid extends Error {}
function check(condition, message = "Operazione non valida.") {
  if (!condition) throw new Invalid(message);
}
const color = (n) => (n === 0 ? "verde" : red.includes(n) ? "rosso" : "nero");
function payout(key, n) {
  if (/^(0|[1-9]|[12]\d|3[0-6])$/.test(key)) return n === Number(key) ? 36 : 0;
  const wins = {
    rosso: red.includes(n),
    nero: !red.includes(n),
    pari: n % 2 === 0,
    dispari: n % 2 === 1,
    basso: n <= 18,
    alto: n >= 19,
  };
  if (Object.hasOwn(wins, key)) return n && wins[key] ? 2 : 0;
  check(/^(d|c)[123]$/.test(key), "Puntata non riconosciuta.");
  return n &&
    (key === "d" + Math.ceil(n / 12) || key === "c" + (((n - 1) % 3) + 1))
    ? 3
    : 0;
}
function score(cards) {
  let points = 0,
    aces = 0;
  for (const card of cards) {
    const rank = card.slice(0, -1);
    if (rank === "A") aces++;
    points += rank === "A" ? 1 : Number(rank) || 10;
  }
  return aces && points <= 11 ? points + 10 : points;
}
function shoe(rng) {
  const cards = [];
  for (const suit of ["♠", "♥", "♦", "♣"])
    for (const rank of ["A", 2, 3, 4, 5, 6, 7, 8, 9, 10, "J", "Q", "K"])
      cards.push(rank + suit);
  for (let i = cards.length - 1; i > 0; i--) {
    const j = rng(i + 1);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}
function finish(p) {
  const h = p.hand,
    a = score(h.player),
    b = score(h.dealer);
  const natural = a === 21 && h.player.length === 2,
    bank = b === 21 && h.dealer.length === 2;
  let factor;
  if (natural || bank) factor = natural && bank ? 1 : natural ? 2.5 : 0;
  else factor = a > 21 ? 0 : b > 21 || a > b ? 2 : a === b ? 1 : 0;
  h.done = true;
  h.result =
    natural && factor > 1
      ? "Blackjack!"
      : bank && !natural
        ? "Blackjack del banco"
        : a > 21
          ? "Avete sballato"
          : b > 21
            ? "Il banco sballa"
            : factor === 2
              ? "Mano vinta"
              : factor === 1
                ? "Parità"
                : "Vince il banco";
  h.net = h.stake * (factor - 1);
  p.chips += h.stake * factor;
  delete h.deck;
}
function play(p, q, deck) {
  const stake = q.amount;
  if (q.action === "deal") {
    check(!p.hand || p.hand.done, "Concludete prima la mano in corso.");
    check(
      Number.isSafeInteger(stake) && stake >= 1 && stake <= limit,
      "Puntata da 1 a 1.000 fiches intere.",
    );
    check(p.chips >= stake, "Fiches insufficienti.");
    const cards = deck();
    p.chips -= stake;
    const h = (p.hand = {
      stake,
      deck: cards,
      player: [],
      dealer: [],
      done: false,
    });
    for (let i = 0; i < 2; i++) {
      h.player.push(cards.pop());
      h.dealer.push(cards.pop());
    }
    if (score(h.player) === 21 || score(h.dealer) === 21) finish(p);
    return;
  }
  const h = p.hand;
  check(h && !h.done, "Nessuna mano aperta.");
  if (q.action === "double") {
    check(
      h.player.length === 2 && h.stake <= p.chips && h.stake * 2 <= limit,
      "Raddoppio non disponibile.",
    );
    p.chips -= h.stake;
    h.stake *= 2;
  }
  if (q.action !== "stand") h.player.push(h.deck.pop());
  if (q.action === "hit" && score(h.player) < 21) return;
  if (score(h.player) <= 21)
    while (score(h.dealer) < 17) h.dealer.push(h.deck.pop());
  finish(p);
}
function publicHand(hand) {
  if (!hand) return null;
  const { player, dealer, stake, done, result, net } = hand;
  const shown = done ? dealer : dealer.slice(0, 1);
  return {
    player,
    dealer: shown,
    stake,
    done,
    result,
    net,
    playerScore: score(player),
    dealerScore: score(shown),
  };
}
function round(p, q, rng, deck = () => shoe(rng)) {
  let reason;
  switch (q.action) {
    case "spin": {
      check(
        Array.isArray(q.bets) && q.bets.length > 0 && q.bets.length <= limit,
      );
      let stake = 0;
      for (const bet of q.bets) {
        check(bet && typeof bet.key === "string" && chips.includes(bet.amount));
        payout(bet.key, 0);
        stake += bet.amount;
      }
      check(
        stake <= limit && stake <= p.chips,
        "La puntata supera il saldo o il limite del tavolo.",
      );
      const n = rng(37);
      const paid = q.bets.reduce(
        (sum, b) => sum + b.amount * payout(b.key, n),
        0,
      );
      p.chips += paid - stake;
      p.wheel = {
        n,
        color: color(n),
        stake,
        paid,
        net: paid - stake,
        bets: q.bets,
        recent: [n, ...(p.wheel?.recent || [])].slice(0, 10),
      };
      reason = "Roulette · " + n + " " + color(n);
      break;
    }
    case "deal":
    case "hit":
    case "stand":
    case "double": {
      play(p, q, deck);
      reason =
        "Blackjack · " +
        (p.hand.result || (q.action === "deal" ? "Puntata" : "Carta"));
      break;
    }
    default:
      throw new Invalid("Operazione non riconosciuta.");
  }
  return reason;
}
module.exports = {
  round,
  red,
  chips,
  limit,
  Invalid,
  check,
  publicHand,
  shoe,
  score,
  payout,
};
