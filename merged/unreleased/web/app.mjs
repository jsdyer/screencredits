import { buildIndex, fieldLabels, readFile, searchRows, tableFrom } from "./import.mjs?v=2";
import { snapshot, restore, readCopy, saveCopy, forgetCopy } from "./saved.mjs";

const $ = id => document.getElementById(id);
const format = new Intl.NumberFormat("en-CA");
const source = "https://cmf-fmc.ca/funded-projects/";
const pageSize = 24;
const filterFields = ["year", "program", "type", "platform", "delivery", "activity", "status", "region"];
let active = null, draft = null, records = [], page = 0, loadId = 0;
let pinned = new Set();

function node(tag, text, classes) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (classes) item.className = classes;
  return item;
}

function button(text, action, classes = "") {
  const item = node("button", text, classes);
  item.type = "button";
  item.addEventListener("click", action);
  return item;
}

function link(text, url) {
  const item = node("a", text, "action plain");
  item.href = url;
  item.target = "_blank";
  item.rel = "noopener noreferrer";
  return item;
}

function optionList(select, entries, firstLabel, chosen) {
  select.replaceChildren(new Option(firstLabel, ""), ...entries.map(([value, label]) => new Option(label, value)));
  select.value = chosen === undefined || chosen === -1 ? "" : String(chosen);
  if (select.selectedIndex < 0) select.selectedIndex = 0;
}

function makeSelect(label, id) {
  const item = node("label", label);
  const select = node("select");
  select.id = id;
  item.append(select);
  return [item, select];
}

function clearSearch() {
  $("query").value = "";
  $("sort").value = "source";
  $("filters").querySelectorAll("select").forEach(select => { select.value = ""; });
  page = 0;
  render();
}

function setFilters() {
  const selectNodes = [];
  for (const key of filterFields) {
    const values = [...new Set(records.map(row => row[key]).filter(Boolean))]
      .sort((a, b) => key === "year" ? b.localeCompare(a) : a.localeCompare(b));
    if (!values.length) continue;
    const [label, select] = makeSelect(fieldLabels[key], `filter-${key}`);
    optionList(select, values.map(value => [value, value]), "Any");
    select.addEventListener("change", () => { page = 0; render(); });
    selectNodes.push(label);
  }
  $("filters").replaceChildren(...selectNodes);
}

function datasetReady(context, mapping) {
  const indexed = buildIndex(context.table.contents, mapping);
  if (!indexed.length) throw new Error("There are no project titles in the selected column. Check the title column and header row.");
  active = { ...context, mapping };
  records = indexed;
  pinned = new Set();
  const missing = active.table.contents.length - indexed.length;
  $("file-info").textContent = `${active.file.name} · ${format.format(records.length)} project rows${missing ? ` · ${format.format(missing)} without a title omitted` : ""}`;
  $("search-heading").textContent = active.example ? "Try the fictional projects" : active.savedAt ? "Search saved columns" : "Search your export";
  if (active.example) $("file-info").textContent += " · Search Fogbound to see the same game at two stages. All titles and studios are invented.";
  if (active.savedAt) $("file-info").textContent += " · Matched columns only";
  $("load-note").textContent = `Opened ${active.file.name}.`;
  $("change-mapping").hidden = !!active.example;
  $("lookup-note").hidden = !!active.example;
  reportStorage("");
  copyControls();
  $("mapping-panel").hidden = true;
  $("welcome").hidden = true;
  $("explorer").hidden = false;
  draft = null;
  setFilters();
  clearSearch();
}

function editMapping(context, mapping = context.table.suggested) {
  draft = context;
  const entries = context.rows.slice(0, 30).map((cells, row) => [
    row, `${row + 1} · ${cells.filter(Boolean).slice(0, 3).join(" / ").slice(0, 95)}`,
  ]);
  optionList($("header-row"), entries, "Choose a row", context.table.headerIndex);
  $("header-row").options[0].disabled = true;
  const columns = context.table.headers.map((name, index) => [index, name]);
  const inputs = Object.entries(fieldLabels).map(([key, label]) => {
    const [item, select] = makeSelect(label + (key === "title" ? " (required)" : ""), `map-${key}`);
    optionList(select, columns, key === "title" ? "Choose a column" : "No column", mapping[key]);
    if (key === "title") select.required = true;
    return item;
  });
  $("mapping-fields").replaceChildren(...inputs);
  $("mapping-error").textContent = "";
  $("mapping-panel").hidden = false;
}

