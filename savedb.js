// savedb.js — the game's browser database.
//
// The Java game saves 3 small files. In the browser, CheerpJ keeps them in its own /files folder.
// index.html copies them every few seconds into this database, as clear tables, so they can be
// shown in the browser: in data.html, or in F12 -> Application -> IndexedDB -> SolarSystemAdventureDB.
// Nothing is sent to a server: the database lives only in the player's own browser.

export const DB_NAME = "SolarSystemAdventureDB";
export const STORES = ["progress", "explorerLog", "settings", "info"];
export const PLANETS = ["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"];

// Opens the database. The first time, it makes the 4 tables (IndexedDB calls them object stores).
export function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore("progress", { keyPath: "key" });     // planet, memory, sound, path, finished
      db.createObjectStore("explorerLog", { keyPath: "id" });   // one row per fact learned
      db.createObjectStore("settings", { keyPath: "key" });     // playerName, soundOn
      db.createObjectStore("info", { keyPath: "key" });         // when the last copy was made
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Empties one table and writes the new rows, in a single transaction.
export function replaceRows(db, store, rows) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    const table = tx.objectStore(store);
    table.clear();
    for (const row of rows) {
      table.put(row);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Reads every row of one table.
export function readRows(db, store) {
  return new Promise((resolve, reject) => {
    const request = db.transaction(store, "readonly").objectStore(store).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// A .properties file, as Java's Properties.store() writes it:
// lines "key=value", comments start with # or !, special letters are written as \uXXXX.
export function parseProperties(text) {
  const rows = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "" || line.startsWith("#") || line.startsWith("!")) {
      continue;
    }
    let cut = -1;                                   // the first "=" or ":" that has no "\" before it
    for (let i = 0; i < line.length; i++) {
      if (line[i] === "\\") {
        i++;
      } else if (line[i] === "=" || line[i] === ":") {
        cut = i;
        break;
      }
    }
    const key = cut < 0 ? line : line.slice(0, cut);
    const value = cut < 0 ? "" : line.slice(cut + 1);
    rows.push({ key: unescapeJava(key.trim()), value: unescapeJava(value.trim()) });
  }
  return rows;
}

function unescapeJava(s) {
  return s.replace(/\\u([0-9a-fA-F]{4})|\\(.)/g, (all, hex, ch) => {
    if (hex) return String.fromCharCode(parseInt(hex, 16));
    if (ch === "t") return "\t";
    if (ch === "n") return "\n";
    if (ch === "r") return "\r";
    if (ch === "f") return "\f";
    return ch;                                      // \= \: \\ and "\ " become = : \ and a space
  });
}

// solar-log.csv: one line per fact, "planet;mission;fact" (ExplorerLog.save()).
export function parseLog(text) {
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    const p = line.split(";");
    if (p.length >= 3) {
      rows.push({ id: rows.length + 1, planet: p[0], mission: p[1], fact: p.slice(2).join(";") });
    }
  }
  return rows;
}
