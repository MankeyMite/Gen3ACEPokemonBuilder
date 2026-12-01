import assert from 'node:assert/strict';
import { SPECIES } from './species.gen3.js';
import { SPECIES_TYPES } from './speciesTypes.gen3.js';

const validSpeciesIds = SPECIES.filter(([id, name]) => id > 0 && name !== '?').map(([id]) => id);
assert.deepEqual(Object.keys(SPECIES_TYPES).map(Number), validSpeciesIds);
assert.deepEqual(SPECIES_TYPES[3], ['Grass', 'Poison']); // Venusaur
assert.deepEqual(SPECIES_TYPES[35], ['Normal']); // Clefairy in Gen III
assert.deepEqual(SPECIES_TYPES[81], ['Electric', 'Steel']); // Magnemite
assert.deepEqual(SPECIES_TYPES[277], ['Grass']); // Treecko's internal ID
assert.deepEqual(SPECIES_TYPES[322], ['Dark', 'Ghost']); // Sableye's internal ID

console.log('All 386 Gen III species have preview typings.');
