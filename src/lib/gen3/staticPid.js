function advance(seed) {
  return (Math.imul(seed, 0x41C64E6D) + 0x6073) >>> 0;
}

export function matchesStaticPidIv(pid, { hp, atk, def, spa, spd, spe }, methods) {
  if (!pid || ![hp, atk, def, spa, spd, spe].every(iv => Number.isInteger(iv) && iv >= 0 && iv <= 31)) {
    return false;
  }

  const pidLow = (pid & 0xffff) << 16;
  const pidHigh = pid >>> 16;
  const firstIVs = hp | (atk << 5) | (def << 10);
  const secondIVs = spe | (spa << 5) | (spd << 10);
  const useMethod1 = methods.includes(1);
  const useMethod4 = methods.includes(4);

  // Recover the hidden half of the first PID state. Method 4 consumes one
  // extra RNG call between the two IV words (PID low, PID high, IV1, skip, IV2).
  for (let low = 0; low <= 0xffff; low++) {
    const secondPidState = advance(pidLow | low);
    if ((secondPidState >>> 16) !== pidHigh) continue;
    const firstIvState = advance(secondPidState);
    if (((firstIvState >>> 16) & 0x7fff) !== firstIVs) continue;
    const nextState = advance(firstIvState);
    if (useMethod1 && ((nextState >>> 16) & 0x7fff) === secondIVs) return true;
    if (useMethod4 && ((advance(nextState) >>> 16) & 0x7fff) === secondIVs) return true;
  }
  return false;
}