async function load(file) {
  const id = ++loadId;
  if (!file) return;
  $("load-note").textContent = `Reading ${file.name}…`;
  $("mapping-panel").hidden = true;
  draft = null;
  try {
    const rows = await readFile(file);
    if (id !== loadId) return;
    const table = tableFrom(rows);
    const context = { file, rows, table };
    if (table.suggested.title >= 0) {
      datasetReady(context, table.suggested);
      $("search-heading").focus();
    }
    else {
      $("load-note").textContent = "Choose the project title column to finish opening the file.";
      editMapping(context);
      $("header-row").focus();
    }
  } catch (error) {
    if (id === loadId) $("load-note").textContent = error.message;
  }
}

function originLookup(record) {
  const url = new URL(source);
  url.searchParams.set("_project_search", record.title);
  return url;
}

function researchLink(record) {
  const search = new URL("https://duckduckgo.com/");
  const quote = value => `"${value.replaceAll('"', "")}"`;
  search.searchParams.set("q", [record.title, record.applicant].filter(Boolean).map(quote).join(" "));
  return search;
}

// Only public assets are fetched. Avoid even preparing a URL with
// imported values until the visitor explicitly chooses an outside lookup.
function externalLookup(label, url) {
  return button(label, () => window.open(url().href, "_blank", "noopener,noreferrer"), "plain");
}

let credits;
async function loadCredits() {
  const [response, model] = await Promise.all([
    fetch(new URL("../records.json", import.meta.url), {credentials:"omit", referrerPolicy:"no-referrer"}),
    import("../model.mjs"),
  ]);
  if (!response.ok) throw new Error("Credit lists unavailable");
  const data = await response.json();
  if (!Array.isArray(data.rows) || !data.rows.length || data.rows.length !== data.count) {
    throw new Error("Credit list incomplete");
  }
  return { data, compare: model.creditMatches };
}

async function showCredits(record) {
  const output = node("div", "Opening the public credit lists…");
  $("credit-results").replaceChildren(output);
  $("compare").disabled = true;
  try {
    credits ??= loadCredits();
    const {data, compare} = await credits;
    if (!output.isConnected) return;
    const matches = compare(data.rows, record);
    const titleCount = matches.filter(m => m.sameTitle).length;
    const applicantCount = matches.filter(m => m.sameApplicant).length;
    output.replaceChildren(
      node("p", `Canadian Heritage · ${format.format(data.count)} records checked ${data.edition}. Full names must agree apart from case and spacing.`, "muted"),
      node("strong", `Title matches ${format.format(titleCount)} · ${record.applicant ? "Applicant matches " + format.format(applicantCount) : "No applicant supplied"}`),
      node("p", matches.length ? "One row can match both fields. A shared name alone cannot establish that this project was certified or released." :
        "No matching entries. Check different spellings or working titles. These lists cover film and television only."),
    );
    if (!matches.length) return;
    const list = node("ul");
    let offset = 0;
    const more = button("Show more credit records", append, "plain");
    function append() {
      const next = matches.slice(offset, offset + 6);
      for (const match of next) {
        const source = data.sources[match.file];
        const label = match.sameTitle && match.sameApplicant ? "Title and applicant" :
          match.sameTitle ? "Title" : "Applicant";
        const item = node("li");
        item.append(node("span", label, "label"), node("strong", match.printedTitle),
          node("span", match.recipients.join(" · ")),
          link(`${source.period} CSV · row ${format.format(match.num)} ↗`, source.url));
        list.append(item);
      }
      offset += next.length;
      more.hidden = offset >= matches.length;
    }
    output.append(list, more);
    append();
  } catch {
    credits = null;
    if (!output.isConnected) return;
    output.textContent = "The public credit lists could not load. Your funding rows are still available. Try again when online.";
    $("compare").disabled = false;
  }
}

