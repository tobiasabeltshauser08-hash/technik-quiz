// Tests für js/questions.js und js/generators.js – Aufruf: npm test
const assert = require("assert");
const { QUESTIONS } = require("../js/questions.js");
const GEN = require("../js/generators.js");

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("ok   " + name); }
  catch (e) { failed++; console.log("FAIL " + name + "\n     " + (e && e.message)); }
}
const BAD = /NaN|undefined|Infinity|^null$/;
function checkQuestion(x, where) {
  assert.ok(typeof x.q === "string" && x.q.trim(), where + ": Frage leer");
  assert.ok(Array.isArray(x.a) && x.a.length === 4, where + ": nicht genau 4 Antworten");
  for (const a of x.a) assert.ok(typeof a === "string" && a.trim() && !BAD.test(a), where + ": ungültige Antwort „" + a + "“");
  assert.strictEqual(new Set(x.a).size, 4, where + ": doppelte Antworten " + JSON.stringify(x.a));
  assert.ok(Number.isInteger(x.c) && x.c >= 0 && x.c <= 3, where + ": c außerhalb 0–3");
  assert.ok(typeof x.e === "string" && x.e.trim() && !BAD.test(x.e), where + ": Erklärung fehlt/ungültig: " + x.e);
  assert.ok(!BAD.test(x.q), where + ": Frage enthält " + x.q);
  assert.ok([1, 2, 3].includes(x.d), where + ": d muss 1–3 sein");
}

const FAECHER = ["Mathe", "Physik", "Technische Mechanik", "Elektrotechnik", "Thermodynamik", "Werkstoffkunde",
  "Informatik", "Strömungsmechanik", "Maschinenelemente", "Allgemeinwissen"];

// ---------- Handgeschriebene Fragen ----------
test("Handgeschrieben: Format jeder Frage", () => QUESTIONS.forEach((x, i) => checkQuestion(x, "#" + i + " " + x.q)));
test("Handgeschrieben: nur bekannte Fächer", () => QUESTIONS.forEach(x => assert.ok(FAECHER.includes(x.f), x.f)));
test("Handgeschrieben: keine doppelten Fragen und IDs", () => {
  const q = new Set(), id = new Set();
  for (const x of QUESTIONS) {
    const k = x.q.trim().toLowerCase();
    assert.ok(!q.has(k), "doppelt: " + x.q); q.add(k);
    assert.ok(!id.has(x.id), "doppelte ID: " + x.id); id.add(x.id);
  }
});
test("Handgeschrieben: je Fach ≥ 60, Allgemeinwissen ≥ 300", () => {
  const n = {};
  QUESTIONS.forEach(x => n[x.f] = (n[x.f] || 0) + 1);
  for (const f of FAECHER) assert.ok((n[f] || 0) >= (f === "Allgemeinwissen" ? 300 : 60), f + ": nur " + (n[f] || 0));
});
test("Handgeschrieben: alle Schwierigkeitsstufen in jedem Technikfach", () => {
  for (const f of FAECHER.filter(f => f !== "Allgemeinwissen"))
    for (const d of [1, 2, 3]) assert.ok(QUESTIONS.some(x => x.f === f && x.d === d), f + " ohne d=" + d);
});
test("Handgeschrieben: Antwortposition gemischt (jede Position ≥ 15 %)", () => {
  const pos = [0, 0, 0, 0];
  QUESTIONS.forEach(x => pos[x.c]++);
  pos.forEach(p => assert.ok(p / QUESTIONS.length > 0.15, JSON.stringify(pos)));
});

