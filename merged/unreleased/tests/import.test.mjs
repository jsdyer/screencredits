import assert from "node:assert/strict";
import { test } from "node:test";
import { buildIndex, parseCSV, searchRows, tableFrom } from "../web/import.mjs";

test("reads a bilingual semicolon export with a quoted newline and punctuation", () => {
  const rows = parseCSV('\uFEFFsep=;\r\nTitre du projet;Société de production;Exercice financier;Activité;Notes\r\n"Échos; du Nord";Atelier Inc;2019 - 2020;Prototypage;"playable\nprototype"\r\n"Portrait ""en jeu""";Studio B;2025 - 2026;Production;Archive\r\n');
  const table = tableFrom(rows);
  const indexed = buildIndex(table.contents, table.suggested);
  assert.equal(indexed.length, 2);
  assert.equal(indexed[0].title, "Échos; du Nord");
  assert.equal(indexed[0].applicant, "Atelier Inc");
  assert.equal(indexed[0].year, "2019 - 2020");
  assert.equal(indexed[1].title, 'Portrait "en jeu"');
  assert.equal(searchRows(indexed, "echos prototype").length, 1);
  assert.equal(searchRows(indexed, "atelier", { year: "2025 - 2026" }).length, 0);
});

test("selects the real header past a report note and keeps all funding rows", () => {
  const rows = parseCSV('CMF report example\nProject Title,Applicant,Platform,Activity,Status\nProject A,Studio A,Web,Development,Decision\nProject A,Studio A,Web,Production,Contracted\n');
  const table = tableFrom(rows);
  const indexed = buildIndex(table.contents, table.suggested);
  assert.equal(table.headerIndex, 1);
  assert.deepEqual(searchRows(indexed, '"project a"', { platform: "Web" }).map(row => row.activity), ["Development", "Production"]);
  assert.equal(searchRows(indexed, "contracted").length, 1);
});

test("can map an unknown title field without changing original cells", () => {
  const table = tableFrom(parseCSV("Entry,Registrant,Platform\nOrbit,Company,Game\n"));
  assert.equal(table.suggested.title, -1);
  const history = buildIndex(table.contents, { ...table.suggested, title: 0, applicant: 1 });
  assert.equal(history[0].title, "Orbit");
  assert.equal(history[0].applicant, "Company");
  assert.deepEqual(history[0].cells, ["Orbit", "Company", "Game"]);
});

test("explains invalid or empty files", () => {
  assert.throws(() => parseCSV('Project Title,Applicant\n"bad'), /unfinished quoted/);
  assert.throws(() => tableFrom(parseCSV("Project Title,Applicant\n")), /no project rows/);
});

import { snapshot, restore } from "../web/saved.mjs";
import { readFile } from "../web/import.mjs";

test("remember only mapped columns and usable rows, preserve a custom title-only mapping", () => {
  const rows = [["notes"], ["Private", "Production"], ["confidential", "Orbit"], ["ignore", ""]];
  const table = tableFrom(rows,1);
  const mapping = {...table.suggested,title:1};
  const saved = snapshot({table,mapping,file:{name:"games.xlsx"}},buildIndex(table.contents,mapping));
  assert.deepEqual(saved.headers, ["Production"]);
  assert.deepEqual(saved.contents, [["Orbit"]]);
  assert.doesNotMatch(JSON.stringify(saved),/confidential|Private|ignore/);
  const opened = restore(saved);
  assert.equal(opened.mapping.title,0);
  assert.equal(buildIndex(opened.table.contents,opened.mapping)[0].title,"Orbit");
  assert.throws(()=>restore({...saved,mapping:{...saved.mapping,title:4}}),/cannot be read/);
  assert.throws(()=>snapshot({example:true},[]),/own export/);
});

test("explain conversion of older Excel workbooks", async () => {
  await assert.rejects(readFile({name:"legacy.xls",size:8,arrayBuffer:async()=>new Uint8Array([208,207]).buffer}),/Save As/);
});