$("record").addEventListener("close", () => {
  $("compare").onclick = null;
  $("credit-results").replaceChildren();
  $("record-actions").replaceChildren();
  $("record-data").replaceChildren();
  $("record-title").textContent = $("record-source").textContent = "";
});

function openRecord(record) {
  $("record-title").textContent = record.title;
  $("record-label").textContent = active.example ? "Fictional practice row" : "Imported funding row";
  $("record-source").textContent = `From ${active.file.name}`;
  const pin = button("", () => togglePin(record), "plain");
  setupPin(pin, record);
  $("credits").hidden = $("external-note").hidden = !!active.example;
  $("credit-results").replaceChildren();
  $("compare").disabled = false;
  $("compare").onclick = active.example ? null : () => showCredits(record);
  if (active.example) $("record-actions").replaceChildren(pin);
  else $("record-actions").replaceChildren(externalLookup("Find on CMF ↗", () => originLookup(record)), externalLookup("Search the web ↗", () => researchLink(record)), pin);
  const pairs = active.table.headers.flatMap((header, index) => {
    const value = record.cells[index]?.trim();
    return value ? [node("dt", header), node("dd", value)] : [];
  });
  $("record-data").replaceChildren(...pairs);
  if (!$("record").open) $("record").showModal();
}

function setupPin(control, record) {
  control.dataset.pin = String(record.id);
  updatePin(control, record);
}

function updatePin(control, record) {
  const saved = pinned.has(record.id);
  control.textContent = saved ? "Pinned" : "Pin to queue";
  control.setAttribute("aria-pressed", String(saved));
}

function togglePin(record) {
  if (pinned.has(record.id)) pinned.delete(record.id);
  else pinned.add(record.id);
  for (const control of document.querySelectorAll(`[data-pin="${record.id}"]`)) updatePin(control, record);
  renderQueue();
}

function renderQueue() {
  const items = records.filter(record => pinned.has(record.id));
  $("queue-info").textContent = items.length ? `${format.format(items.length)} pinned in this tab` : "Pin rows to keep them handy until you close the tab.";
  $("queue").replaceChildren(...items.map(record => {
    const item = node("li");
    item.append(button(record.title, () => openRecord(record)));
    return item;
  }));
}

function renderCard(record) {
  const card = node("article", undefined, "card");
  const tags = [record.year, record.type, record.activity].filter(Boolean);
  if (tags.length) card.append(node("p", tags.join(" · "), "label"));
  const title = node("h3");
  title.append(button(record.title, () => openRecord(record)));
  card.append(title);
  if (record.applicant) card.append(node("p", record.applicant));
  const context = [record.program, record.platform, record.delivery, record.region, record.status].filter(Boolean);
  if (context.length) card.append(node("p", context.join(" · "), "muted"));
  const actions = node("div", undefined, "line-actions");
  const pin = button("", () => togglePin(record), "plain");
  setupPin(pin, record);
  if (!active.example) actions.append(externalLookup("Find on CMF ↗", () => originLookup(record)));
  actions.append(pin);
  card.append(actions);
  return card;
}

function getFilters() {
  return Object.fromEntries(filterFields.map(key => [key, $(`filter-${key}`)?.value || ""]));
}

function renderYears(rows, selected) {
  const years = new Map();
  for (const row of rows) if (row.year) years.set(row.year, (years.get(row.year) || 0) + 1);
  const max = Math.max(0, ...years.values());
  const controls = [...years].sort(([a], [b]) => b.localeCompare(a)).map(([year, count]) => {
    const control = button("", () => {
      $("filter-year").value = selected === year ? "" : year;
      page = 0;
      render();
      [...$("years").children].find(b => b.dataset.year === year)?.focus();
    });
    control.dataset.year = year;
    control.setAttribute("aria-pressed", String(selected === year));
    const meter = node("meter");
    meter.min = 0;
    meter.max = max;
    meter.value = count;
    meter.setAttribute("aria-hidden", "true");
    control.append(node("span", year), node("span", format.format(count)), meter);
    return control;
  });
  $("years").replaceChildren(...(controls.length ? controls : [node("p", "No fiscal years in these results.", "muted")]));
}

