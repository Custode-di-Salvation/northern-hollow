const { rank } = require("./salon");
const { check } = require("./games");
const labels = [
  "Carta alta",
  "Coppia",
  "Doppia coppia",
  "Tris",
  "Scala",
  "Colore",
  "Full",
  "Poker",
  "Scala colore",
];
function five(cards) {
  const v = cards.map(rank).sort((a, b) => b - a);
  const freq = (n) => v.filter((x) => x === n).length;
  const unique = [...new Set(v)].sort((a, b) => freq(b) - freq(a) || b - a);
  const flush = cards.every((c) => c.slice(-1) === cards[0].slice(-1));
  const high =
    unique.length === 5
      ? v[0] - v[4] === 4
        ? v[0]
        : v.join() === "14,5,4,3,2"
          ? 5
          : 0
      : 0;
  const m = freq(unique[0]),
    k = freq(unique[1]);
  const type =
    high && flush
      ? 8
      : m === 4
        ? 7
        : m === 3 && k === 2
          ? 6
          : flush
            ? 5
            : high
              ? 4
              : m === 3
                ? 3
                : m === 2 && k === 2
                  ? 2
                  : m === 2
                    ? 1
                    : 0;
  const keys = high ? [high] : unique;
  let score = type;
  for (let i = 0; i < 5; i++) score = score * 15 + (keys[i] || 0);
  return { score, label: labels[type] };
}
function best(cards) {
  let win;
  for (let i = 0; i < 6; i++)
    for (let j = i + 1; j < 7; j++) {
      const h = five(cards.filter((_, k) => k !== i && k !== j));
      if (!win || h.score > win.score) win = h;
    }
  return win;
}
function after(r, start, pred) {
  for (let i = 1; i <= r.players.length; i++) {
    const j = (i + start) % r.players.length;
    if (pred(r.players[j])) return j;
  }
  return -1;
}
const live = (p) => p.in && !p.fold;
const active = (p) => live(p) && p.stack > 0;
const playing = (p) => p.stack > 0 && !p.left;
const log = (r, text) => {
  r.news = [text, ...r.news].slice(0, 8);
};
function put(p, n) {
  const amount = Math.min(n, p.stack);
  p.stack -= amount;
  p.total += amount;
  p.bet += amount;
}
function settle(r) {
  const alive = r.players.filter(live);
  r.show = alive.length > 1;
  if (r.show) for (const p of alive) p.hand = best(p.cards.concat(r.board));
  const levels = [...new Set(r.players.map((p) => p.total))].sort(
    (a, b) => a - b,
  );
  let prior = 0;
  for (const level of levels) {
    if (!level) continue;
    const contributors = r.players.filter((p) => p.total >= level);
    let pot = contributors.length * (level - prior);
    prior = level;
    const eligible = contributors.filter(live);
    if (!eligible.length || contributors.length === 1) {
      for (const p of contributors) p.stack += pot / contributors.length;
      continue;
    }
    const winners =
      eligible.length === 1
        ? eligible
        : eligible.filter(
            (p) => !eligible.some((x) => x.hand.score > p.hand.score),
          );
    const share = Math.floor(pot / winners.length);
    let remainder = pot % winners.length;
    for (let j = 1; j <= r.players.length; j++) {
      const p = r.players[(r.button + j) % r.players.length];
      if (!winners.includes(p)) continue;
      const win = share + (remainder-- > 0 ? 1 : 0);
      p.stack += win;
      p.won += win;
    }
  }
  for (const p of alive)
    if (p.won)
      log(
        r,
        p.name + " incassa " + p.won + (p.hand ? " · " + p.hand.label : ""),
      );
  r.phase = "pause";
  r.turn = -1;
  delete r.deck;
}
function advance(r, start) {
  const all = r.players;
  while (true) {
    if (all.filter(live).length === 1) return settle(r);
    const count = all.filter(active).length;
    const next = after(
      r,
      start,
      (p) => active(p) && (p.bet < r.price || (count > 1 && p.acted === null)),
    );
    if (next !== -1) {
      r.turn = next;
      return;
    }
    if (r.board.length === 5) return settle(r);
    r.deck.pop();
    r.board.push(...r.deck.splice(r.board.length ? -1 : -3));
    r.phase = ["", "", "", "Flop", "Turn", "River"][r.board.length];
    r.price = 0;
    r.raise = r.bb;
    for (const p of all) {
      p.bet = 0;
      p.acted = null;
    }
    start = r.button;
  }
}
function begin(r, deck) {
  const all = r.players;
  check(all.filter(playing).length >= 2, "Servono almeno due giocatori.");
  r.number++;
  r.phase = "Preflop";
  r.deck = deck();
  r.board = [];
  r.show = false;
  r.button = after(r, r.button, playing);
  r.bb = r.tournament
    ? Math.min(2000, 20 * 2 ** Math.floor((r.number - 1) / 5))
    : 2;
  r.raise = r.price = r.bb;
  for (const p of all) {
    p.in = playing(p);
    p.cards = p.in ? r.deck.splice(-2) : [];
    Object.assign(p, {
      fold: false,
      total: 0,
      bet: 0,
      acted: null,
      won: 0,
      hand: null,
    });
  }
  const sb =
    all.filter(playing).length === 2 ? r.button : after(r, r.button, playing);
  const big = after(r, sb, playing);
  put(all[sb], r.bb / 2);
  put(all[big], r.bb);
  log(r, "Mano " + r.number + " · bui " + r.bb / 2 + " / " + r.bb);
  advance(r, big);
}
function move(r, index, action, n) {
  check(r.turn === index && index >= 0, "Attendete il vostro turno.");
  const p = r.players[index],
    due = r.price - p.bet;
  if (action === "fold") p.fold = true;
  else if (action === "call") put(p, due);
  else {
    check(
      action === "raise" &&
        Number.isSafeInteger(n) &&
        n > r.price &&
        n <= p.bet + p.stack,
      "Rilancio non valido.",
    );
    check(
      r.players.filter(active).length > 1 &&
        (p.acted === null || r.price - p.acted >= r.raise),
      "Rilancio non disponibile.",
    );
    const diff = n - r.price;
    check(
      diff >= r.raise || n === p.bet + p.stack,
      "Rilancio inferiore al minimo.",
    );
    r.raise = Math.max(diff, r.raise);
    r.price = n;
    put(p, n - p.bet);
  }
  p.acted = r.price;
  log(
    r,
    p.name +
      " · " +
      (p.fold
        ? "Passo"
        : !p.stack
          ? "All-in " + p.bet
          : action === "raise"
            ? "Rilancio a " + n
            : due
              ? "Vedo " + p.bet
              : "Check"),
  );
  advance(r, index);
}
function poker(
  { rooms, store, remove, credit, newId, password, matches },
  deck,
  now = Date.now,
) {
  function save(r, keepClock = false) {
    r.version++;
    if (!keepClock)
      r.deadline =
        now() + (r.turn >= 0 ? 45000 : r.phase === "pause" ? 10000 : 1800000);
    store(r);
  }
  function retire(r, p) {
    if (!p.left && (!r.tournament || !r.number))
      credit(p, r.tournament ? r.fee : p.stack, "Hold’em · uscita");
    p.left = true;
    p.stack = 0;
  }
  function finish(r, keepClock = false) {
    if (r.phase === "pause") {
      if (r.tournament) {
        const rest = r.players.filter(playing);
        if (rest.length === 1) {
          const prize = r.fee * r.players.length;
          credit(rest[0], prize, "Torneo · " + r.name);
          log(r, rest[0].name + " vince il torneo · " + prize + " fiches");
          r.phase = "end";
        }
      } else {
        for (const p of r.players) if (p.leaving || !p.stack) retire(r, p);
      }
    }
    if (!r.players.some((p) => !p.left)) {
      remove(r.id);
      return;
    }
    save(r, keepClock);
  }
  function tick() {
    for (const r of rooms()) {
      if (r.deadline > now()) continue;
      if (r.turn >= 0) {
        const p = r.players[r.turn];
        if (!r.tournament) p.leaving = true;
        move(r, r.turn, p.bet === r.price ? "call" : "fold");
      } else if (r.phase === "pause") {
        if (!r.tournament) {
          const dealer = r.players[r.button];
          r.players = r.players.filter(playing);
          r.button = r.players.indexOf(dealer);
        }
        if (r.players.filter(playing).length >= 2) begin(r, deck);
        else {
          r.phase = "waiting";
          r.board = [];
          r.button = -1;
          for (const p of r.players) {
            p.cards = [];
            p.total = p.bet = p.won = 0;
          }
        }
      } else {
        if (r.phase === "waiting")
          for (const p of r.players)
            credit(p, r.tournament ? r.fee : p.stack, "Hold’em · rimborso");
        remove(r.id);
        continue;
      }
      finish(r);
    }
  }
  function lobby(account) {
    return rooms().map((r) => {
      const me = r.players.find((p) => p.account === account && !p.left);
      const summary = {
        id: r.id,
        name: r.name,
        private: !!r.secret,
        tournament: r.tournament,
        fee: r.fee,
        count: r.players.filter((p) => !p.left).length,
        phase: r.phase,
        version: r.version,
        mine: me?.id,
      };
      if (!me) return summary;
      return {
        ...summary,
        board: r.board,
        number: r.number,
        news: r.news,
        button: r.button,
        turn: r.turn,
        bb: r.bb,
        price: r.price,
        raise: r.raise,
        deadline: r.deadline,
        players: r.players.map((p) => ({
          id: p.id,
          self: p === me,
          canRaise:
            p === me &&
            p.bet + p.stack > r.price &&
            r.players.filter(active).length > 1 &&
            (p.acted === null || r.price - p.acted >= r.raise),
          name: p.name,
          stack: p.stack,
          bet: p.bet,
          total: p.total,
          fold: p.fold,
          left: p.left,
          won: p.won,
          leaving: p.leaving,
          in: p.in,
          cards: p === me || (r.show && live(p)) ? p.cards : [],
          label: p.hand?.label,
        })),
      };
    });
  }
  function act(account, p, q) {
    const list = rooms();
    let r = list.find((x) => x.id === q.room);
    const join = q.move === "create" || q.move === "join";
    if (join) {
      check(
        !list.some((x) =>
          x.players.some((y) => y.account === account && !y.left),
        ),
        "Siete già iscritti a un tavolo.",
      );
      check(typeof q.password === "string" && q.password.length <= 80);
      if (q.move === "create") {
        check(
          list.length < 50 &&
            typeof q.title === "string" &&
            q.title.trim().length >= 2 &&
            q.title.length <= 32,
          "Scegliete un nome per il tavolo.",
        );
        check(
          Number.isSafeInteger(q.fee) && q.fee >= 10 && q.fee <= 1000,
          "Quota da 10 a 1.000 fiches.",
        );
        check(
          !q.password || q.password.length >= 4,
          "Usate almeno 4 caratteri per la password.",
        );
        const id = newId();
        r = {
          id,
          name: q.title.trim(),
          fee: q.fee,
          tournament: q.tournament === true,
          secret: q.password ? password(q.password, id) : null,
          phase: "waiting",
          version: 0,
          number: 0,
          button: -1,
          board: [],
          players: [],
          turn: -1,
          news: [],
        };
      } else {
        check(
          r && r.phase === "waiting" && r.players.length < 6,
          "Tavolo non disponibile.",
        );
        if (r.secret)
          check(
            matches(password(q.password, r.id), r.secret),
            "Password non valida.",
          );
      }
      check(p.chips >= r.fee, "Fiches insufficienti.");
      p.chips -= r.fee;
      r.players.push({
        account,
        id: p.id,
        name: p.name,
        stack: r.tournament ? 1000 : r.fee,
        cards: [],
        total: 0,
        bet: 0,
      });
      log(r, p.name + " si accomoda");
      save(r);
      return (r.tournament ? "Iscrizione · " : "Ingresso · ") + r.name;
    }
    check(
      r && q.version === r.version,
      "Il tavolo è cambiato. Aggiornate la sala.",
    );
    const i = r.players.findIndex(
      (x) => x.id === p.id && x.account === account && !x.left,
    );
    check(i >= 0);
    const me = r.players[i];
    const priorTurn = r.turn;
    check(!me.leaving);
    if (q.move === "start") {
      check(
        r.phase === "waiting" && i === 0,
        "Solo il primo giocatore può iniziare.",
      );
      begin(r, deck);
    } else if (q.move === "leave") {
      check(
        !r.tournament ||
          !r.number ||
          (!me.stack && r.phase === "pause") ||
          r.phase === "end",
        "Un torneo in corso termina con l’eliminazione.",
      );
      if (r.phase === "waiting" || r.phase === "pause" || r.phase === "end") {
        if (r.phase !== "end" && (!r.tournament || !r.number))
          p.chips += r.tournament ? r.fee : me.stack;
        if (r.phase === "waiting") {
          r.players.splice(i, 1);
          if (r.button >= i) r.button--;
        } else {
          me.left = true;
          me.stack = 0;
        }
      } else {
        me.leaving = true;
        if (r.turn === i) move(r, i, "fold");
        else if (active(me)) {
          me.fold = true;
          advance(r, r.turn - 1);
        }
      }
      log(r, me.name + " lascia il tavolo");
    } else move(r, i, q.move, q.amount);
    finish(r, q.move === "leave" && priorTurn >= 0 && priorTurn === r.turn);
    return "Hold’em · " + r.name;
  }
  return { tick, lobby, act };
}
module.exports = { poker, best, five, begin, move, settle };
