// Application checks that follow Knolo receipt verification.
import assert from 'node:assert/strict';
import { solve } from './model.mjs';

function cardFrom(doc) {
  const match = /^source: notes\/(bag|goal|schedule)\.md\nlocator: [^\n]+\n\n/.exec(
    doc.content
  );
  assert(match, 'Unexpected source');
  const blocks = [...doc.content.matchAll(/^```json\n([^\n]+)\n```$/gm)];
  assert.equal(blocks.length, 1, 'Expected one fact block');
  const card = JSON.parse(blocks[0][1]);
  assert.equal(card.card, match[1], 'Wrong fact type');
  return card;
}

// The caller has replayed the saved receipt and issued the same live query.
// The evidence set is limited to the returned, authorized objects.
export function decide({ edition, root, documents, allowed }) {
  const cards = new Map();
  assert.equal(allowed.length, new Set(allowed).size, 'Duplicate hit');
  assert.equal(documents.length, allowed.length, 'Hit count mismatch');
  for (const doc of documents) {
    assert.equal(doc.imageId, 'survey');
    assert.equal(doc.stateRoot, root, 'Mixed editions');
    assert(allowed.includes(doc.objectId), 'Outside this query');
    assert(doc.start === 0 && doc.end === Buffer.byteLength(doc.content), 'Incomplete text');
    const card = cardFrom(doc);
    assert(!cards.has(card.card), 'Duplicate fact type');
    cards.set(card.card, card);
  }
  const missing = ['goal', 'bag', 'schedule'].filter((key) => !cards.has(key));
  if (missing.length) return { status: 'abstain', reason: 'missing', missing };
  const { bag, goal, schedule } = Object.fromEntries(cards);
  if (schedule.edition !== edition) return { status: 'abstain', reason: 'edition' };
  assert(
    bag.draws === 2 && bag.replacement === false && goal.wildcards === 1,
    'Unsupported rules'
  );
  return {
    status: 'answered',
    edition,
    target: goal.target,
    ...solve({
      stock: bag.stock,
      required: goal.required,
      after: schedule.after,
      target: goal.target,
    }),
  };
}
