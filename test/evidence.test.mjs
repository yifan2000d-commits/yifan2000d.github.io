import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decide } from '../src/evidence.mjs';

// Tiny stand-ins here. The end-to-end run uses MCP reads and real portable receipts.
const documents = ['goal', 'bag', 'schedule'].map((key) => {
  const file = key === 'schedule' ? 'late' : key;
  const text = readFileSync(
    new URL('../notes/' + file + '.md', import.meta.url),
    'utf8'
  ).trim();
  const content = 'source: notes/' + key + '.md\nlocator: fixture\n\n' + text;
  return {
    imageId: 'survey',
    stateRoot: 'demo',
    objectId: key,
    content,
    start: 0,
    end: Buffer.byteLength(content),
  };
});
const input = {
  root: 'demo',
  edition: 'summer',
  documents,
  allowed: documents.map((x) => x.objectId),
};
const edit = (patch) => ({
  ...input,
  documents: [{ ...documents[0], ...patch }, ...documents.slice(1)],
});

test('require three distinct returned facts', () => {
  assert.equal(decide(input).chance, '19/45');
  assert.equal(decide({ ...input, documents: [...documents].reverse() }).chance, '19/45');
  for (let i = 0; i < 3; i++) {
    const keep = (_, index) => i !== index;
    const r = decide({
      ...input,
      allowed: input.allowed.filter(keep),
      documents: documents.filter(keep),
    });
    assert.deepEqual(r, { status: 'abstain', reason: 'missing', missing: [input.allowed[i]] });
  }
  assert.deepEqual(decide({ ...input, edition: 'spring' }), {
    status: 'abstain',
    reason: 'edition',
  });
});

test('reject unreturned, truncated, repeated or mixed facts', () => {
  assert.throws(() => decide(edit({ objectId: 'elsewhere' })), /Outside/);
  assert.throws(() => decide(edit({ end: 20 })), /Incomplete/);
  assert.throws(() => decide(edit({ stateRoot: 'other' })), /Mixed/);
  assert.throws(() => decide(edit({ ...documents[1] })), /Duplicate/);
  assert.throws(
    () => decide({ ...input, allowed: ['goal', 'goal', 'schedule'] }),
    /Duplicate/
  );
  assert.throws(() => decide({ ...input, allowed: input.allowed.slice(0, 2) }), /count/);
});
