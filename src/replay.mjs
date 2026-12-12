import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { pairs } from './pairs.mjs';
import { decide } from './evidence.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const bin = (name) =>
  join(
    root,
    'node_modules',
    '@knolo',
    name,
    'bin',
    name === 'cli' ? 'knolo.mjs' : 'knolo-' + name + '.mjs'
  );
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const hash = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const query = 'wildflower survey';
const snapshot = process.argv.includes('--snapshot');
const explain = process.argv.includes('--explain');
const out = join(root, 'proof');
if (snapshot) mkdirSync(out); // Refuse to replace the published receipts.
const temp = mkdtempSync(join(tmpdir(), 'wildflower-'));
const summary = {};

function record(name, data) {
  const file = join(out, name);
  const body = Buffer.from(data);
  if (snapshot) writeFileSync(file, body, { flag: 'wx' });
  assert(body.equals(readFileSync(file)), name + ' differs from the saved release');
}

async function replay(edition, schedule) {
  const dir = join(temp, edition);
  const base = join(dir, 'local');
  const config = join(dir, 'mount.json');
  const audit = join(dir, 'audit');
  const box = join(dir, 'box');
  const image = join(box, 'files.v5');
  const source = join(base, 'notes');
  const env = {
    HOME: dir,
    USERPROFILE: dir,
    GROK_HOME: base,
    TZ: 'UTC',
    PATH: process.env.PATH,
  };
  for (const k of ['SystemRoot', 'SYSTEMROOT', 'ComSpec', 'COMSPEC']) {
    if (process.env[k]) env[k] = process.env[k];
  }
  const run = (name, ...args) =>
    execFileSync(process.execPath, [bin(name), ...args], {
      cwd: dir,
      env,
      encoding: 'utf8',
      timeout: 30000,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  const cli = (...args) => run('cli', ...args);
  mkdirSync(source, { recursive: true });
  mkdirSync(audit);
  for (const key of ['bag', 'goal', 'schedule']) {
    const file = (key === 'schedule' ? schedule : key) + '.md';
    copyFileSync(join(root, 'notes', file), join(source, key + '.md'));
  }

  // A hand-written config is essential. Omitting a scope can select default roots.
  const settings = join(dir, 'box-input.json');
  writeFileSync(
    settings,
    JSON.stringify({
      grokHome: base,
      output: box,
      agentId: 'box',
      scopes: {
        files: { roots: [source] },
        skills: { roots: [] },
        memory: { roots: [] },
        transcripts: { roots: [] },
      },
    })
  );
  run('box', 'build', '--config', settings);
  const pins = json(join(box, 'pins.json'));
  assert.deepEqual(Object.keys(pins.scopes), ['files']);
  assert.equal(pins.skipped.length, 0);
  const { sha256, stateRoot } = pins.scopes.files;
  assert.equal(hash(image), sha256);
  record(edition + '.v5', readFileSync(image));
  record(edition + '.pin.json', JSON.stringify({ sha256, stateRoot }, null, 2) + '\n');
  if (edition === 'spring') record('policy.json', readFileSync(join(box, 'policy.json')));
  assert.deepEqual(json(join(box, 'policy.json')), json(join(out, 'policy.json')));
  const mount = JSON.parse(
    cli(
      'mount',
      'add',
      'sha256:' + sha256,
      '--path',
      image,
      '--policy',
      join(box, 'policy.json'),
      '--config',
      config,
      '--audit-dir',
      audit,
      '--id',
      'survey',
      '--agent',
      'guide'
    )
  );
  assert.equal(mount.stateRoot, stateRoot);
  const client = new Client({ name: 'field-guide', version: '1.0.0' });
  const server = new StdioClientTransport({
    command: process.execPath,
    args: [bin('mcp'), '--config', config],
    cwd: dir,
    env,
    stderr: 'inherit',
  });
  const call = async (name, args) => {
    const r = await client.callTool({ name, arguments: args }, undefined, { timeout: 15000 });
    assert(!r.isError, r.content?.[0]?.text);
    return r.structuredContent ?? JSON.parse(r.content[0].text);
  };
  try {
    await client.connect(server);
    const { mounts } = await call('knolo_status', {});
    assert.equal(mounts.length, 1);
    assert.equal(mounts[0].status, 'ready');
    const { results } = await call('knolo_verify', { imageId: 'survey' });
    assert(
      results[0].valid &&
        results[0].byteSha256 === sha256 &&
        results[0].stateRoot === stateRoot
    );

    // Each query writes a fresh, local receipt. Retain only a redacted export.
    for (const limit of edition === 'summer' ? [4, 2] : [4]) {
      const name = limit === 2 ? 'short' : edition;
      const { hits, receipts } = await call('knolo_search', {
        query,
        imageIds: ['survey'],
        limit,
      });
      assert.equal(receipts.length, 1);
      assert.equal(hits.length, Math.min(3, limit));
      const live = receipts[0];
      const local = join(dir, name + '.json');
      cli('receipt', 'export', live.receiptId, '--config', config, '--redact', '--out', local);
      const saved = join(out, name + '.receipt.json');
      if (snapshot) record(name + '.receipt.json', readFileSync(local));

      // New receipt IDs, timings and bundle hashes may differ. Bind stable fields.
      for (const file of [saved, local]) {
        const check = cli('receipt', 'verify', file, '--pack', image);
        const cite = cli('receipt', 'cite', file, '--pack', image);
        const proof = JSON.parse(check);
        const pointer = JSON.parse(cite);
        const { receipt: r, redacted } = json(file);
        assert(
          proof.ok && proof.decision === 'allow' && proof.integrity === 'record-and-replay'
        );
        assert(proof.redactedCaller && redacted.caller && !('caller' in r));
        assert.equal(proof.byteSha256, sha256);
        assert.equal(proof.stateRoot, stateRoot);
        assert.equal(pointer.bundleSha256, 'sha256-' + hash(file));
        assert.deepEqual(pointer.pack, { byteSha256: sha256, stateRoot });
        assert.equal(r.query, query);
        assert.equal(r.queryResult.plan.limit, limit);
        assert.equal(r.queryResult.planRoot, live.planRoot);
        assert.equal(r.queryResult.resultRoot, live.resultRoot);
        assert.deepEqual(
          r.authorization.allowedHits.map((h) => h.objectId),
          hits.map((h) => h.objectId)
        );
        assert.deepEqual(
          r.returned,
          hits.map(({ objectId, start, end }) => ({ objectId, start, end }))
        );
        if (file === saved) {
          record(name + '.verify.json', check);
          record(name + '.cite.json', cite);
        }
      }

      const documents = [];
      for (const hit of hits) {
        assert.equal(hit.receiptId, live.receiptId);
        const doc = await call('knolo_get', {
          imageId: hit.imageId,
          objectId: hit.objectId,
          stateRoot,
        });
        assert.equal(doc.objectId, hit.objectId);
        assert.equal(hit.excerpt, doc.content);
        documents.push(doc);
      }
      const data = {
        root: stateRoot,
        documents,
        allowed: json(saved).receipt.returned.map((h) => h.objectId),
      };
      const answer = decide({ edition, ...data });
      if (edition === 'spring') {
        const stale = decide({ edition: 'summer', ...data });
        assert.deepEqual(stale, { status: 'abstain', reason: 'edition' });
        summary.stale = stale;
      }
      summary[name] = answer;
      const label =
        answer.status === 'answered'
          ? answer.chance + (answer.pass ? ' meets target' : ' below target')
          : 'abstain, missing ' + answer.missing.join(', ');
      if (!explain) console.log(name, 'receipt verified,', label);
    }
  } finally {
    await client.close();
  }
}

try {
  await replay('spring', 'early');
  await replay('summer', 'late');
  assert.equal(summary.spring.chance, '4/15');
  assert.equal(summary.summer.chance, '19/45');
  assert.equal(summary.spring.pass, false);
  assert.equal(summary.summer.pass, true);
  assert.equal(summary.short.status, 'abstain');
  const decision = JSON.stringify(summary, null, 2) + '\n';
  record('answers.json', decision);
  record('pairs.svg', pairs(summary));
  if (explain) process.stdout.write(decision);
  else console.log('spring offered for summer: abstain, wrong edition');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
