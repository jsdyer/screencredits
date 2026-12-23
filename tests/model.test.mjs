import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const data = JSON.parse(
  readFileSync(new URL('../web/records.json', import.meta.url), 'utf8'),
);

import { find, index, norm } from '../web/model.mjs';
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
