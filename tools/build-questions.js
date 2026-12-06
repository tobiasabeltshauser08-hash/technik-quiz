// Baut js/questions.js aus den Quelldateien in tools/src/.
// Aufruf: node tools/build-questions.js
// Quellen: tech*.js ({Fach: [[d, Frage, richtig, falsch1, falsch2, falsch3, Erklärung], ...]}),
//          aw*.js ([[Unterkategorie, d, Frage, richtig, falsch1, falsch2, falsch3, Erklärung], ...]),
//          dazu die 150 Allgemeinwissen-Fragen aus ../mein-semester/js/quiz.js.
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const SRC = path.join(__dirname, "src");

function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
const out = [];
function add(f, k, d, q, right, wrong, e) {
  const c = hash("pos:" + q) % 4;
  const a = wrong.slice();
  a.splice(c, 0, right);
  const o = { id: "h" + hash(f + "|" + q).toString(36), f, d, q, a, c, e };
  if (k) o.k = k;
  out.push(o);
}

const files = fs.readdirSync(SRC).sort();
for (const file of files.filter(f => /^tech.*\.js$/.test(f))) {
  const src = require(path.join(SRC, file));
  for (const f of Object.keys(src)) for (const [d, q, r, w1, w2, w3, e] of src[f]) add(f, null, d, q, r, [w1, w2, w3], e);
}
// Allgemeinwissen aus Mein Semester übernehmen (Datei dort bleibt unverändert)
const msSrc = fs.readFileSync(path.join(ROOT, "..", "mein-semester", "js", "quiz.js"), "utf8");
const MS = new Function(msSrc + ";return QUIZ")();
for (const x of MS) add("Allgemeinwissen", x.k, 1, x.q, x.a[x.c], x.a.filter((_, i) => i !== x.c), x.e);
for (const file of files.filter(f => /^aw.*\.js$/.test(f))) {
  for (const [k, d, q, r, w1, w2, w3, e] of require(path.join(SRC, file))) add("Allgemeinwissen", k, d, q, r, [w1, w2, w3], e);
}

const lines = out.map(o => "  " + JSON.stringify(o));
const js = "// Handgeschriebene Fragen. Erzeugt von tools/build-questions.js aus tools/src/ – dort ändern und neu bauen.\n" +
  "// Format: {id, f: Fach, k?: Unterkategorie, d: Schwierigkeit 1–3, q: Frage, a: [4 Antworten], c: Index der richtigen, e: Erklärung}\n" +
  "var QUESTIONS = [\n" + lines.join(",\n") + "\n];\n" +
  "if (typeof module !== \"undefined\") module.exports = { QUESTIONS };\n";
fs.writeFileSync(path.join(ROOT, "js", "questions.js"), js);
const per = {};
out.forEach(o => per[o.f] = (per[o.f] || 0) + 1);
console.log(out.length, "Fragen", per);
