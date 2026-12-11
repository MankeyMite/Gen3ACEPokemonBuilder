import { getGenderThreshold } from '../../data/genderThresholds.gen3.js';
import { SHEDINJA_SPECIES_ID } from './shedinjaMoveLegality.js';

export function shouldCapHatchedLevelUpMoves(speciesId, encounterMode) {
  const id = Number(speciesId) || 0;
  return encounterMode === 'hatched' && (id === SHEDINJA_SPECIES_ID || getGenderThreshold(id) === -1);
}

export function isLevelUpMoveAllowedForEncounter({ speciesId, encounterMode, pokemonLevel, learnLevel }) {
  if (encounterMode === 'hatched' && !shouldCapHatchedLevelUpMoves(speciesId, encounterMode)) {
    return true;
  }

  const level = Number(pokemonLevel) || 100;
  return Number(learnLevel) <= level;
}

export function getAllowedLevelUpMoveIdsForEncounter(levelUpMoves, options) {
  const ids = [];
  for (const [moveId, learnLevel] of levelUpMoves || []) {
    if (isLevelUpMoveAllowedForEncounter({ ...options, learnLevel })) {
      ids.push(moveId);
    }
  }
  return ids;
}
