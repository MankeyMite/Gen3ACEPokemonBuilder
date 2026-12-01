import assert from 'node:assert/strict';
import { MOVES_MAP, getMoveMaxPP } from './moves.gen3.js';

const EXPECTED_GEN3_MOVES = {
  33: { Move: 'Tackle', Accuracy: '95%' },
  53: { Move: 'Flamethrower', Power: 95 },
  74: { Move: 'Growth', Type: 'Normal', basePP: 40 },
  75: { Move: 'Razor Leaf', Type: 'Grass', Power: 55, Accuracy: '95%', basePP: 25 },
  79: { Move: 'Sleep Powder', Type: 'Grass', Accuracy: '75%', basePP: 15 },
  126: { Move: 'Fire Blast', Power: 120 },
  141: { Move: 'Leech Life', Power: 20 },
  186: { Move: 'Sweet Kiss', Type: 'Normal' },
  204: { Move: 'Charm', Type: 'Normal' },
  229: { Move: 'Rapid Spin', Power: 20 },
  230: { Move: 'Sweet Scent', Type: 'Normal', Accuracy: '100%', basePP: 20 },
  236: { Move: 'Moonlight', Type: 'Normal' },
  248: { Move: 'Future Sight', Power: 80, Accuracy: '90%' },
  282: { Move: 'Knock Off', Power: 20 },
  343: { Move: 'Covet', Power: 40 },
};

for (const [moveId, expectedFields] of Object.entries(EXPECTED_GEN3_MOVES)) {
  for (const [field, expectedValue] of Object.entries(expectedFields)) {
    assert.equal(
      MOVES_MAP[moveId][field],
      expectedValue,
      `move ${moveId} ${field} should use its Gen 3 value`
    );
  }
}

assert.deepEqual([0, 1, 2, 3].map(ups => getMoveMaxPP(75, ups)), [25, 30, 35, 40]);
assert.equal(getMoveMaxPP(166, 3), 1, 'PP Ups round down for one-PP moves');
assert.equal(getMoveMaxPP(0, 3), 0, 'empty move slots have zero stored PP');

console.log('All Gen 3 move data tests passed.');
