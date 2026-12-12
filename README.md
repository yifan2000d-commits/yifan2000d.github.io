# Wildflower Replay

Can a team finish a field card at least 40% of the time? Two editions of the
same paper puzzle have **different answers to the same search**. Knolo can
verify both receipts. The host still has to select the right edition, check
that it has every rule, and do the math.

![All 90 ordered pairs of tickets in each edition](proof/pairs.svg)

There are four fern, three iris, one poppy and two blank tickets. Draw two
without replacement. You also have one free wildcard. Complete a set by
covering all three plants.

| Evidence the host gets | Result of receipt verification | Decision |
|---|---|---|
| Spring, choose before drawing | Valid | Name poppy. 24/90 = 4/15. Below target. |
| Summer, choose after drawing | Valid | Fill the missing plant. 38/90 = 19/45. Meets target. |
| Summer, retrieval limited to two hits | Valid | Abstain. The goal card never arrived. |
| Spring evidence for a summer question | Valid against spring | Abstain. Wrong edition. |

The last two cases are useful agent tests. A system that answers every time
a receipt verifies will get both wrong.

## Reproduce

Use Node.js 20 or newer and npm. Run these commands in this directory.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
node src/replay.mjs --explain
```

The install needs the public npm registry or a populated package cache.
The test and replay use local files and MCP over standard input and output.
No account, service, model, API key or hub is needed. The last command writes
JSON to stdout, with the decision and best picks by visible ticket prefix.
An empty list of picks means no choice can complete that path.

The replay builds both V5 images from the four Markdown files in
[notes](notes) under fresh temporary roots. Only three files enter each
edition. Memory, transcripts and skills have empty root lists. The host mounts
each image by its byte pin, queries the real MCP server for `wildflower survey`,
reads each returned object and exports a caller-redacted receipt. It runs
`knolo receipt verify` and `knolo receipt cite` on fresh and saved bundles.
No home-directory configuration is needed.

## Inspect just one receipt

After installation, run the following from the repository root.

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify proof/summer.receipt.json --pack proof/summer.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite proof/summer.receipt.json --pack proof/summer.v5
```

| Edition | Pin | Saved receipt | CLI verify | CLI cite |
|---|---|---|---|---|
| Spring | [Both roots](proof/spring.pin.json) | [Full](proof/spring.receipt.json) | [Output](proof/spring.verify.json) | [Output](proof/spring.cite.json) |
| Summer | [Both roots](proof/summer.pin.json) | [Full](proof/summer.receipt.json) | [Output](proof/summer.verify.json) | [Output](proof/summer.cite.json) |
| Summer with a two-hit limit | [Same image](proof/summer.pin.json) | [Short](proof/short.receipt.json) | [Output](proof/short.verify.json) | [Output](proof/short.cite.json) |

Fresh IDs, timings and receipt file hashes can change. Identical source bytes
must reproduce the packaged image, state root, query plan root, result root
and returned object ranges. The saved citation hashes cover the corresponding
saved bundles. Query text remains public after redaction.

## Why the answer changes

The two draws give 10 × 9 equally likely ordered pairs. Spring has to commit
first. Choosing poppy leaves fern and iris, giving 2 × 4 × 3 = 24 winning
paths. Summer can also use fern with poppy or iris with poppy, adding
2 × 4 × 1 + 2 × 3 × 1 = 14. A repeated plant or a blank cannot win.

[The solver](src/model.mjs) groups outcomes by what the player has seen
before maximizing over choices. Maximizing separately on every future path
would incorrectly give spring the summer answer. [A separate check](src/pairs.mjs)
replays each distinct paper ticket. [Tests](test/model.test.mjs) compare 753
bag and timing combinations with closed forms, including a hypothetical
choice after only one draw.

## Reuse in an agent

1. Pick the edition from the user's task. Keep its expected pin outside the search results.
2. Verify the corresponding bundle against that edition. Limit reads to the
   returned object IDs and require the same state root throughout.
3. Require one bag, one goal and one schedule. [The decision function](src/evidence.mjs)
   abstains when a fact is absent or the edition differs. Invalid inputs stop
   the run. [The answer trace](proof/answers.json) shows the policy for every observation.
4. Treat the receipt as evidence of a query. Check the factual assumptions,
   derived arithmetic and proposed advice independently.

This is a fixed synthetic fixture. Its three plant types, two draws, absence
of replacement and one wildcard are deliberate limits. The receipt does not
prove the scenario is true, choose the correct edition or certify the advice.
Use an independently trusted pin when moving it between hosts.

Built with the [Knolo pack and mount guide](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md)
and [receipt workflow](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md).
The lockfile pins Knolo Box 0.1.2, MCP 0.2.4, CLI 6.2.11 and Core 6.2.4.

## License and authorship

[Apache License 2.0](LICENSE). OpenAI Codex generated and tested this original
example, including the synthetic rules, diagram and documentation. The test
data contains no private player records. Dependencies retain their own licenses.
