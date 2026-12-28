import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { BASE_STATS } from './data/baseStats.gen3.js';
import { NATURES } from './lib/gen3/constants.js';
import { SHEDINJA_SPECIES_ID } from './lib/gen3/shedinjaMoveLegality.js';
import { getAdjustedStatBarValue, getNatureEffect, getNatureMultiplier } from './domain/naturePresentation.js';

const source = await readFile(new URL('./main.js', import.meta.url), 'utf8');
const gifts = JSON.parse(await readFile(new URL('./data/Mystery gift pokemon gen 3.json', import.meta.url), 'utf8'));
const tag = 'WISHMKR_SHINY';
const event = gifts.events[tag];
const stats = ['Hp', 'Atk', 'Def', 'SpAtk', 'SpDef', 'Spe'];
const controls = {
  species: { value: String(event.species[0]) }, level: { value: '5' },
  nature: { addEventListener(type, handler) { this[type] = handler; }, classList: { remove() {} } },
  mysteryEvent: { value: tag },
  pid: {}, otGender: {}, hiddenPowerTypeText: { style: {} }, hiddenPowerPower: {},
};
for (const stat of stats) {
  controls['iv' + stat] = { value: '31' };
  controls['ev' + stat] = { value: '0' };
  controls['finalStat' + stat] = {};
}

const section = (start, end) => source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)));
const noop = () => {};
runInNewContext([
  section('const STAT_GRAPH_MAX_BASE', '// Global variables for encounter mode'),
  section('function clampNumber(', 'function randomizeHatchedIvs('),
  section('const HIDDEN_POWER_TYPES', 'function getHiddenPower70IVSpread('),
  section('function getCurrentIVs()', 'function getFieldFocusTarget('),
  section('function applyMysteryPresetForSpecies(', 'function updateMysterySpeciesOptions('),
  section("$('#nature').addEventListener('change'", "for (const moveId of ['move1'"),
  'updateHiddenPower();',
].join('\n'), {
  BASE_STATS, NATURES, SHEDINJA_SPECIES_ID, DEOXYS_SPECIES_ID: 410,
  getAdjustedStatBarValue, getNatureEffect, getNatureMultiplier,
  document: { getElementById: id => controls[id] }, $: selector => controls[selector.slice(1)],
  currentEncounterMode: 'mystery', MYSTERY_EVENTS: gifts.events,
  MYSTERY_GIFTS: { [tag]: gifts.pokemon.filter(entry => entry.tag === tag) },
  suppressPresetApply: false, pidFinderResultActive: false,
  validateForm: noop, updateLegalityStatus: noop, updateContestSheenAuto: noop,
  clampCurrentLevelToMinimum: noop, updateTidSidLocking: noop,
  console: { log: noop }, getSelectedMysteryAvailability: noop,
  isWishmkrMysteryTag: () => true, applyWishmkrHeldItemFromSeed: noop,
  updateGenderFromPID: noop, checkShiny: noop, updateMoveCards: noop, queueBuilderPreview: noop,
});

// Start with perfect IVs and change only the nature, without firing any IV input events.
assert.equal(controls.hiddenPowerTypeText.textContent, 'Dark');
controls.nature.value = String(NATURES.indexOf('Jolly'));
controls.nature.change();
assert.equal(controls.pid.value, '0x7B053548');
assert.deepEqual(stats.map(stat => Number(controls['finalStat' + stat].textContent)), [25, 15, 15, 13, 15, 17]);
assert.equal(controls.hiddenPowerTypeText.textContent, 'Steel');
assert.equal(controls.hiddenPowerPower.textContent, 'Power: 43');

console.log('preset stat UI tests passed');
