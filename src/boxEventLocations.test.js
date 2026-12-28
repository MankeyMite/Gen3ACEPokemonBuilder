import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { LOCATIONS } from './data/locations.gen3.js';

const source = await readFile(new URL('./main.js', import.meta.url), 'utf8');
const { events } = JSON.parse(await readFile(new URL('./data/Mystery gift pokemon gen 3.json', import.meta.url), 'utf8'));
const section = (start, end) => source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)));
const met = {
  value: '', style: {}, dataset: {},
  updateList(rows) {
    this.ids = rows.map(([id]) => String(id));
    if (!this.ids.includes(this.value)) this.value = '';
  },
};
const controls = {
  metLocation: met, ball: { style: {} }, language: { value: '2' }, species: {},
  originGame: { value: '2' }, mysteryEvent: { value: 'BOX_EVENT' }, isEgg: { checked: false },
};
const { applyBoxEventMysteryLocationConstraints: apply, updateBallLocking: refresh } = runInNewContext([
  section('function setControlLockState(', 'function getSelectedMysteryAvailability('),
  section('function getSelectedMysteryEvent()', 'function shouldUnlockCelebiShinyLock('),
  section('const PCNY_WISH_EGGS_TAG', 'function getIsEggOverrideMetLocationId('),
  section('function getBoxEventHatchLocations(', 'function updateBerryFixOtPreferenceUi('),
  section('function isMetLocationAllowedForEncounterState(', 'let metLocationWrapper ='),
  section('function updateBallLocking()', 'function lockLanguageForMewLegend()'),
  '({ applyBoxEventMysteryLocationConstraints, updateBallLocking })',
].join('\n'), {
  LOCATIONS, MYSTERY_EVENTS: events, EMERALD_ALTERING_CAVE_LOCATION_ID: 210,
  currentEncounterMode: 'mystery', manualOverrideActive: false, metLocationWrapper: met,
  document: { getElementById: id => controls[id] }, $: selector => controls[selector.slice(1)],
  isChannelJirachiMysteryEventSelected: () => false,
});

for (const species of events.BOX_EVENT.species) {
  controls.species.value = String(species);
  for (const [game, location] of [[1, 0], [2, 9], [3, 210], [4, 88], [5, 132]]) {
    controls.originGame.value = String(game);
    apply({ preserveCurrentNonEgg: false });
    assert.equal(controls.originGame.value, String(game));
    assert.equal(met.value, game <= 3 ? '32' : '146');
    assert.ok(met.ids.includes(String(location)));
    assert.ok(!met.ids.some(id => ['64', '71', '84', '155', '171', '253', '254', '255'].includes(id)));
    met.value = String(location);
    refresh(); // Runs on each location change.
    assert.equal(met.disabled, false);
    assert.equal(met.value, String(location));
    controls.isEgg.checked = true;
    refresh();
    assert.equal(met.disabled, true);
    assert.equal(met.value, '255');
    controls.isEgg.checked = false;
    refresh();
    assert.equal(met.disabled, false);
    assert.equal(met.value, game <= 3 ? '32' : '146');
  }
}
controls.originGame.value = '3';
refresh();
assert.ok(met.ids.includes('200') && !met.ids.includes('201'));
met.value = '200';
controls.language.value = '1';
refresh();
assert.ok(!met.ids.includes('200') && met.ids.includes('201'));
assert.equal(met.value, '32');
console.log('Pokémon Box location tests passed');
