import assert from 'node:assert/strict';

import {
  REGI_SPECIES_IDS,
  STATIC_ENCOUNTER_LIST,
  getEncounterForSpecies,
  getEncountersForSpeciesGame,
  getGamesForStaticSpecies,
  getPreferredStaticOriginGame,
  getStaticPidMethods,
  isRegiSpeciesId,
} from './staticEncounters.gen3.js';

assert.deepEqual(getGamesForStaticSpecies(145), [4, 5], 'Zapdos is only available in FireRed and LeafGreen');
assert.deepEqual(getGamesForStaticSpecies(406), [1, 2, 3], 'Rayquaza is available in Sapphire, Ruby, and Emerald');
assert.deepEqual(getGamesForStaticSpecies(410), [3, 4, 5], 'Birth Island Deoxys is only available in Emerald, FireRed, and LeafGreen');
assert.equal(getPreferredStaticOriginGame(145), 4, 'Zapdos defaults to FireRed because Emerald is unavailable');
assert.equal(getPreferredStaticOriginGame(406), 3, 'Rayquaza defaults to Emerald when available');

assert.equal(getEncounterForSpecies(145, 3)?.games.includes(3), false, 'Zapdos has no Emerald static encounter');
assert.equal(getEncounterForSpecies(145, 4)?.location, 142, 'Zapdos FireRed static encounter is Power Plant');
assert.equal(getEncounterForSpecies(406, 3)?.games.includes(3), true, 'Rayquaza has an Emerald static encounter');
assert.equal(getEncountersForSpeciesGame(410, 1).length, 0, 'Deoxys has no Sapphire Birth Island encounter');
assert.equal(getEncountersForSpeciesGame(410, 2).length, 0, 'Deoxys has no Ruby Birth Island encounter');
assert.equal(getEncountersForSpeciesGame(410, 3).length, 1, 'Deoxys has an Emerald Birth Island encounter');
assert.equal(getEncountersForSpeciesGame(410, 4).length, 1, 'Deoxys has a FireRed Birth Island encounter');
assert.equal(getEncountersForSpeciesGame(410, 5).length, 1, 'Deoxys has a LeafGreen Birth Island encounter');

const method4Encounters = STATIC_ENCOUNTER_LIST.filter(encounter => encounter.method4);
assert.deepEqual(method4Encounters.map(encounter => [encounter.species,
  encounter.games.filter(game => getStaticPidMethods(encounter, game).includes(4)),
]), [
  [401, [1, 2]], [402, [1, 2]], [403, [1, 2]], [406, [1, 2]],
  [405, [2]], [404, [1]], [407, [2]], [408, [1]],
]);
for (const encounter of method4Encounters) {
  for (const game of [1, 2, 3, 4, 5]) {
    const eligible = encounter.games.includes(game);
    const expected = !eligible ? [] : game <= 2 ? [1, 4] : [1];
    assert.deepEqual(getStaticPidMethods(encounter, game), expected);
    if (eligible) assert.deepEqual(getEncountersForSpeciesGame(encounter.species, game), [encounter]);
  }
}
for (const encounter of STATIC_ENCOUNTER_LIST.filter(row => !row.method4)) {
  for (const game of encounter.games) assert.deepEqual(getStaticPidMethods(encounter, game), [1]);
}

assert.deepEqual([...REGI_SPECIES_IDS], [401, 402, 403], 'Regi species IDs should use internal Gen 3 IDs');
for (const speciesId of [377, 378, 379]) {
  assert.equal(isRegiSpeciesId(speciesId), false, `species ${speciesId} should not be treated as a Regi`);
}
for (const speciesId of [401, 402, 403]) {
  assert.equal(isRegiSpeciesId(speciesId), true, `species ${speciesId} should be treated as a Regi`);
}

console.log('staticEncounters.gen3 game availability tests passed');
