import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const data = JSON.parse(
  readFileSync(new URL('../web/records.json', import.meta.url), 'utf8'),
);

import {
  find,
  index,
  norm,
  byCompany,
  creditMatches,
  byFile,
  sharedNames,
  exact,
  questions,
  previewTitle,
} from '../web/model.mjs';
const rows = index(data.rows);
test('coverage, aliases and company follow-through', () => {
  assert.equal(rows.length, 33952);
  const creek = find(rows, { q: 'schitts creek' });
  assert.equal(creek.length, 7);
  assert.equal(creek[0].num, 16568);
  assert.equal(creek[0].companies[0], 'Not A Real Company Productions Inc.');
  assert.equal(find(rows, { q: 'trailer park boys' }).length, 28);
  assert.equal(find(rows, { list: '0' }).length, 12237);
  assert.equal(find(rows, { company: 'Productions Pixcom Inc.' }).length, 251);
  assert.equal(norm('Été d’été'), 'ete dete');
});
test('extra credit and field filters', () => {
  const x = index([
    [2, 5, 'Show', ['École', 'New studio']],
    [2, 6, 'Other', ['New Studio II']],
  ]);
  assert.equal(find(x, { q: 'ecole', field: 'company' }).length, 1);
  assert.equal(find(x, { q: 'ecole', field: 'title' }).length, 0);
  assert.equal(find(x, { company: 'new studio' }).length, 1);
});

const cfg = JSON.parse(
  readFileSync(new URL('../web/presets.json', import.meta.url), 'utf8'),
);

test('company badges count source rows once each and retain both lists', () => {
  const x = index([
    [0, 3, 'First (I)', ['Studio Inc.', 'STUDIO   Inc.']],
    [0, 4, 'First (II)', ['STUDIO Inc.']],
    [1, 3, 'Encore', ['Studio Inc.']],
    [1, 4, 'Encore', ['Studio Inc']],
  ]);
  const groups = byCompany(x);
  assert.deepEqual(groups.get('studio inc.'), [x[0], x[1], x[2]]);
  assert.deepEqual(groups.get('studio inc'), [x[3]]);
  assert.equal(previewTitle(x[0], groups.get('studio inc.')), 'Encore');
  assert.equal(previewTitle(x[3], groups.get('studio inc')), undefined);
  assert.equal(previewTitle(x[0], [x[0], x[1]]), 'First (II)');
  assert.equal(previewTitle(x[0], [x[0], x[0]]), undefined);
});

test('each Double Feature clue resolves to one supported answer', () => {
  const rounds = questions(rows, cfg.quiz);
  const grouped = byCompany(rows);
  assert.equal(rounds.length, cfg.quiz.length);
  assert.equal(new Set(rounds.map((r) => r.id)).size, rounds.length);
  for (const { id, clue, answer, options } of rounds) {
    assert.match(id, /^[a-z0-9-]+$/);
    assert.equal(options.length, 3);
    assert.deepEqual(
      options.filter((o) => sharedNames(clue, o).length),
      [answer],
    );
    for (const company of sharedNames(clue, answer))
      assert.deepEqual(grouped.get(exact(company)), find(rows, { company }));
  }
  const first = rounds.find((r) => r.id === 'degrassi');
  assert.deepEqual(
    [first.clue.file, first.clue.num, first.answer.file, first.answer.num],
    [0, 2848, 0, 5519],
  );
  assert.equal(grouped.get('epitome pictures inc.').length, 27);
  const french = rounds.find((r) => r.id === 'arthur');
  assert.deepEqual(sharedNames(french.clue, french.answer), [
    'Gregg Productions Inc.',
  ]);
});

test('new questions accept reordered rows, reject ambiguous or missing records', () => {
  const extra = { id: 'new', title: 'Épisode', choices: ['A', 'B', 'C'] };
  const more = [
    [0, 8, 'Épisode', ['1', 'Ciné  Ltd.']],
    [1, 8, 'A', ['Ciné Ltd']],
    [1, 7, 'B', ['Cine Ltd.']],
    [1, 6, 'C', ['ciné Ltd.']],
  ];
  assert.equal(
    questions(index([...more].reverse()), [extra])[0].answer.title,
    'C',
  );
  for (const changed of [
    more.slice(1),
    [...more, [1, 99, 'C', ['ciné Ltd.']]],
    [...more.slice(0, 3), [1, 7, 'C', ['New company']]],
    [...more.slice(0, 1), [1, 2, 'A', ['1']], ...more.slice(2)],
  ])
    assert.deepEqual(questions(index(changed), [extra]), []);
  assert.deepEqual(
    questions(index(more), [{ ...extra, choices: ['A', 'A', 'C'] }]),
    [],
  );
});

test('company bar counts use the two complete source groups, preserving row order', () => {
  const matches = find(rows, { company: 'Epitome Pictures Inc.' });
  const groups = byFile(matches, data.sources);
  assert.deepEqual(
    groups.map((g) => g.rows.length),
    [17, 10],
  );
  assert.deepEqual(
    groups.flatMap((g) => g.rows),
    matches,
  );
  assert.deepEqual(byFile([], data.sources), []);
  const extra = index([[2, 20, 'Future', ['Extra']]]);
  assert.equal(
    byFile(extra, [...data.sources, { period: 'Another' }])[0].file,
    '2',
  );
});

test('CMF comparisons distinguish each exact field and preserve repeated records', () => {
  const sample = [
    [0, 3, 'Another show', ['Studio Inc.', 'Studio Inc.']],
    [0, 4, 'Project A', ['Studio Inc']],
    [1, 2, 'Project A', ['Another', 'Studio Inc.']],
    [0, 6, 'Project A', ['Studio Inc.']],
    [1, 9, 'Project A (I)', ['Studio Inc']],
  ];
  const results = creditMatches(sample, {title:' Project   A ', applicant:'studio inc.'});
  assert.deepEqual(results.map(r => [r.num, r.sameTitle, r.sameApplicant]), [
    [2, true, true], [6, true, true], [4, true, false], [3, false, true],
  ]);
  assert.deepEqual(creditMatches(sample, {}), []);
  assert.equal(creditMatches(sample, {title:'Project A'}).length, 3);
  assert.equal(creditMatches(data.rows, {applicant:'Epitome Pictures Inc.'}).length, 27);
});
