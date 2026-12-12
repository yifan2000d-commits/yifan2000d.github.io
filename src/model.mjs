// The decision may depend on the visible prefix, never on the hidden suffix.
import assert from 'node:assert/strict';

function ratio(a, b) {
  let x = a,
    y = b;
  while (y) [x, y] = [y, x % y];
  return a / x + '/' + b / x;
}

export function solve({ stock, required, after, target }) {
  assert(Array.isArray(required) && required.length === 3 && new Set(required).size === 3);
  assert(
    required.every(
      (name) => typeof name === 'string' && /^[a-z]+$/.test(name) && name !== 'blank'
    )
  );
  const kinds = [...required, 'blank'];
  assert.deepEqual(Object.keys(stock).sort(), [...kinds].sort());
  assert(kinds.every((k) => Number.isInteger(stock[k]) && stock[k] >= 0 && stock[k] <= 10000));
  assert([0, 1, 2].includes(after));
  assert(Array.isArray(target) && target.length === 2 && target.every(Number.isInteger));
  const [num, den] = target;
  assert(0 <= num && num <= den && den > 0 && den <= 1000000);
  const n = kinds.reduce((sum, k) => sum + stock[k], 0);
  assert(n >= 2);

  // All physically distinguishable ordered pairs have equal weight.
  // Count per decision first, then optimize once per information set.
  const groups = new Map();
  for (const first of kinds)
    for (const second of kinds) {
      const weight = stock[first] * (stock[second] - Number(first === second));
      if (weight <= 0) continue;
      const seen = [first, second].slice(0, after);
      const key = seen.join(' ');
      if (!groups.has(key)) {
        groups.set(key, { seen, paths: 0, counts: required.map(() => 0) });
      }
      const g = groups.get(key);
      g.paths += weight;
      required.forEach((pick, i) => {
        if (required.every((k) => [first, second, pick].includes(k))) g.counts[i] += weight;
      });
    }
  const policy = Array.from(groups.values(), (g) => {
    const best = Math.max(...g.counts);
    return {
      seen: g.seen,
      paths: g.paths,
      wins: best,
      picks: best ? required.filter((_, i) => g.counts[i] === best) : [],
    };
  });
  const paths = n * (n - 1);
  assert.equal(
    policy.reduce((s, x) => s + x.paths, 0),
    paths
  );
  const wins = policy.reduce((s, x) => s + x.wins, 0);
  return {
    after,
    wins,
    paths,
    chance: ratio(wins, paths),
    pass: wins * den >= paths * num,
    policy,
  };
}
