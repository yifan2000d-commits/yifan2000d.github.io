import { test } from 'node:test';
import assert from 'node:assert/strict';
import { solve } from '../src/model.mjs';

const stock = { fern: 4, iris: 3, poppy: 1, blank: 2 };
const input = { stock, required: ['fern', 'iris', 'poppy'], target: [2, 5] };
const run = (after, patch) => solve({ ...input, after, ...patch });

test('two editions and an intermediate counterfactual', () => {
  const actual = [0, 1, 2].map((t) => run(t)).map((x) => [x.chance, x.pass, x.wins, x.paths]);
  assert.deepEqual(actual, [
    ['4/15', false, 24, 90],
    ['14/45', false, 28, 90],
    ['19/45', true, 38, 90],
  ]);
  assert.deepEqual(run(0).policy[0].picks, ['poppy']);
  assert.deepEqual(run(1).policy.find((g) => g.seen[0] === 'poppy').picks, ['iris']);
  assert.deepEqual(run(2).policy.find((g) => g.seen.join(' ') === 'fern iris').picks, [
    'poppy',
  ]);
  assert(run(2).policy.every((g) => g.seen.join(' ') !== 'poppy poppy'));
});

test('closed forms agree on every bag with 0 to 3 tickets of each type', () => {
  let checked = 0;
  for (let i = 0; i < 256; i++) {
    const [fern, iris, poppy, blank] = [0, 2, 4, 6].map((n) => (i >> n) & 3);
    const n = fern + iris + poppy + blank;
    if (n < 2) continue;
    // a >= b >= c. Early: name c. Middle: name c after a or b, b after c.
    // Late: any two distinct nonblank labels. Closure ignores the solver's prefix table.
    const [a, b, c] = [fern, iris, poppy].sort((x, y) => y - x);
    const expected = [2 * a * b, 2 * a * b + a * c, 2 * (a * b + b * c + a * c)];
    for (let t = 0; t <= 2; t++) {
      const r = run(t, { stock: { fern, iris, poppy, blank } });
      assert.equal(r.wins, expected[t]);
      assert.equal(r.paths, n * (n - 1));
      checked++;
    }
  }
  assert.equal(checked, 753);
});

test('ties, impossible bags, exact threshold and order invariance', () => {
  const tied = { fern: 1, iris: 1, poppy: 1, blank: 0 };
  assert.deepEqual(run(0, { stock: tied }).policy[0].picks, input.required);
  assert.equal(run(2, { stock: tied }).chance, '1/1');
  assert.equal(run(0, { stock: { fern: 0, iris: 0, poppy: 1, blank: 1 } }).chance, '0/1');
  assert.equal(run(2, { target: [19, 45] }).pass, true);
  assert.equal(run(2, { target: [20, 45] }).pass, false);
  assert.equal(run(2, { required: [...input.required].reverse() }).wins, run(2).wins);
});

test('unsupported cases stop explicitly', () => {
  for (const patch of [
    { target: [1, 0] },
    { stock: { ...stock, fern: -1 } },
    { stock: { ...stock, blank: 0.5 } },
    { stock: { ...stock, rose: 1 } },
    { stock: { fern: 0, iris: 0, poppy: 0, blank: 1 } },
    { required: ['iris', 'iris', 'fern'] },
  ]) {
    assert.throws(() => run(1, patch));
  }
  assert.throws(() => run(3));
});
