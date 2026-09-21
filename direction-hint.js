(function (root) {
  "use strict";
  const Rules = typeof module === "object" && module.exports ? require("./game-rules.js") : root.SammeltjesRules;
  const directions = ["noorden", "noordoosten", "oosten", "zuidoosten", "zuiden", "zuidwesten", "westen", "noordwesten"];

  function distanceLabel(meters) {
    const limit = [250, 500, 1000, 2000, 5000].find(value => meters <= value) || Math.ceil(meters / 1000) * 1000;
    return `binnen ${limit < 1000 ? limit + " meter" : limit / 1000 + " km"}`;
  }

  // Keep a promising trail until another friend is meaningfully closer, not on every GPS wobble.
  function next(previous, { player, entities, usable, now = new Date(), tick = 0, radius = 60 }) {
    if (!usable || !player || !Number.isFinite(player.lat) || !Number.isFinite(player.lng)) return null;
    const candidates = entities.filter(entity => entity.enabled && Rules.available(entity, now))
      .map(entity => ({ id: entity.id, point: Rules.point(entity), distance: Rules.distance(player, Rules.point(entity)) }))
      .filter(item => Number.isFinite(item.distance))
      .sort((a, b) => a.distance - b.distance || a.id.localeCompare(b.id));
    const nearest = candidates[0];
    if (!nearest || nearest.distance <= radius) return null;
    const current = candidates.find(item => item.id === previous?.id);
    const target = current && current.distance - nearest.distance < Math.max(50, current.distance * .2) ? current : nearest;
    const sameTarget = previous?.id === target.id;
    if (sameTarget && tick - previous.updatedAt < 15000 && Rules.distance(player, previous.player) < 50 &&
        Rules.distance(target.point, previous.point) < 50) return previous;
    const heading = Rules.bearing(player, target.point);
    let sector = Math.round(heading / 45) % 8;
    if (sameTarget) {
      const delta = Math.abs((heading - previous.sector * 45 + 540) % 360 - 180);
      if (delta < 32.5) sector = previous.sector;
    }
    return { id: target.id, sector, direction: directions[sector], distance: distanceLabel(target.distance),
      player: { ...player }, point: target.point, updatedAt: tick };
  }

  const api = { next, distanceLabel };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.SammeltjesDirectionHint = api;
})(typeof window !== "undefined" ? window : globalThis);