// ---------- Generatoren ----------
for (const g of GEN.GENERATORS) {
  test("Generator " + g.id + " (" + g.n + " Varianten)", () => {
    assert.ok(FAECHER.includes(g.f), "Fach " + g.f);
    assert.ok(g.n >= 20, "zu wenige Varianten");
    const texts = new Set();
    // alle Varianten prüfen (höchstens 2000 pro Generator, gleichmäßig verteilt)
    const step = Math.max(1, Math.floor(g.n / 2000));
    for (let i = 0; i < g.n; i += step) {
      const x = GEN.makeQuestion(g.id, i);
      checkQuestion(x, g.id + ":" + i + " " + (x && x.q));
      assert.ok(!texts.has(x.q), g.id + ":" + i + " Frage doppelt: " + x.q);
      texts.add(x.q);
      const again = GEN.makeQuestion(g.id, i);
      assert.deepStrictEqual(again, x, g.id + ":" + i + " nicht reproduzierbar");
      assert.strictEqual(GEN.fromId(x.id).q, x.q);
    }
  });
}
test("Generatoren: ≥ 500 Seeds pro Generator ohne Fehler (sofern so viele Varianten)", () => {
  for (const g of GEN.GENERATORS) for (let i = 0; i < Math.min(500, g.n); i++) checkQuestion(GEN.makeQuestion(g.id, i), g.id + ":" + i);
});
// Rechenwege und Antworten ohne rohe Vorzeichen: kein „+ -x“, „− (-x)“, „--“, „(-3“, kein ASCII-Minus vor Zahlen,
// kein „+ −x“, „− −x“, „− (−x)“ und keine Klammer um eine positive Zahl nach Minus („− (16)“)
const UGLY = [/\+ ?-/, /− ?\(-/, /--/, /\(-\d/, /(^|[\s(=\/·,:])-\d/, /\+ ?−/, /[-−] ?−\d/, /− ?\(−/, /− \(\d+\)/];
test("Generatoren: saubere Vorzeichen in Frage, Antworten und Erklärung (je 500 Varianten)", () => {
  for (const g of GEN.GENERATORS) for (let i = 0; i < Math.min(500, g.n); i++) {
    const x = GEN.makeQuestion(g.id, i);
    for (const t of [x.q, x.e].concat(x.a)) for (const p of UGLY) assert.ok(!p.test(t), g.id + ":" + i + " Muster " + p + " in „" + t + "“");
  }
});
test("Generatoren: ungültige IDs liefern null", () => {
  assert.strictEqual(GEN.fromId("g:gibtsnicht:1"), null);
  assert.strictEqual(GEN.fromId("g:m-det2:999999"), null);
  assert.strictEqual(GEN.fromId("h123"), null);
});
test("Insgesamt ≥ 3000 verschiedene Fragen", () => {
  const total = QUESTIONS.length + GEN.total();
  console.log("     handgeschrieben " + QUESTIONS.length + ", generiert " + GEN.total() + ", gesamt " + total);
  assert.ok(total >= 3000);
});

// ---------- Stichproben der berechneten Werte ----------
const find = (id, pred) => { const g = GEN.GENERATORS.find(x => x.id === id); for (let i = 0; i < g.n; i++) { const q = GEN.makeQuestion(id, i); if (pred(q.q)) return q; } throw new Error("nicht gefunden: " + id); };
const right = q => q.a[q.c];
test("Stichprobe: Ableitung 3x⁴ + 5x", () => assert.strictEqual(right(find("m-abl-poly", s => s.includes("= 3x⁴ + 5x?"))), "12x³ + 5"));
test("Stichprobe: |3 + 4i| = 5", () => assert.strictEqual(right(find("m-betrag", s => s.includes("|3 + 4i|"))), "5"));
test("Stichprobe: |1 + i| = √2", () => assert.strictEqual(right(find("m-betrag", s => s.includes("|1 + i|"))), "√2"));
test("Stichprobe: (2 + 3i)·(1 − i) = 5 + i", () => assert.strictEqual(right(find("m-kmul", s => s.includes("(2 + 3i)·(1 − i)"))), "5 + i"));
test("Stichprobe: det [[2, 1], [3, 4]] = 5", () => assert.strictEqual(right(find("m-det2", s => s.includes("[[2, 1], [3, 4]]"))), "5"));
test("Stichprobe: x² − 5x + 6 = 0", () => assert.strictEqual(right(find("m-quadr", s => s.includes(" x² − 5x + 6 = 0"))), "x₁ = 2, x₂ = 3"));
test("Stichprobe: log₂(8 · 32) = 8", () => assert.strictEqual(right(find("m-log", s => s.includes("log₂(8 · 32)"))), "8"));
test("Stichprobe: Grenzwert gleiche Potenz 6/4 = 3/2", () => assert.strictEqual(right(find("m-grenz", s => s.includes("(6x² + 3)/(4x² − 2)"))), "3/2"));
test("Stichprobe: Weg bei 2 m/s² und 5 s = 25 m", () => assert.strictEqual(right(find("p-weg", s => s.includes("Stand 5 s lang mit 2 m/s²"))), "25 m"));
test("Stichprobe: Ekin 2 kg, 3 m/s = 9 J", () => assert.strictEqual(right(find("p-ekin", s => s.includes("mit 2 kg bei 3 m/s"))), "9 J"));
test("Stichprobe: Spannungsteiler 12 V, 2,2 kΩ/1 kΩ", () => assert.strictEqual(right(find("e-teiler", s => s.includes("R₁ = 2,2 kΩ, R₂ = 1 kΩ) liegt an 12 V"))), "3,75 V"));
test("Stichprobe: 100 Ω ∥ 100 Ω = 50 Ω", () => assert.strictEqual(right(find("e-rges", s => s.includes("von 100 Ω und 100 Ω parallel"))), "50 Ω"));
test("Stichprobe: Wasser 2 kg um 10 K = 83,8 kJ", () => assert.strictEqual(right(find("t-waerme", s => s.includes("2 kg Wasser") && s.includes("um 10 K"))), "83,8 kJ"));
test("Stichprobe: Carnot 600 °C / 0 °C", () => assert.strictEqual(right(find("t-carnot", s => s.includes("zwischen 600 °C und 0 °C"))), "68,7 %"));
test("Stichprobe: 25 °C = 298,15 K", () => assert.strictEqual(right(find("t-kelvin", s => s.includes("sind 25 °C"))), "298,15 K"));
test("Stichprobe: 200 dezimal = C8", () => assert.strictEqual(right(find("i-zahl", s => s.includes("Dezimalzahl 200 im Hexa"))), "C8"));
test("Stichprobe: 1100 XOR 1010 = 0110", () => assert.strictEqual(right(find("i-bitop", s => s.includes("1100 XOR 1010"))), "0110"));
test("Stichprobe: −1 im Zweierkomplement", () => assert.strictEqual(right(find("i-zweier", s => s.includes("Wie wird −1 als"))), "11111111"));
test("Stichprobe: Hauptstadt der Schweiz", () => assert.strictEqual(right(find("aw-hauptstadt", s => s.includes("Hauptstadt der Schweiz"))), "Bern"));
test("Stichprobe: Hauptstadt des Irak", () => assert.strictEqual(right(find("aw-hauptstadt", s => s.includes("Hauptstadt des Irak"))), "Bagdad"));
test("Stichprobe: Hauptstadt von Australien", () => assert.strictEqual(right(find("aw-hauptstadt", s => s.includes("Hauptstadt von Australien"))), "Canberra"));
test("Stichprobe: Ordnungszahl Eisen = 26", () => assert.strictEqual(right(find("aw-element", s => s.includes("Ordnungszahl hat Eisen"))), "26"));
test("Stichprobe: Symbol W = Wolfram", () => assert.strictEqual(right(find("aw-element", s => s.includes("das Symbol W?"))), "Wolfram"));
test("Stichprobe: 72 km/h = 20 m/s", () => assert.strictEqual(right(find("p-umrechnung", s => s.includes("m/s sind 72 km/h"))), "20 m/s"));
test("Stichprobe: Periodensystem vollständig (118, Og)", () => assert.strictEqual(right(find("aw-element", s => s.includes("Ordnungszahl 118?"))), "Oganesson"));
test("Zahlformat deutsch", () => {
  const f = GEN._fmt;
  assert.strictEqual(f(3.75), "3,75");
  assert.strictEqual(f(1234.5, 4), "1235");
  assert.strictEqual(f(12345, 5), "12 345");
  assert.strictEqual(f(-0.5), "−0,5");
  assert.strictEqual(f(0.0001234), "1,23·10⁻⁴");
});

console.log("\n" + passed + " bestanden, " + failed + " fehlgeschlagen");
process.exit(failed ? 1 : 0);