function compareYears(a, b, descending) {
  if (!a.year || !b.year) return Number(!a.year) - Number(!b.year);
  return (descending ? -1 : 1) * a.year.localeCompare(b.year);
}

function render() {
  if (!active) return;
  const filters = getFilters();
  const comparison = searchRows(records, $("query").value, { ...filters, year: "" });
  const matches = filters.year ? comparison.filter(row => row.year === filters.year) : comparison;
  const order = $("sort").value;
  if (order !== "source") matches.sort(order === "name" ?
    (a, b) => a.title.localeCompare(b.title) :
    (a, b) => compareYears(a, b, order === "recent"));
  page = Math.min(page, Math.max(0, Math.ceil(matches.length / pageSize) - 1));
  const limit = Math.ceil(matches.length / pageSize);
  const cards = matches.slice(page * pageSize, (page + 1) * pageSize).map(renderCard);
  if (!matches.length) {
    const empty = node("div", undefined, "panel");
    empty.append(node("h3", "No project rows match"), node("p", "Try a shorter search or clear a filter."), button("Clear search and filters", clearSearch, "plain"));
    cards.push(empty);
  }
  $("cards").replaceChildren(...cards);
  $("result-count").textContent = `${format.format(matches.length)} matching ${matches.length === 1 ? "row" : "rows"}`;
  $("pages").hidden = limit < 2;
  $("previous").disabled = page === 0;
  $("next").disabled = page >= limit - 1;
  $("page-number").textContent = `Page ${page + 1} of ${limit || 1}`;
  renderYears(comparison, filters.year);
  renderQueue();
}

$("file").addEventListener("change", event => {
  load(event.target.files[0]);
  event.target.value = "";
});
$("change-mapping").addEventListener("click", () => {
  editMapping(active, active.mapping);
  $("header-row").focus();
});
$("cancel-mapping").addEventListener("click", () => {
  draft = null;
  $("mapping-panel").hidden = true;
  $("load-note").textContent = active ? `Opened ${active.file.name}.` : "";
  $(active ? "change-mapping" : "file").focus();
});
$("header-row").addEventListener("change", event => {
  try {
    const table = tableFrom(draft.rows, Number(event.target.value));
    editMapping({ ...draft, table });
    $("header-row").focus();
  } catch (error) { $("mapping-error").textContent = error.message; }
});
$("mapping-form").addEventListener("submit", event => {
  event.preventDefault();
  if (!draft) return;
  const mapping = Object.fromEntries(Object.keys(fieldLabels).map(key => {
    const value = $(`map-${key}`).value;
    return [key, value === "" ? -1 : Number(value)];
  }));
  if (mapping.title < 0) {
    $("mapping-error").textContent = "Choose the project title column.";
    return;
  }
  try {
    datasetReady(draft, mapping);
    $("search-heading").focus();
  } catch (error) { $("mapping-error").textContent = error.message; }
});
$("clear-file").addEventListener("click", () => {
  loadId++;
  active = draft = null;
  records = [];
  pinned.clear();
  $("mapping-panel").hidden = true;
  $("explorer").hidden = true;
  $("welcome").hidden = false;
  $("load-note").textContent = hasCopy ? "Closed the open view. The saved copy will still reopen next time." : "Closed the open view.";
  $("query").value = "";
  reportStorage("");
  copyControls();
  for (const id of ["filters", "file-info", "cards", "years", "queue", "record-data", "record-title", "record-source", "record-actions", "header-row", "mapping-fields", "mapping-error"]) {
    $(id).replaceChildren();
  }
  $("file").focus();
});
$("query").addEventListener("input", () => { page = 0; render(); });
$("sort").addEventListener("change", () => { page = 0; render(); });
$("clear-search").addEventListener("click", clearSearch);
$("previous").addEventListener("click", () => { page--; render(); $("results-heading").focus(); });
$("next").addEventListener("click", () => { page++; render(); $("results-heading").focus(); });
for (const suggestion of $("suggestions").querySelectorAll("[data-search]")) {
  suggestion.addEventListener("click", () => {
    $("query").value = suggestion.dataset.search;
    page = 0;
    render();
    $("query").focus();
  });
}

