const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../game-rules.js");
const H = require("../direction-hint.js");
const player = { lat: 52.91, lng: 4.97 };
const now = new Date("2026-09-15T17:00:00Z");
function friend(id, meters, heading, extra = {}) {
  return { ...R.create({ id, ...R.destination(player, meters, heading), type: "fixed", availabilityMode: "all-day" }), enabled: true, ...extra };
}
function hint(entities, previous = null, options = {}) {
  return H.next(previous, { player, entities, usable: true, now, tick: 0, ...options });
}

test("Alle acht windrichtingen en de noordgrens zijn correct", () => {
  const names = ["noorden", "noordoosten", "oosten", "zuidoosten", "zuiden", "zuidwesten", "westen", "noordwesten"];
  names.forEach((name, i) => assert.equal(hint([friend("a", 400, i * 45)]).direction, name));
  assert.equal(hint([friend("a", 400, 359)]).direction, "noorden");
});
test("Afstanden zijn grof, ook buiten de simulatieafstand; namen blijven geheim", () => {
  assert.deepEqual([80, 251, 501, 1001, 2001, 5001].map(H.distanceLabel),
    ["binnen 250 meter", "binnen 500 meter", "binnen 1 km", "binnen 2 km", "binnen 5 km", "binnen 6 km"]);
  const result = hint([friend("a", 1700, 90, { name: "Geheime naam", collected: true })]);
  assert.equal(result.distance, "binnen 2 km");
  assert.equal(result.name, undefined);
});
test("Slapende, uitgeschakelde en ongeldige kandidaten tellen niet mee", () => {
  const entities = [friend("sleep", 10, 0, { availabilityMode: "schedule", activeFrom: "01:00", activeUntil: "02:00" }),
    friend("off", 20, 0, { enabled: false }), friend("bad", 100, 0, { currentLat: NaN }), friend("awake", 600, 90)];
  assert.equal(hint(entities).id, "awake");
  assert.equal(hint(entities.slice(0, 3)), null);
});
test("Geen bruikbare GPS of een vriendje binnen 60 meter verbergt de hint direct", () => {
  const entities = [friend("a", 500, 90)];
  const previous = hint(entities);
  assert.equal(hint(entities, previous, { usable: false }), null);
  assert.equal(hint(entities, previous, { player: null }), null);
  assert.equal(hint([...entities, friend("b", 59, 180)], previous), null);
  assert.ok(hint([friend("a", 61, 0)]));
  assert.equal(hint([], previous), null);
});
test("Bij kleine verschillen blijft hetzelfde spoor; een veel dichterbij vriendje neemt over", () => {
  const first = hint([friend("a", 500, 0), friend("b", 520, 180)]);
  assert.equal(hint([friend("a", 510, 0), friend("b", 490, 180)], first, { tick: 20000 }).id, "a");
  assert.equal(hint([friend("a", 510, 0), friend("b", 300, 180)], first).id, "b");
  assert.equal(hint([friend("a", 510, 0, { enabled: false }), friend("b", 520, 180)], first).id, "b");
});
test("Afstand ververst rustig, verplaatsingen boven 50 meter worden direct verwerkt", () => {
  const first = hint([friend("a", 490, 0)]);
  assert.equal(hint([friend("a", 510, 0)], first, { tick: 1000 }), first);
  assert.equal(hint([friend("a", 510, 0)], first, { tick: 16000 }).distance, "binnen 1 km");
  assert.equal(hint([friend("a", 600, 0)], first, { tick: 1000 }).distance, "binnen 1 km");
  assert.notEqual(hint([friend("a", 490, 0)], first, { player: R.destination(player, 70, 90) }), first);
});
test("Windrichtingen klapperen niet rond een sectorgrens", () => {
  const first = hint([friend("a", 400, 21)]);
  assert.equal(hint([friend("a", 400, 24)], first, { tick: 16000 }).direction, "noorden");
  assert.equal(hint([friend("a", 400, 34)], first, { tick: 16000 }).direction, "noordoosten");
});
test("Tijdschema wordt opnieuw getoetst, ook binnen de rustige verversperiode", () => {
  const entities = [friend("a", 400, 0, { availabilityMode: "schedule", activeFrom: "09:00", activeUntil: "19:01" })];
  const first = hint(entities);
  assert.ok(first);
  assert.equal(hint(entities, first, { now: new Date("2026-09-15T17:01:00Z") }), null);
});
