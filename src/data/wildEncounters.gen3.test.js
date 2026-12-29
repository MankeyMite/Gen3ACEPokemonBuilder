import assert from 'node:assert/strict';

import { ENCOUNTER_SLOTS } from './encounterSlots.gen3.js';
import { WILD_ENCOUNTERS } from './wildEncounters.gen3.js';
import { SPECIES } from './species.gen3.js';

const ZUBAT_SPECIES_ID = 41;
const EMERALD_ALTERING_CAVE_LOCATION_ID = 210;
const FRLG_ALTERING_CAVE_LOCATION_ID = 183;
const UNRELEASED_ALTERING_CAVE_SPECIES_IDS = [179, 190, 204, 213, 216, 228, 234, 235];

function getSlotSpecies(gameId, locationId) {
  const encounterTypes = ENCOUNTER_SLOTS[gameId]?.[locationId] || {};
  return Object.values(encounterTypes)
    .flatMap(tables => tables)
    .flatMap(table => table)
    .map(([speciesId]) => Number(speciesId));
}

for (const speciesId of UNRELEASED_ALTERING_CAVE_SPECIES_IDS) {
  assert.equal(
    WILD_ENCOUNTERS[speciesId]?.[3]?.[EMERALD_ALTERING_CAVE_LOCATION_ID],
    undefined,
    `species ${speciesId} must not appear in Emerald Altering Cave`
  );
  for (const gameId of [4, 5]) {
    assert.equal(
      WILD_ENCOUNTERS[speciesId]?.[gameId]?.[FRLG_ALTERING_CAVE_LOCATION_ID],
      undefined,
      `species ${speciesId} must not appear in FR/LG Altering Cave`
    );
  }
}

for (const [gameId, locationId] of [
  [3, EMERALD_ALTERING_CAVE_LOCATION_ID],
  [4, FRLG_ALTERING_CAVE_LOCATION_ID],
  [5, FRLG_ALTERING_CAVE_LOCATION_ID],
]) {
  const slotSpecies = getSlotSpecies(gameId, locationId);
  assert.ok(slotSpecies.includes(ZUBAT_SPECIES_ID), `Zubat should remain in Altering Cave for game ${gameId}`);
  for (const speciesId of UNRELEASED_ALTERING_CAVE_SPECIES_IDS) {
    assert.ok(!slotSpecies.includes(speciesId), `species ${speciesId} must be absent from game ${gameId} slot tables`);
  }
}

assert.ok(
  WILD_ENCOUNTERS[179]?.[3]?.[57],
  'Removing Altering Cave Mareep must not remove its released Emerald Safari Zone encounter'
);
assert.ok(
  WILD_ENCOUNTERS[235]?.[3]?.[202],
  'Removing Altering Cave Smeargle must not remove its released Emerald Artisan Cave encounter'
);

// R/S calls these maps Underwater1/2, but their stored met locations are
// Route 124/126 (50/51), just as in Emerald, rather than Route 127/128.
for (const gameId of [1, 2, 3]) {
  for (const speciesId of [373, 170, 381]) { // Clamperl, Chinchou, Relicanth
    for (const locationId of [50, 51]) {
      assert.ok(WILD_ENCOUNTERS[speciesId]?.[gameId]?.[locationId]);
      assert.ok(getSlotSpecies(gameId, locationId).includes(speciesId));
    }
    for (const locationId of [52, 53]) {
      assert.equal(WILD_ENCOUNTERS[speciesId]?.[gameId]?.[locationId], undefined);
      assert.ok(!getSlotSpecies(gameId, locationId).includes(speciesId));
    }
  }
}

// The two regions share a map name for 1F, but not a met location.
for (const gameId of [1, 2, 3, 4, 5]) {
  const [local, other] = gameId <= 3 ? [70, 132] : [132, 70];
  assert.ok(getSlotSpecies(gameId, local).length);
  assert.equal(ENCOUNTER_SLOTS[gameId][other], undefined);
  assert.ok(Object.values(WILD_ENCOUNTERS).every(games => !games[gameId]?.[other]));
}
const mawile = 355;
assert.deepEqual(WILD_ENCOUNTERS[mawile][3], { 70: [[38], [42], [44]] });
assert.deepEqual(ENCOUNTER_SLOTS[3][70].l.flat()
  .filter(([species]) => species === mawile)
  .map(([, min, max]) => [min, max]), [[38, 38], [38, 38], [42, 42], [44, 44]]);

for (const gameId of [4, 5]) {
  assert.ok(WILD_ENCOUNTERS[72][gameId][167], 'Tentacool can be caught outside Trainer Tower');
  assert.equal(ENCOUNTER_SLOTS[gameId][179], undefined, 'no wild encounters inside Trainer Tower');
  assert.deepEqual(Object.keys(WILD_ENCOUNTERS[201][gameId]).map(Number), [188, 189, 190, 191, 192, 193, 194]);
}
for (const gameId of [1, 2, 3]) {
  assert.ok(WILD_ENCOUNTERS[311][gameId][32].some(([min, max = min]) => min <= 15 && max >= 15));
  assert.ok(ENCOUNTER_SLOTS[gameId][32].swarm_grass_50.some(([[species, min, max]]) =>
    species === 311 && min === 15 && max === 15), 'level 15 Surskit on Route 117 is a TV outbreak');
}

// The location picker and PID Finder must agree at every capture level.
const speciesIds = new Set(SPECIES.filter(([, name]) => /[a-z]/i.test(name) && name !== 'Egg').map(([id]) => id));
const slotLevels = new Set();
for (const [game, locations] of Object.entries(ENCOUNTER_SLOTS)) {
  for (const [location, types] of Object.entries(locations)) {
    for (const tables of Object.values(types)) {
      for (const table of tables) {
        for (const [species, min, max] of table) {
          assert.ok(speciesIds.has(species), `unknown species ID ${species} in encounter slots`);
          for (let level = min; level <= max; level++) slotLevels.add(`${species}/${game}/${location}/${level}`);
        }
      }
    }
  }
}
const wildLevels = new Set();
for (const [species, games] of Object.entries(WILD_ENCOUNTERS)) {
  for (const [game, locations] of Object.entries(games)) {
    for (const [location, ranges] of Object.entries(locations)) {
      for (const [min, max = min] of ranges) {
        for (let level = min; level <= max; level++) wildLevels.add(`${species}/${game}/${location}/${level}`);
      }
    }
  }
}
assert.deepEqual(wildLevels, slotLevels);

console.log('wild encounter data tests passed');
