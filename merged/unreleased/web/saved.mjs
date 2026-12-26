import { fieldLabels, tableFrom } from "./import.mjs?v=2";

const name = "coolcode:unreleased:projects";
const fields = Object.keys(fieldLabels);

// Only keep the columns the visitor chose. An export can have several sheets,
// private notes, and extra fields that are useful only in the open tab.
export function snapshot(active, records, now = new Date()) {
  if (active.example || !records.length) throw new Error("Open your own export first.");
  const columns = [...new Set(fields.map(key => active.mapping[key]).filter(i => i >= 0))].sort((a,b) => a-b);
  return {
    version: 1, fileName: active.file.name, savedAt: now.toISOString(),
    mapping: Object.fromEntries(fields.map(key => [key, columns.indexOf(active.mapping[key])])),
    headers: columns.map(i => active.table.headers[i]),
    contents: records.map(row => columns.map(i => row.cells[i] || "")),
  };
}

export function restore(saved) {
  const invalid = new Error("This saved copy cannot be read. Open the original export and save it again, or delete the copy.");
  const {version, fileName, savedAt, mapping, headers, contents} = saved;
  const text = value => typeof value === "string";
  if (version !== 1 || !text(fileName) || !text(savedAt) || !Number.isFinite(Date.parse(savedAt)) ||
      !Array.isArray(headers) || !headers.length || headers.length > fields.length || !headers.every(text) ||
      !Array.isArray(contents) || !contents.length || contents.length > 100000 ||
      !contents.every(row => Array.isArray(row) && row.length === headers.length && row.every(text)) ||
      !mapping || mapping.title < 0 ||
      !fields.every(k => Number.isInteger(mapping[k]) && mapping[k] >= -1 && mapping[k] < headers.length)) {
    throw invalid;
  }
  const rows = [headers, ...contents];
  const table = tableFrom(rows, 0);
  return {file:{name:fileName}, rows, table, mapping, savedAt};
}

// Opening a previously unseen database normally creates it. Abort that upgrade
// on reads so a first visit leaves no database behind. Close after each transaction.
function withCopy(mode, value) {
  return new Promise((resolve, reject) => {
    let missing = false, blocked = false;
    const request = indexedDB.open(name, 1);
    request.onblocked = () => { blocked = true; reject(new Error("Storage is busy.")); };
    request.onupgradeneeded = () => {
      if (mode === "save" && !blocked) request.result.createObjectStore("exports");
      else { missing = true; request.transaction.abort(); }
    };
    request.onerror = () => missing ? resolve(null) : reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      try {
        if (blocked) return;
        const tx = db.transaction("exports", mode === "read" ? "readonly" : "readwrite");
        tx.onabort = () => reject(tx.error);
        const store = tx.objectStore("exports");
        const op = mode === "read" ? store.get("current") :
          mode === "save" ? store.put(value, "current") : store.delete("current");
        tx.oncomplete = () => resolve(op.result ?? null);
      } catch (error) { reject(error); }
      finally { db.close(); }
    };
  });
}

export const readCopy = () => withCopy("read");
export const saveCopy = value => withCopy("save", value);
export const forgetCopy = () => withCopy("forget");
