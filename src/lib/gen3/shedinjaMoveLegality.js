import { PRE_EVOLUTION_DETAILS } from '../../data/evolutions.gen3.js';
import { LEARNSETS } from '../../data/learnsets.gen3.js';
import { getDirectLevelUpLearnsetForOriginGame } from './levelUpLearnsets.js';

export const SHEDINJA_SPECIES_ID = 303;
const NINJASK_SPECIES_ID = 302;
const { pre: NINCADA_SPECIES_ID, param: MIN_EVOLUTION_LEVEL } =
  PRE_EVOLUTION_DETAILS[SHEDINJA_SPECIES_ID];

export function getShedinjaEvolutionMoveRanges(originGame, hatched) {
  const { t: tmMoves, u: tutorMoves } = LEARNSETS[SHEDINJA_SPECIES_ID];
  const shedinjaMoves = getDirectLevelUpLearnsetForOriginGame(SHEDINJA_SPECIES_ID, originGame);
  const independentMoves = new Set([...tmMoves, ...tutorMoves, ...shedinjaMoves.map(([moveId]) => moveId)]);
  const ranges = new Map();

  // Shedinja can keep Nincada's moves. A hatched Nincada can inherit its own
  // level-up moves from its parents and know them before their usual levels.
  for (const [moveId, level] of getDirectLevelUpLearnsetForOriginGame(NINCADA_SPECIES_ID, originGame)) {
    if (!independentMoves.has(moveId)) {
      ranges.set(moveId, [hatched ? MIN_EVOLUTION_LEVEL : Math.max(MIN_EVOLUTION_LEVEL, level), 100]);
    }
  }

  // Shedinja is copied after Ninjask learns the moves for the evolution level.
  for (const [moveId, level] of getDirectLevelUpLearnsetForOriginGame(NINJASK_SPECIES_ID, originGame)) {
    if (level >= MIN_EVOLUTION_LEVEL && !independentMoves.has(moveId) && !ranges.has(moveId)) {
      ranges.set(moveId, [level, level]);
    }
  }

  return ranges;
}

export function canCombineShedinjaMoves(moveIds, evolutionRanges) {
  let earliest = MIN_EVOLUTION_LEVEL;
  let latest = 100;
  for (const moveId of moveIds) {
    const range = evolutionRanges.get(moveId);
    if (!range) continue;
    earliest = Math.max(earliest, range[0]);
    latest = Math.min(latest, range[1]);
  }
  return earliest <= latest;
}
