import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { isValidRSTrainerId } from './rsTrainerId.js';
import { matchesStaticPidIv } from './staticPid.js';

// Ruby Groudon at seed 0, advance 0, including PokéFinder's Method 4 fixture.
const pid = 3917348864;
const method1 = { hp: 17, atk: 19, def: 20, spa: 13, spd: 12, spe: 16 };
const method2 = { hp: 16, atk: 13, def: 12, spa: 18, spd: 3, spe: 2 };
const method4 = { hp: 17, atk: 19, def: 20, spa: 18, spd: 3, spe: 2 };
assert.equal(matchesStaticPidIv(pid, method1, [1]), true);
assert.equal(matchesStaticPidIv(pid, method1, [4]), false);
assert.equal(matchesStaticPidIv(pid, method4, [4]), true);
assert.equal(matchesStaticPidIv(pid, method4, [1]), false);
assert.equal(matchesStaticPidIv(pid, method2, [1, 4]), false);
assert.equal(matchesStaticPidIv(pid, { ...method4, spe: 3 }, [1, 4]), false);
assert.equal(matchesStaticPidIv(pid, { ...method4, hp: 32 }, [1, 4]), false);
assert.equal(matchesStaticPidIv(pid + 1, method4, [1, 4]), false);

// Documented retail FRLG Togepi Egg (PKHeX issue #4404, origin seed 0x388A2E32).
const togepiIVs = { hp: 26, atk: 3, def: 21, spa: 28, spd: 21, spe: 31 };
assert.equal(matchesStaticPidIv(0x59999995, togepiIVs, [4]), true);
assert.equal(matchesStaticPidIv(0x59999995, togepiIVs, [1]), false);

const messages = [];
const self = { postMessage: message => messages.push(message) };
runInNewContext(readFileSync(new URL('./rng-worker.js', import.meta.url), 'utf8'), { self });
const startSearch = self.onmessage;

function search(minIVs, maxIVs, tid, sid, methods = [true, false, true]) {
  messages.length = 0;
  startSearch({ data: {
    startSeed: 0, endSeed: 1, nature: 14, ability: -1, genderThreshold: -1,
    targetGender: 2, tid, sid, wantShiny: true, minIVs, maxIVs,
    methods, maxResults: 60, gameId: 2, slotTables: null,
  } });
  return messages.find(message => message.type === 'done').results;
}

// These IDs are consecutive Ruby/Sapphire outputs and make the fixture shiny.
const tid = 0xE97E;
const sid = 0;
assert.equal(isValidRSTrainerId(tid, sid), true);
assert.ok(((pid >>> 16) ^ (pid & 0xffff) ^ tid ^ sid) < 8);
const min = Array(6).fill(0);
const max = Array(6).fill(31);
const both = search(min, max, tid, sid);
assert.equal(both.length, 2, 'A search must keep both spreads even when their PID is the same');
for (const [method, ivs] of [[1, method1], [4, method4]]) {
  const name = `H${method}`;
  const exact = Object.values(ivs);
  const isolated = search(min, max, tid, sid, [method === 1, false, method === 4]);
  assert.equal(isolated.length, 1);
  for (const results of [search(exact, exact, tid, sid), both, isolated]) {
    const fixture = results.find(result => result.seed === 0 && result.method === name);
    assert.equal(fixture?.pid, pid);
    assert.deepEqual({ ...fixture.ivs }, ivs);
  }
}
assert.equal(isValidRSTrainerId(12346, 43244), true);
assert.equal(search(min, max, 12346, 43244).length, 0);

console.log('Pokémon Box static Method 1 and Method 4 PID/IV tests passed');
