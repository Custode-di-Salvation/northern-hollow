const test = require("node:test");
const assert = require("node:assert/strict");
const { casino } = require("./casino");
const { baccarat, sicbo, three, slots } = require("./salon");
const { best, settle } = require("./poker");
function setup(t, options = {}) {
  let time = 0;
  const c = casino(":memory:", { now: () => time, ...options });
  t.after(() => c.close());
  const read = (id) => c.api(id, { action: "state" })[1].state;
  function act(id, action, params = {}, expected = 200) {
    const state = read(id);
    const [code, res] = c.api(id, {
      seat: state.seats[0]?.id,
      action,
      rev: state.rev,
      ...params,
    });
    assert.equal(code, expected, res.error);
    return res.state;
  }
  for (const id of ["A", "B", "C"]) {
    act(id, "join", { name: "Guest " + id });
    act(id, "buy", { amount: 200 });
  }
  const room = () => read("A").rooms[0];
  const play = (id, move, params = {}, code = 200) =>
    act(
      id,
      "poker",
      {
        room: room()?.id,
        version: room()?.version,
        move,
        password: "rose",
        title: "Salotto",
        fee: 50,
        ...params,
      },
      code,
    );
  return { act, read, play, room, tick: (n) => (time += n) };
}
test("Punto banco · naturali, terza carta, parità e commissione", () => {
  assert.equal(baccarat(["A♥", "9♥", "3♥", "Q♦"], "bank").mult, 1.95);
  const hand = baccarat(["A♥", "3♣", "3♥", "K♠", "8♦", "J♥"], "player");
  assert.equal(hand.bank.length, 2);
  assert.equal(hand.player.length, 3);
  assert.equal(baccarat(["8♥", "8♣", "K♦", "K♥"], "tie").mult, 9);
  assert.equal(baccarat(["8♥", "8♣", "K♦", "K♥"], "player").mult, 1);
});
test("Sic Bo · estremi, esclusione tris e multipli", () => {
  assert.equal(sicbo([2, 2, 2], "low").mult, 0);
  assert.equal(sicbo([6, 6, 6], "t6").mult, 151);
  assert.equal(sicbo([5, 5, 4], "n5").mult, 3);
  assert.equal(sicbo([1, 1, 2], "s4").mult, 61);
  assert.throws(() => sicbo([1, 2, 3], "unknown"));
});
test("Three Card · graduatoria, segretezza e pagamento singolo", (t) => {
  assert(three(["A♣", "2♣", "3♣"]).score > three(["A♦", "A♣", "A♥"]).score);
  const { act } = setup(t, {
    deck: () => ["A♣", "2♣", "3♣", "2♥", "4♠", "8♣"],
  });
  const seat = act("A", "three", { amount: 10 }).seats[0];
  assert.equal(seat.salon.three.bank, undefined);
  assert.equal(seat.chips, 190);
  act("A", "three", { amount: 1 }, 400);
  assert.equal(act("A", "threePlay").seats[0].chips, 260);
  act("A", "threePlay", {}, 400);
  act("A", "three", { amount: 10 });
  assert.equal(act("A", "threeFold").seats[0].chips, 250);
});
test("Jackpot condiviso fra macchine, incasso e ripartenza", (t) => {
  const rngs = [1, 3, 7, 9, 9, 9];
  const { act, read } = setup(t, { rng: () => rngs.shift() });
  act("A", "slot", { index: 0, amount: 10 });
  assert.equal(read("B").jackpot, 1001);
  const b = act("B", "slot", { index: 3, amount: 10 });
  assert.equal(b.seats[0].chips, 1192);
  assert.equal(read("A").jackpot, 1000);
  assert.equal(slots(2, [1, 9, 9], 5, 10000).paid, 10);
});
test("Hold’em · quinte basse e piatti laterali", () => {
  assert.equal(best(["A♠", "2♣", "3♠", "4♥", "5♦", "7♣", "9♥"]).label, "Scala");
  const players = [
    ["A♥", "A♦"],
    ["K♥", "K♦"],
    ["J♥", "J♦"],
  ].map((cards, i) => ({
    cards,
    total: [10, 30, 40][i],
    in: true,
    stack: 0,
    won: 0,
  }));
  settle({
    players,
    board: ["2♥", "4♦", "6♠", "8♣", "10♣"],
    button: 2,
    news: [],
  });
  assert.deepEqual(
    players.map((p) => p.stack),
    [30, 40, 10],
  );
});
test("Hold’em · password, turni, carte coperte, ripetizioni e rimborso", (t) => {
  const { read, play, room, tick } = setup(t);
  play("A", "create");
  play("B", "join", { password: "errata" }, 400);
  play("B", "join");
  play("A", "start");
  const r = room();
  assert.equal(r.players[1].cards.length, 0);
  assert(!JSON.stringify(r).match(/deck|secret|account/));
  assert.equal(read("B").rooms[0].players[1].cards.length, 2);
  assert.equal(read("C").rooms[0].players, undefined);
  play("B", "call", {}, 400);
  play("A", "call");
  play("B", "call", { version: r.version }, 400);
  play("B", "call");
  assert.equal(room().board.length, 3);
  play("B", "fold");
  assert.equal(room().phase, "pause");
  play("B", "leave");
  play("A", "leave");
  assert.equal(read("A").seats[0].chips + read("B").seats[0].chips, 400);
  play("A", "create");
  tick(1800001);
  assert.equal(room(), undefined);
  assert.equal(read("A").seats[0].chips, 202);
});
test("Torneo · quota unica, all-in, montepremi, impossibilità di doppia riscossione", (t) => {
  const { play, room, read } = setup(t, {
    deck: () => [
      "2♥",
      "3♣",
      "5♣",
      "8♣",
      "9♦",
      "J♠",
      "4♥",
      "6♠",
      "K♠",
      "K♣",
      "A♣",
      "A♠",
    ],
  });
  play("A", "create", { tournament: true });
  play("B", "join");
  play("A", "start");
  play("A", "leave", {}, 400);
  play("A", "raise", { amount: 1000 });
  play("B", "call");
  assert.equal(room().phase, "end");
  assert.equal(read("A").seats[0].chips, 250);
  assert.equal(read("B").seats[0].chips, 150);
  play("A", "leave");
  assert.equal(read("A").seats[0].chips, 250);
});
test("Hold’em · tre ospiti, scadenza del turno e restituzione delle fiches", (t) => {
  const { play, room, read, tick } = setup(t);
  play("A", "create");
  play("B", "join");
  play("C", "join");
  play("A", "start");
  tick(45001);
  assert.equal(read("B").rooms[0].players[0].fold, true);
  play("B", "fold");
  play("B", "leave");
  play("C", "leave");
  assert.equal(
    ["A", "B", "C"].reduce((sum, id) => sum + read(id).seats[0].chips, 0),
    600,
  );
});
