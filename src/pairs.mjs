// Independent, literal replay with distinct paper tickets. The reference graphic
// uses only the two printed editions. These counts do not feed the solver.
import assert from 'node:assert/strict';
const bag = [...'FFFFIIIP--'];
const color = {
  ink: '#203331',
  muted: '#566966',
  early: '#087663',
  extra: '#a54710',
  pale: '#e5ebe7',
  slash: '#6a7a76',
};
const text = (x, y, s, size = 17, fill = color.ink, bold = 400) =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" font-size="' +
  size +
  '" fill="' +
  fill +
  '" font-weight="' +
  bold +
  '">' +
  s +
  '</text>';

export function pairs({ spring, summer }) {
  assert.deepEqual(spring.policy[0].picks, ['poppy']);
  const body = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="940" height="586" viewBox="0 0 940 586" role="img" aria-labelledby="t d">',
    '<title id="t">One wildcard, two deadlines</title>',
    '<desc id="d">Rows are the first ticket. Columns are the second. Spring has 24 successful paths. Summer adds 14 paths where one ticket is poppy, for 38 of 90 possible paths.</desc>',
    '<rect width="940" height="586" rx="18" fill="#fafbf8"/>',
    '<g font-family="Arial, Helvetica, sans-serif">',
    text(34, 45, 'One wildcard, two deadlines', 30, color.ink, 700),
    text(
      34,
      77,
      'Ten tickets. Draw twice without replacement. Fill fern, iris and poppy.',
      19,
      color.muted
    ),
    '<path d="M34 96H906 M470 122V476 M34 500H906" fill="none" stroke="#c9d4cc"/>',
  ];
  for (let j = 0; j < 2; j++) {
    const x = 110 + j * 456;
    const y = 210;
    let wins = 0,
      possible = 0;
    body.push(
      text(
        x - 60,
        133,
        j ? 'SUMMER   /   Choose last' : 'SPRING   /   Choose first',
        18,
        color.muted,
        600
      )
    );
    for (let i = 0; i < 10; i++) {
      body.push(
        text(x + i * 27 + 4, y - 9, bag[i], 15, color.muted, 600),
        text(x - 24, y + 17 + i * 27, bag[i], 15, color.muted, 600)
      );
      for (let k = 0; k < 10; k++) {
        const left = x + k * 27,
          top = y + i * 27;
        if (i === k) {
          body.push(
            '<path stroke="' +
              color.slash +
              '" stroke-width="2" d="M' +
              (left + 5) +
              ' ' +
              (top + 18) +
              'l13-13"/>'
          );
          continue;
        }
        possible++;
        const drawn = bag[i] + bag[k];
        const early = drawn.includes('F') && drawn.includes('I');
        const late = bag[i] !== bag[k] && !drawn.includes('-');
        const extra = j && late && !early;
        if (early || extra) wins++;
        const fill = early ? color.early : extra ? color.extra : color.pale;
        body.push(
          '<rect x="' +
            left +
            '" y="' +
            top +
            '" width="23" height="23" rx="4" fill="' +
            fill +
            '"/>'
        );
        if (extra)
          body.push(
            '<circle cx="' +
              (left + 11.5) +
              '" cy="' +
              (top + 11.5) +
              '" r="3.2" fill="white"/>'
          );
      }
    }
    const expected = j ? summer : spring;
    assert.equal(possible, expected.paths);
    assert.equal(wins, expected.wins);
    body.push(
      text(
        x - 60,
        169,
        wins + ' / ' + possible + '    ' + ((100 * wins) / possible).toFixed(2) + '%',
        27,
        color.ink,
        700
      )
    );
  }
  body.push(
    '<rect x="34" y="520" width="18" height="18" rx="3" fill="' + color.early + '"/>',
    text(62, 535, 'Win in both'),
    '<rect x="218" y="520" width="18" height="18" rx="3" fill="' +
      color.extra +
      '"/><circle cx="227" cy="529" r="3" fill="white"/>',
    text(246, 535, 'Win only in summer'),
    '<rect x="465" y="520" width="18" height="18" rx="3" fill="' + color.pale + '"/>',
    text(493, 535, 'Incomplete'),
    '<path stroke="' + color.slash + '" stroke-width="2" d="M675 536l14-14"/>',
    text(700, 535, 'Same ticket twice'),
    text(
      34,
      566,
      'Rows first, columns second.    F = fern      I = iris      P = poppy      – = blank',
      17,
      color.muted
    ),
    '</g>',
    '</svg>'
  );
  return body.join('\n') + '\n';
}