let hasCopy = false, busy = false;
function copyControls() {
  $("saved-copy").hidden = !hasCopy;
  $("remember-panel").hidden = !active || !!active.example;
  $("remember").textContent = hasCopy ? "Replace saved copy in this browser" : "Remember in this browser";
  for (const id of ["remember","reopen","forget"]) $(id).disabled = busy;
}

function reportStorage(message) {
  $("storage-note").textContent = message;
  $("save-result").textContent = message;
}

function identifyCopy(saved) {
  hasCopy = !!saved;
  $("saved-info").textContent = saved ?
    `Saved in this browser · ${saved.fileName} · ${format.format(saved.contents.length)} rows · ${new Date(saved.savedAt).toLocaleString("en-CA")}` : "";
  copyControls();
}

async function openSaved(initial = false) {
  const id = ++loadId;
  busy = true;
  copyControls();
  try {
    const saved = await readCopy();
    if (!saved) {
      identifyCopy(null);
      if (!initial) reportStorage("No copy remains in this browser. Open your original export to start again.");
      return;
    }
    hasCopy = true;
    const context = restore(saved);
    identifyCopy(saved);
    // A file or example selected while storage was opening takes precedence.
    if (id !== loadId || (initial && location.hash === "#example")) return;
    datasetReady(context, context.mapping);
    reportStorage("Opened the saved columns. Use a new CMF export to check for later funding.");
    if (!initial) $("query").focus();
  } catch {
    if (hasCopy) $("saved-info").textContent = "Unreadable saved copy";
    reportStorage(hasCopy ? "The saved data could not be opened. Delete it or replace it from your original export." :
      "Could not access local storage. You can still use a file in this tab.");
  } finally {
    busy = false;
    copyControls();
  }
}

$("remember").addEventListener("click", async () => {
  if (!active || active.example || busy) return;
  busy = true;
  copyControls();
  try {
    const saved = snapshot(active, records);
    await saveCopy(saved);
    identifyCopy(saved);
    reportStorage(`Saved ${saved.fileName}. Its matched columns will reopen here next time. Save again after changing the mapping.`);
  } catch {
    reportStorage("Could not save this copy. Check browser storage permissions or try a smaller export. The open data is still usable.");
  } finally {
    busy = false;
    copyControls();
  }
});
$("reopen").addEventListener("click", () => openSaved());
$("forget").addEventListener("click", async () => {
  if (busy) return;
  busy = true;
  copyControls();
  try {
    await forgetCopy();
    identifyCopy(null);
    reportStorage("Saved copy deleted. It will no longer reopen. Any open rows stay in this tab until you close them.");
    $("file").focus();
  } catch {
    reportStorage("Could not delete the saved copy. Check your browser’s site storage settings and try again.");
  } finally {
    busy = false;
    copyControls();
  }
});

function openExample() {
  ++loadId;
  const rows = [
    ["Project title","Applicant","Fiscal year","Content type","Activity","Platform","Region"],
    ["Fogbound Post Office","Imaginary Lantern Studio","2020–21","Game","Prototype","PC","Nova Scotia"],
    ["Fogbound Post Office","Imaginary Lantern Studio","2022–23","Game","Production","PC","Nova Scotia"],
    ["The Last Ferry to Tuesday","Imaginary Lantern Studio","2023–24","Interactive documentary","Development","Web","Nova Scotia"],
    ["Moonlight Switchboard","Invented North Pictures","2021–22","Film","Production","Television","Manitoba"],
    ["Postcards from a Future Forest","Fictional Fir Works","2023–24","Educational application","Prototype","Mobile","British Columbia"],
    ["Radio for Sleeping Islands","Fictional Fir Works","2024–25","Interactive audio","Production","Web","British Columbia"],
  ];
  const table = tableFrom(rows);
  datasetReady({ file:{name:"Fictional practice data"}, rows, table, example:true }, table.suggested);
  if (location.hash === "#example") history.replaceState(null, "", location.pathname + location.search);
  $("query").focus();
}
$("example").addEventListener("click", openExample);
window.addEventListener("hashchange", () => { if (location.hash === "#example") openExample(); });
openSaved(true);
if (location.hash === "#example") openExample();
