// Fragen-Generatoren: Jeder Generator liefert n verschiedene Varianten (Index 0 … n−1).
// Die richtige Antwort wird berechnet bzw. aus geprüften Tabellen gelesen. Ablenker sind typische Fehler.
// Eine Variante ist über "g:<id>:<index>" eindeutig adressierbar (für Statistik und Fehler-Training).
(function (root) {
"use strict";

// ---------- Hilfsfunktionen ----------
function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
function rngFor(seed) {
  let a = hash(String(seed)) || 1;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ri = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
function shuffle(rng, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Index in gemischte Basis zerlegen (jede Kombination genau einmal)
function decode(i, sizes) {
  const out = [];
  for (const s of sizes) { out.push(i % s); i = Math.floor(i / s); }
  return out;
}
// Index streuen, damit aufeinanderfolgende Varianten verschieden aussehen (bijektiv, wenn ggT(P, N) = 1)
function spread(i, N) {
  const P = 7919;
  return N % P === 0 ? i : (i * P) % N;
}
const prod = arr => arr.reduce((a, b) => a * b, 1);
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };

const SUP = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
const sup = n => String(n).split("").map(ch => SUP[ch]).join("");
const SUB = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉" };
const sub = n => String(n).split("").map(ch => SUB[ch]).join("");
const minus = s => s.replace(/-/g, "−");

function group(intStr) {
  return intStr.length > 4 ? intStr.replace(/\B(?=(\d{3})+(?!\d))/g, " ") : intStr;
}
// Zahl deutsch formatieren, gerundet auf sig signifikante Stellen
function fmt(x, sig) {
  if (typeof x !== "number" || !isFinite(x)) throw new Error("Ungültige Zahl: " + x);
  sig = sig || 3;
  if (Math.abs(x) < 1e-12) return "0";
  const neg = x < 0, ax = Math.abs(x);
  const e = Math.floor(Math.log10(ax));
  let s;
  if (ax >= 1e7 || ax < 1e-3) {
    let m = ax / Math.pow(10, e), ee = e;
    m = Number(m.toFixed(sig - 1));
    if (m >= 10) { m /= 10; ee++; }
    s = String(m).replace(".", ",") + "·10" + sup(ee);
  } else {
    const d = Math.max(0, sig - 1 - e);
    const r = Number(ax.toFixed(d));
    const parts = String(r).split(".");
    if (parts[0].length > 7) return fmt(neg ? -r : r, sig);
    s = group(parts[0]) + (parts[1] ? "," + parts[1] : "");
  }
  return (neg ? "−" : "") + s;
}
const int = n => (n < 0 ? "−" : "") + group(String(Math.abs(n)));
// Summe vorzeichenrichtig ausschreiben: [12, -4, 6] → "12 − 4 + 6"
const sum = terms => terms.map((t, k) => k === 0 ? int(t) : (t < 0 ? " − " : " + ") + int(Math.abs(t))).join("");
// Faktor im Produkt: negative Zahlen in Klammern
const fac = n => n < 0 ? "(" + int(n) + ")" : int(n);
function frac(p, q) {
  if (q < 0) { p = -p; q = -q; }
  const g = gcd(p, q) || 1;
  p /= g; q /= g;
  return q === 1 ? int(p) : int(p) + "/" + q;
}
function cplx(re, im) {
  if (im === 0) return int(re);
  const imAbs = Math.abs(im) === 1 ? "i" : Math.abs(im) + "i";
  if (re === 0) return (im < 0 ? "−" : "") + imAbs;
  return int(re) + (im < 0 ? " − " : " + ") + imAbs;
}
function sqrtStr(n) {
  const r = Math.round(Math.sqrt(n));
  return r * r === n ? int(r) : "√" + n;
}
// Polynom aus [Koeffizient, Exponent]-Paaren (absteigend)
function poly(terms, v) {
  v = v || "x";
  let s = "";
  for (const [c, p] of terms) {
    if (c === 0) continue;
    const ac = Math.abs(c);
    let t = p === 0 ? String(ac) : (ac === 1 ? "" : String(ac)) + v + (p === 1 ? "" : sup(p));
    if (!s) s = (c < 0 ? "−" : "") + t;
    else s += (c < 0 ? " − " : " + ") + t;
  }
  return s || "0";
}

// Antwortliste zusammenstellen: richtige Antwort + 3 verschiedene Ablenker
function build(id, i, q, right, wrongs, e, fallback) {
  const seen = new Set([right]);
  const w = [];
  for (const x of wrongs.concat(fallback || [])) {
    if (w.length === 3) break;
    if (x == null || typeof x !== "string" || !x.trim() || seen.has(x) || /NaN|undefined|Infinity/.test(x)) continue;
    seen.add(x); w.push(x);
  }
  if (w.length < 3) throw new Error("Zu wenige Ablenker in " + id + ":" + i + " (" + q + ")");
  const c = hash(id + ":" + i + ":pos") % 4;
  const a = w.slice();
  a.splice(c, 0, right);
  return { q, a, c, e };
}
// Zahlenantworten: Werte formatieren, Ablenker aus typischen Fehlern, Ersatzwerte als Faktoren
function num(id, i, q, value, wrongVals, unit, e, opt) {
  opt = opt || {};
  const f = opt.fmt || (x => fmt(x, opt.sig || 3));
  const u = unit ? " " + unit : "";
  const right = f(value) + u;
  const wrongs = wrongVals.filter(x => typeof x === "number" && isFinite(x)).map(x => f(x) + u);
  const fb = [2, 0.5, 10, 0.1, 1.5, 3, 0.25, 4, 1.2, 0.8].map(k => f(value * k) + u)
    .concat([1, -1, 2, -2, 5].map(k => f(value + k) + u));
  return build(id, i, q, right, wrongs, e, fb);
}

// ---------- Generatoren ----------
const G = [];
function gen(def) { G.push(def); }

// ===== Mathe =====
gen({ id: "m-abl-poly", f: "Mathe", d: 1, sizes: [8, 6, 9], make(i) {
  const [ia, in_, ib] = decode(spread(i, 432), this.sizes);
  const a = ia + 2, n = in_ + 2, b = ib + 1;
  const q = "Was ist die Ableitung von f(x) = " + poly([[a, n], [b, 1]]) + "?";
  const right = poly([[a * n, n - 1], [b, 0]]);
  return build(this.id, i, q, right, [
    poly([[a * n, n], [b, 0]]), poly([[a, n - 1], [b, 0]]), poly([[a * n, n - 1]]), poly([[a * n, n - 1], [b, 1]]),
  ], "Potenzregel (xⁿ)' = n·xⁿ⁻¹: (" + poly([[a, n]]) + ")' = " + poly([[a * n, n - 1]]) + " und (" + poly([[b, 1]]) + ")' = " + b + ", also f'(x) = " + right + ".", [poly([[a * n, n - 1], [-b, 0]])]);
} });

gen({ id: "m-abl-wert", f: "Mathe", d: 2, sizes: [9, 11, 5], make(i) {
  const [ia, ib, ix] = decode(spread(i, 495), this.sizes);
  const a = ia + 1, b = ib - 5, x0 = ix + 1, c = (i % 7) + 1;
  const q = "f(x) = " + poly([[a, 2], [b, 1], [c, 0]]) + ". Welchen Wert hat f'(" + x0 + ")?";
  const v = 2 * a * x0 + b;
  return build(this.id, i, q, int(v), [int(a * x0 * x0 + b * x0 + c), int(a * x0 + b), int(2 * a * x0), int(2 * a * x0 + b * x0)],
    "f'(x) = " + poly([[2 * a, 1], [b, 0]]) + ", also f'(" + x0 + ") = " + int(v) + ".", [int(v + 1), int(v - 1), int(-v)]);
} });

gen({ id: "m-integral", f: "Mathe", d: 2, sizes: [9, 9, 6], make(i) {
  const [ia, ib, iu] = decode(spread(i, 486), this.sizes);
  const a = ia + 1, b = ib + 1, u = iu + 1;
  const q = "Was ergibt ∫₀" + (u === 1 ? "¹" : sup(u)) + " (" + poly([[a, 1], [b, 0]]) + ") dx?";
  const v = a * u * u / 2 + b * u;
  const f = x => fmt(x, 4);
  return build(this.id, i, q, f(v), [f(a * u * u + b * u), f(a * u + b), f(a * u * u / 2), f(a * u * u / 2 + b)],
    "Stammfunktion F(x) = " + (a === 2 ? "" : fmt(a / 2, 4)) + "x² + " + poly([[b, 1]]) + ", also F(" + u + ") − F(0) = " + (a === 2 ? "" : fmt(a / 2, 4) + "·") + u * u + " + " + b + "·" + u + " = " + f(v) + ".", [f(v + 1), f(v * 2)]);
} });

const NZ9 = [-9, -8, -7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8, 9];
gen({ id: "m-betrag", f: "Mathe", d: 2, sizes: [18, 18], make(i) {
  const [ia, ib] = decode(spread(i, 324), this.sizes);
  const a = NZ9[ia], b = NZ9[ib], n = a * a + b * b;
  const q = "Wie groß ist der Betrag |" + cplx(a, b) + "|?";
  return build(this.id, i, q, sqrtStr(n), [int(Math.abs(a) + Math.abs(b)), int(n), sqrtStr(Math.abs(a * a - b * b) || 1), sqrtStr(Math.abs(a) + Math.abs(b))],
    "|a + bi| = √(a² + b²) = √(" + a * a + " + " + b * b + ") = " + sqrtStr(n) + ".", [sqrtStr(n + 1), sqrtStr(2 * n)]);
} });

const NZ4 = [-4, -3, -2, -1, 1, 2, 3, 4];
gen({ id: "m-kmul", f: "Mathe", d: 2, sizes: [5, 8, 5, 8], make(i) {
  const [ia, ib, ic, id] = decode(spread(i, 1600), this.sizes);
  const a = ia + 1, b = NZ4[ib], c = ic + 1, d = NZ4[id];
  const q = "Was ergibt (" + cplx(a, b) + ")·(" + cplx(c, d) + ")?";
  const re = a * c - b * d, im = a * d + b * c;
  return build(this.id, i, q, cplx(re, im), [cplx(a * c + b * d, im), cplx(a * c, b * d), cplx(re, a * d - b * c), cplx(a * c - b * d, -im)],
    "Mit i² = −1: Realteil a·c − b·d = " + sum([a * c, -b * d]) + " = " + int(re) + ", Imaginärteil a·d + b·c = " + sum([a * d, b * c]) + " = " + int(im) + ".", [cplx(re + 1, im), cplx(re, im + 1)]);
} });

gen({ id: "m-det2", f: "Mathe", d: 1, sizes: [9, 11, 11, 9], make(i) {
  const [ia, ib, ic, id] = decode(spread(i, 9801), this.sizes);
  const a = ia + 1, b = ib - 5, c = ic - 5, d = id + 1;
  const q = "Welche Determinante hat die Matrix [[" + int(a) + ", " + int(b) + "], [" + int(c) + ", " + int(d) + "]]?";
  const v = a * d - b * c;
  return build(this.id, i, q, int(v), [int(a * d + b * c), int(b * c - a * d), int(a * b - c * d), int(a * c - b * d)],
    "a·d = " + int(a * d) + ", b·c = " + int(b * c) + ", also det = a·d − b·c = " + sum([a * d, -b * c]) + " = " + int(v) + ".", [int(v + 1), int(v - 1), int(v + 2)]);
} });

gen({ id: "m-det3", f: "Mathe", d: 3, n: 300, make(i) {
  const r = rngFor("det3:" + i);
  const m = Array.from({ length: 9 }, () => ri(r, -3, 5));
  const [a, b, c, d, e, f, g, h, k] = m;
  const pos = a * e * k + b * f * g + c * d * h, neg = c * e * g + a * f * h + b * d * k;
  const v = pos - neg;
  const q = "Welche Determinante hat [[" + [a, b, c].map(int).join(", ") + "], [" + [d, e, f].map(int).join(", ") + "], [" + [g, h, k].map(int).join(", ") + "]]?";
  return build(this.id, i, q, int(v), [int(pos + neg), int(-v), int(pos), int(v + 2 * a * f * h)],
    "Sarrus: Hauptdiagonalen ergeben " + int(pos) + ", Nebendiagonalen " + int(neg) + ". det = " + sum([pos, -neg]) + " = " + int(v) + ".", [int(v + 1), int(v - 1), int(v + 2)]);
} });

gen({ id: "m-skalar", f: "Mathe", d: 1, n: 400, make(i) {
  const r = rngFor("dot:" + i);
  const u = [ri(r, -5, 6), ri(r, -5, 6), ri(r, -5, 6)], w = [ri(r, -5, 6), ri(r, -5, 6), ri(r, -5, 6)];
  const v = u[0] * w[0] + u[1] * w[1] + u[2] * w[2];
  const vec = x => "(" + x.map(int).join(", ") + ")";
  const q = "Was ergibt das Skalarprodukt " + vec(u) + " · " + vec(w) + "?";
  return build(this.id, i, q, int(v), [int(u[0] * w[0] + u[1] * w[1]), int(Math.abs(u[0] * w[0]) + Math.abs(u[1] * w[1]) + Math.abs(u[2] * w[2])),
    int(u[0] + w[0] + u[1] + w[1] + u[2] + w[2]), int(v - 2 * u[2] * w[2])],
    "Komponentenweise multiplizieren und addieren: " + u.map((x, j) => fac(x) + "·" + fac(w[j])).join(" + ") + " = " + sum(u.map((x, j) => x * w[j])) + " = " + int(v) + ".", [int(v + 1), int(v - 1), int(-v)]);
} });

const PAIRS = [];
for (let r1 = -9; r1 <= 9; r1++) for (let r2 = r1 + 1; r2 <= 9; r2++) PAIRS.push([r1, r2]);
gen({ id: "m-quadr", f: "Mathe", d: 2, sizes: [PAIRS.length, 3], make(i) {
  const [ip, ik] = decode(spread(i, PAIRS.length * 3), this.sizes);
  const [r1, r2] = PAIRS[ip], k = ik + 1;
  const q = "Welche Lösungen hat " + poly([[k, 2], [-k * (r1 + r2), 1], [k * r1 * r2, 0]]) + " = 0?";
  const L = (x, y) => { const s = [x, y].sort((m, n) => m - n); return "x₁ = " + int(s[0]) + ", x₂ = " + int(s[1]); };
  return build(this.id, i, q, L(r1, r2), [L(-r1, -r2), L(r1, -r2), L(-r1, r2), L(r1 - 1, r2 + 1)],
    "Faktorisiert: " + (k > 1 ? k + "·" : "") + "(" + poly([[1, 1], [-r1, 0]]) + ")(" + poly([[1, 1], [-r2, 0]]) + ") = 0, also " + L(r1, r2) + ". Probe mit Vieta: x₁ + x₂ = " + int(r1 + r2) + ", x₁·x₂ = " + int(r1 * r2) + ".",
    [L(r1 + 1, r2 + 1), L(r1 - 1, r2 - 1), L(r1 + 2, r2)]);
} });

const LOGB = [];
[[2, 10], [3, 6], [5, 4], [10, 5]].forEach(([b, m]) => { for (let p = 1; p <= m; p++) for (let q = 1; q <= m; q++) LOGB.push([b, p, q]); });
gen({ id: "m-log", f: "Mathe", d: 2, sizes: [LOGB.length, 2], make(i) {
  const [il, op] = decode(spread(i, LOGB.length * 2), this.sizes);
  const [b, p, q2] = LOGB[il];
  const lg = b === 10 ? "lg" : "log" + sub(b);
  const A = int(Math.pow(b, p)), B = int(Math.pow(b, q2));
  const q = "Was ergibt " + lg + "(" + A + (op ? " / " : " · ") + B + ")?";
  const v = op ? p - q2 : p + q2;
  return build(this.id, i, q, int(v), [int(op ? p + q2 : p - q2), int(p * q2), int(v + 1), op ? frac(p, q2) : int(v - 1)],
    A + " = " + b + sup(p) + ", " + B + " = " + b + sup(q2) + ". " + (op ? "log(a/b) = log a − log b" : "log(a·b) = log a + log b") + " ergibt " + int(v) + ".",
    [int(v - 1), int(v + 2), int(-v)]);
} });

gen({ id: "m-grenz", f: "Mathe", d: 2, sizes: [9, 9, 3, 3], make(i) {
  const [ia, ib, in_, im] = decode(spread(i, 729), this.sizes);
  const a = ia + 1, b = ib + 1, n = in_ + 1, m = im + 1;
  const q = "Welchen Wert hat lim(x→∞) (" + poly([[a, n], [3, 0]]) + ")/(" + poly([[b, m], [-2, 0]]) + ")?";
  const right = n < m ? "0" : n > m ? "∞" : frac(a, b);
  const e = n < m ? "Der Nenner wächst schneller (höhere Potenz), der Bruch geht gegen 0."
    : n > m ? "Der Zähler hat die höhere Potenz, der Bruch wächst über alle Grenzen."
    : "Gleiche höchste Potenz: Grenzwert = Quotient der Leitkoeffizienten " + a + "/" + b + (frac(a, b) === a + "/" + b ? "" : " = " + frac(a, b)) + ".";
  return build(this.id, i, q, right, [frac(a, b), "0", "∞", frac(b, a), "1", "−∞", frac(3, 2)].filter(x => x !== right), e);
} });

gen({ id: "m-grenz-sin", f: "Mathe", d: 2, sizes: [12, 12], make(i) {
  const [ia, ib] = decode(spread(i, 144), this.sizes);
  const a = ia + 1, b = ib + 1;
  const q = "Welchen Wert hat lim(x→0) sin(" + (a === 1 ? "" : a) + "x)/(" + (b === 1 ? "" : b) + "x)?";
  const right = frac(a, b);
  return build(this.id, i, q, right, [frac(b, a), "1", "0", "∞", int(a * b), frac(a + 1, b)].filter(x => x !== right),
    "Für kleine x gilt sin(ax) ≈ ax, also (" + poly([[a, 1]]) + ")/(" + poly([[b, 1]]) + ") = " + right + ".");
} });

// ===== Physik =====
const ACC = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6];
gen({ id: "p-geschw", f: "Physik", d: 1, sizes: [12, 20], make(i) {
  const [ia, it] = decode(spread(i, 240), this.sizes);
  const a = ACC[ia], t = it + 1;
  const q = "Ein Fahrzeug beschleunigt aus dem Stand gleichmäßig mit " + fmt(a) + " m/s². Welche Geschwindigkeit hat es nach " + t + " s?";
  return num(this.id, i, q, a * t, [a * t / 2, a * t * t, a / t, a + t], "m/s", "v = a·t = " + fmt(a) + " m/s² · " + t + " s = " + fmt(a * t) + " m/s.");
} });

gen({ id: "p-weg", f: "Physik", d: 1, sizes: [12, 20], make(i) {
  const [ia, it] = decode(spread(i, 240), this.sizes);
  const a = ACC[ia], t = it + 1;
  const q = "Ein Fahrzeug beschleunigt aus dem Stand " + t + " s lang mit " + fmt(a) + " m/s². Welchen Weg legt es zurück?";
  const v = a * t * t / 2;
  return num(this.id, i, q, v, [a * t * t, a * t / 2, a * t], "m", "s = ½·a·t² = ½ · " + fmt(a) + " m/s² · (" + t + " s)² = " + fmt(v, 4) + " m.", { sig: 4 });
} });

gen({ id: "p-kraft", f: "Physik", d: 1, sizes: [30, 10, 2], make(i) {
  const [im, ia, mode] = decode(spread(i, 600), this.sizes);
  const m = (im + 1) * 5, a = ia + 1, F = m * a;
  if (mode === 0) {
    const q = "Welche Kraft ist nötig, um " + m + " kg mit " + a + " m/s² zu beschleunigen?";
    return num(this.id, i, q, F, [m / a, m * 9.81, F / 2], "N", "F = m·a = " + m + " kg · " + a + " m/s² = " + int(F) + " N.", { sig: 4 });
  }
  const q = "Eine Kraft von " + int(F) + " N wirkt auf " + m + " kg. Welche Beschleunigung entsteht (ohne Reibung)?";
  return num(this.id, i, q, a, [F * m, m / F, F / 9.81], "m/s²", "a = F/m = " + int(F) + " N / " + m + " kg = " + a + " m/s².");
} });

gen({ id: "p-ekin", f: "Physik", d: 1, sizes: [20, 25], make(i) {
  const [im, iv] = decode(spread(i, 500), this.sizes);
  const m = im + 1, v = iv + 1, E = m * v * v / 2;
  const q = "Welche kinetische Energie hat ein Körper mit " + m + " kg bei " + v + " m/s?";
  return num(this.id, i, q, E, [m * v * v, m * v / 2, m * v], "J", "E = ½·m·v² = ½ · " + m + " kg · (" + v + " m/s)² = " + fmt(E, 4) + " J.", { sig: 4 });
} });

gen({ id: "p-epot", f: "Physik", d: 1, sizes: [20, 25], make(i) {
  const [im, ih] = decode(spread(i, 500), this.sizes);
  const m = im + 1, h = ih + 1, E = m * 9.81 * h;
  const q = "Welche potentielle Energie gewinnt eine Masse von " + m + " kg, die um " + h + " m angehoben wird (g = 9,81 m/s²)?";
  return num(this.id, i, q, E, [m * h, E / 2, m * 9.81, m * 9.81 * h * h], "J", "E = m·g·h = " + m + " kg · 9,81 m/s² · " + h + " m ≈ " + fmt(E, 4) + " J.", { sig: 4 });
} });

gen({ id: "p-impuls", f: "Physik", d: 1, sizes: [30, 20], make(i) {
  const [im, iv] = decode(spread(i, 600), this.sizes);
  const m = im + 1, v = iv + 1;
  const q = "Welchen Impuls hat ein Körper mit " + m + " kg und " + v + " m/s?";
  return num(this.id, i, q, m * v, [m * v * v / 2, m * v * v, m / v], "kg·m/s", "p = m·v = " + m + " kg · " + v + " m/s = " + m * v + " kg·m/s.", { sig: 4 });
} });

gen({ id: "p-leistung", f: "Physik", d: 1, sizes: [50, 20], make(i) {
  const [iw, it] = decode(spread(i, 1000), this.sizes);
  const W = (iw + 1) * 120, t = it + 1, P = W / t;
  const q = "Eine Arbeit von " + int(W) + " J wird in " + t + " s verrichtet. Wie groß ist die mittlere Leistung?";
  return num(this.id, i, q, P, [W * t, t / W * 1000, W / 60], "W", "P = W/t = " + int(W) + " J / " + t + " s " + (Number.isInteger(P) ? "=" : "≈") + " " + fmt(P) + " W.");
} });

// ===== Technische Mechanik =====
const A2 = [0.2, 0.25, 0.4, 0.5, 0.6, 0.75, 0.8, 1, 1.2, 1.5, 2, 2.5, 3];
gen({ id: "tm-hebel", f: "Technische Mechanik", d: 1, sizes: [30, 20, 13], make(i) {
  const [iF, ia, ib] = decode(spread(i, 7800), this.sizes);
  const F1 = (iF + 1) * 10, a1 = (ia + 1) / 10, a2 = A2[ib];
  if (Math.abs(a1 - a2) < 1e-9) return this.make2(i, F1, a1);
  const q = "Am Hebel wirkt " + F1 + " N im Abstand " + fmt(a1) + " m vom Drehpunkt. Welche Gegenkraft im Abstand " + fmt(a2) + " m hält das Gleichgewicht?";
  const v = F1 * a1 / a2;
  return num(this.id, i, q, v, [F1 * a2 / a1, F1 * a1 * a2, F1 * a1], "N", "Momentengleichgewicht F₁·a₁ = F₂·a₂ ⇒ F₂ = " + F1 + " N · " + fmt(a1) + " m / " + fmt(a2) + " m ≈ " + fmt(v) + " N.");
}, make2(i, F1, a1) {
  const q = "Am Hebel wirkt " + F1 + " N im Abstand " + fmt(a1) + " m vom Drehpunkt. Wie groß ist das Moment um den Drehpunkt?";
  return num(this.id, i, q, F1 * a1, [F1 / a1, F1 * a1 * a1, F1 + a1], "N·m", "M = F·a = " + F1 + " N · " + fmt(a1) + " m = " + fmt(F1 * a1) + " N·m.");
} });

const FKN = [1, 2, 5, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 75, 80, 100];
const AMM = [10, 12, 20, 25, 40, 50, 64, 80, 100, 120, 150, 200, 250, 300, 400, 500];
const DMM = [6, 8, 10, 12, 16, 20, 24, 30];
gen({ id: "tm-spannung", f: "Technische Mechanik", d: 2, n: 384, make(i) {
  if (i < 256) {
    const [iF, iA] = decode(spread(i, 256), [16, 16]);
    const F = FKN[iF], A = AMM[iA], v = F * 1000 / A;
    const q = "Ein Zugstab mit " + A + " mm² Querschnitt wird mit " + F + " kN belastet. Wie groß ist die Normalspannung?";
    return num(this.id, i, q, v, [F / A, A / F, F * A], "N/mm²", "σ = F/A = " + int(F * 1000) + " N / " + A + " mm² ≈ " + fmt(v) + " N/mm².");
  }
  const [iF, iD] = decode(i - 256, [16, 8]);
  const F = FKN[iF], d = DMM[iD], A = Math.PI * d * d / 4, v = F * 1000 / A;
  const q = "Ein Rundstab mit d = " + d + " mm wird mit " + F + " kN auf Zug belastet. Wie groß ist die Normalspannung?";
  return num(this.id, i, q, v, [F * 1000 / (Math.PI * d * d), F * 1000 / (Math.PI * d), F / A], "N/mm²",
    "A = π·d²/4 ≈ " + fmt(A) + " mm², σ = F/A ≈ " + fmt(v) + " N/mm².");
} });

gen({ id: "tm-hooke", f: "Technische Mechanik", d: 2, sizes: [26, 8, 2], make(i) {
  const [is, il, im] = decode(spread(i, 416), this.sizes);
  const s = 50 + is * 10, L = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5][il];
  const E = im ? 70000 : 210000, E2 = im ? 210000 : 70000, mat = im ? "Aluminiumstab (E = 70 000 N/mm²)" : "Stahlstab (E = 210 000 N/mm²)";
  const v = s / E * L * 1000;
  const q = "Ein " + mat + " der Länge " + fmt(L) + " m wird mit σ = " + s + " N/mm² auf Zug belastet. Um wie viel wird er länger?";
  return num(this.id, i, q, v, [v * 10, v / 10, s / E2 * L * 1000, s / E * L], "mm", "ε = σ/E = " + s + "/" + int(E) + " = " + fmt(s / E) + ", Δl = ε·l = " + fmt(s / E) + " · " + int(L * 1000) + " mm ≈ " + fmt(v) + " mm.");
} });

// ===== Strömungsmechanik =====
const RHO = [700, 800, 900, 1000, 1030, 1260, 1600, 13600];
gen({ id: "st-hydro", f: "Strömungsmechanik", d: 1, sizes: [8, 50], make(i) {
  const [ir, ih] = decode(spread(i, 400), this.sizes);
  const rho = RHO[ir], h = ih + 1, v = rho * 9.81 * h / 1000;
  const q = "Welcher hydrostatische Überdruck herrscht in " + h + " m Tiefe einer Flüssigkeit mit ρ = " + int(rho) + " kg/m³ (g = 9,81 m/s²)?";
  return num(this.id, i, q, v, [rho * h / 1000, v * 1000, v / 100, v / 2], "kPa", "p = ρ·g·h = " + int(rho) + " kg/m³ · 9,81 m/s² · " + h + " m ≈ " + fmt(v * 1000, 4) + " Pa ≈ " + fmt(v) + " kPa.");
} });

const D1 = [20, 25, 30, 40, 50, 60, 80, 100], D2 = [12, 15, 18, 22, 35, 45, 70], V1 = [0.5, 1, 1.5, 2, 2.5, 3];
gen({ id: "st-konti", f: "Strömungsmechanik", d: 2, sizes: [8, 7, 6], make(i) {
  const [a, b, c] = decode(spread(i, 336), this.sizes);
  const d1 = D1[a], d2 = D2[b], v1 = V1[c], v2 = v1 * (d1 / d2) * (d1 / d2);
  const q = "Wasser strömt mit " + fmt(v1) + " m/s durch ein Rohr mit d = " + d1 + " mm, das auf d = " + d2 + " mm übergeht. Wie schnell strömt es dort?";
  return num(this.id, i, q, v2, [v1 * d1 / d2, v1 * (d2 / d1) * (d2 / d1), v1 * d2 / d1], "m/s", "A₁·v₁ = A₂·v₂ ⇒ v₂ = v₁·(d₁/d₂)² = " + fmt(v1) + " m/s · (" + d1 + "/" + d2 + ")² ≈ " + fmt(v2) + " m/s.");
} });

const FLU = [["Wasser", 1000], ["Meerwasser", 1025], ["Ethanol", 789], ["Glycerin", 1260], ["Öl", 900]];
gen({ id: "st-auftrieb", f: "Strömungsmechanik", d: 2, sizes: [60, 5], make(i) {
  const [iv, ifl] = decode(spread(i, 300), this.sizes);
  const V = iv + 1, [name, rho] = FLU[ifl], v = rho * 9.81 * V / 1000;
  const q = "Ein Körper mit " + V + " Liter Volumen ist ganz in " + name + " (ρ = " + int(rho) + " kg/m³) eingetaucht. Wie groß ist die Auftriebskraft (g = 9,81 m/s²)?";
  return num(this.id, i, q, v, [rho * V / 1000, v * 1000, rho * 9.81 * V], "N", "F_A = ρ·g·V = " + int(rho) + " kg/m³ · 9,81 m/s² · " + fmt(V / 1000) + " m³ ≈ " + fmt(v) + " N.");
} });

// ===== Elektrotechnik =====
const RS = [10, 15, 22, 33, 47, 56, 68, 82, 100, 120, 150, 220, 330, 470, 560, 680, 820, 1000, 2200, 4700];
const IMA = [1, 2, 5, 10, 15, 20, 25, 50, 100, 200];
const ohm = r => r >= 1000 ? fmt(r / 1000) + " kΩ" : fmt(r) + " Ω";
gen({ id: "e-ohm", f: "Elektrotechnik", d: 1, sizes: [20, 10, 3], make(i) {
  const [ir, ii, mode] = decode(spread(i, 600), this.sizes);
  const R = RS[ir], ImA = IMA[ii], I = ImA / 1000, U = R * I;
  if (mode === 0) {
    const q = "Durch einen Widerstand von " + ohm(R) + " fließen " + ImA + " mA. Welche Spannung liegt an?";
    return num(this.id, i, q, U, [R * ImA, R / I / 1e6, ImA / R], "V", "U = R·I = " + R + " Ω · " + fmt(I) + " A = " + fmt(U) + " V.");
  }
  if (mode === 1) {
    const q = "An einem Widerstand von " + ohm(R) + " liegen " + fmt(U) + " V. Welcher Strom fließt?";
    return num(this.id, i, q, ImA, [ImA * 1000, ImA / 1000, ImA * 10], "mA", "I = U/R = " + fmt(U) + " V / " + R + " Ω = " + fmt(I) + " A = " + fmt(ImA) + " mA.");
  }
  const q = "An einem Widerstand liegen " + fmt(U) + " V, es fließen " + ImA + " mA. Wie groß ist der Widerstand?";
  return build(this.id, i, q, ohm(R), [ohm(R * 1000), ohm(R * 10), fmt(U * I) + " Ω", ohm(R / 10)],
    "R = U/I = " + fmt(U) + " V / " + fmt(I) + " A = " + ohm(R) + ".", [ohm(R * 2), ohm(R / 2), ohm(R * 3)]);
} });

gen({ id: "e-rges", f: "Elektrotechnik", d: 1, sizes: [20, 20, 2], make(i) {
  const [a, b, mode] = decode(spread(i, 800), this.sizes);
  const R1 = RS[a], R2 = RS[b];
  const ser = R1 + R2, par = R1 * R2 / (R1 + R2);
  const art = mode ? "parallel" : "in Reihe";
  const q = "Wie groß ist der Gesamtwiderstand von " + ohm(R1) + " und " + ohm(R2) + " " + art + "?";
  const v = mode ? par : ser;
  return build(this.id, i, q, ohm(v), [ohm(mode ? ser : par), ohm((R1 + R2) / 2), ohm(R1 * R2 / 10)],
    mode ? "R = R₁·R₂/(R₁ + R₂) ≈ " + ohm(par) + ". Parallel ist der Gesamtwiderstand kleiner als der kleinste Einzelwiderstand." : "In Reihe addieren: " + R1 + " Ω + " + R2 + " Ω = " + ohm(ser) + ".",
    [ohm(v * 2), ohm(v / 2), ohm(v * 3)]);
} });

const UV = [5, 9, 12, 24, 48, 110, 230, 400];
const IA = [0.1, 0.2, 0.25, 0.5, 0.8, 1, 1.5, 2, 2.5, 4, 5, 10];
const RP = [2, 4, 5, 8, 10, 15, 20, 25, 50, 100, 200, 470];
gen({ id: "e-leistung", f: "Elektrotechnik", d: 2, n: 312, make(i) {
  if (i < 96) {
    const [iu, ii] = decode(spread(i, 96), [8, 12]);
    const U = UV[iu], I = IA[ii];
    const q = "Ein Verbraucher nimmt an " + U + " V einen Strom von " + fmt(I) + " A auf. Welche Leistung hat er?";
    return num(this.id, i, q, U * I, [U / I, U * I * I, I / U * 1000], "W", "P = U·I = " + U + " V · " + fmt(I) + " A = " + fmt(U * I) + " W.");
  }
  if (i < 216) {
    const [ii, ir] = decode(spread(i - 96, 120), [10, 12]);
    const I = IA[ii + 2], R = RP[ir];
    const q = "Durch einen Widerstand von " + R + " Ω fließen " + fmt(I) + " A. Welche Leistung wird in Wärme umgesetzt?";
    return num(this.id, i, q, I * I * R, [I * R, I * I / R, I * R * R], "W", "P = I²·R = (" + fmt(I) + " A)² · " + R + " Ω = " + fmt(I * I * R) + " W.");
  }
  const [iu, ir] = decode(spread(i - 216, 96), [8, 12]);
  const U = UV[iu], R = RP[ir];
  const q = "An einem Widerstand von " + R + " Ω liegen " + U + " V. Welche Leistung wird umgesetzt?";
  return num(this.id, i, q, U * U / R, [U / R, U * R, U * U * R / 1000], "W", "P = U²/R = (" + U + " V)² / " + R + " Ω ≈ " + fmt(U * U / R) + " W.");
} });

const CUF = [1, 2.2, 4.7, 10, 22, 47, 100, 220, 470, 1000];
const UC = [5, 9, 12, 24, 50];
const RT = [100, 220, 470, 1000, 2200, 4700, 10000, 22000, 47000, 100000];
gen({ id: "e-kond", f: "Elektrotechnik", d: 2, n: 200, make(i) {
  if (i < 100) {
    const [ic, iu, mode] = decode(spread(i, 100), [10, 5, 2]);
    const C = CUF[ic], U = UC[iu], Cf = C * 1e-6;
    if (mode === 0) {
      const q = "Welche Ladung speichert ein Kondensator mit " + fmt(C) + " µF bei " + U + " V?";
      const v = Cf * U * 1000;
      return num(this.id, i, q, v, [v * 1000, Cf / U * 1000, v / 2], "mC", "Q = C·U = " + fmt(C) + " µF · " + U + " V = " + fmt(C * U) + " µC = " + fmt(v) + " mC.");
    }
    const v = 0.5 * Cf * U * U * 1000;
    const q = "Welche Energie speichert ein Kondensator mit " + fmt(C) + " µF bei " + U + " V?";
    return num(this.id, i, q, v, [v * 2, Cf * U * 1000 / 2, v * 1000], "mJ", "W = ½·C·U² = ½ · " + fmt(C) + " µF · (" + U + " V)² = " + fmt(v) + " mJ.");
  }
  const [ir, ic] = decode(spread(i - 100, 100), [10, 10]);
  const R = RT[ir], C = CUF[ic], tau = R * C * 1e-6 * 1000;
  const q = "Wie groß ist die Zeitkonstante eines RC-Glieds mit R = " + ohm(R) + " und C = " + fmt(C) + " µF?";
  return num(this.id, i, q, tau, [tau * 1000, tau / 1000, R / (C * 1e-6) / 1e9], "ms", "τ = R·C = " + ohm(R) + " · " + fmt(C) + " µF = " + fmt(tau) + " ms.");
} });

const UT = [5, 9, 12, 15, 24, 48];
const RD = [100, 220, 330, 470, 680, 1000, 1500, 2200, 3300, 4700];
gen({ id: "e-teiler", f: "Elektrotechnik", d: 2, sizes: [6, 10, 10], make(i) {
  const [iu, a, b] = decode(spread(i, 600), this.sizes);
  const U = UT[iu], R1 = RD[a], R2 = RD[b], v = U * R2 / (R1 + R2);
  const q = "Ein unbelasteter Spannungsteiler (R₁ = " + ohm(R1) + ", R₂ = " + ohm(R2) + ") liegt an " + U + " V. Welche Spannung fällt an R₂ ab?";
  return num(this.id, i, q, v, [U * R1 / (R1 + R2), U * R2 / R1, U / 2, U - U * R1 / R2], "V", "U₂ = U·R₂/(R₁ + R₂) = " + U + " V · " + R2 + " Ω / " + int(R1 + R2) + " Ω ≈ " + fmt(v) + " V.");
} });

// ===== Thermodynamik =====
const STOFF = [["Wasser", 4.19], ["Aluminium", 0.90], ["Kupfer", 0.385], ["Stahl", 0.46], ["Luft (c_p)", 1.005]];
const MKG = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 8, 10];
const DT = [5, 10, 15, 20, 25, 30, 40, 50, 60, 80];
gen({ id: "t-waerme", f: "Thermodynamik", d: 1, sizes: [5, 10, 10], make(i) {
  const [is, im, it] = decode(spread(i, 500), this.sizes);
  const [name, c] = STOFF[is], m = MKG[im], dT = DT[it], v = m * c * dT;
  const q = "Wie viel Wärme braucht man, um " + fmt(m) + " kg " + name + " (c = " + fmt(c) + " kJ/(kg·K)) um " + dT + " K zu erwärmen?";
  return num(this.id, i, q, v, [m * c, m * c * (dT + 273.15), v * 1000, c * dT / m], "kJ", "Q = m·c·ΔT = " + fmt(m) + " kg · " + fmt(c) + " kJ/(kg·K) · " + dT + " K ≈ " + fmt(v) + " kJ.");
} });

gen({ id: "t-gas", f: "Thermodynamik", d: 2, n: 450, make(i) {
  const mode = i % 3, j = Math.floor(i / 3);
  if (mode === 0) {
    const [ip, a, b] = decode(spread(j, 150), [5, 6, 5]);
    const p1 = [1, 2, 3, 5, 10][ip], V1 = [2, 3, 4, 5, 6, 8][a], V2 = [0.5, 1, 1.5, 2.5, 10][b];
    const v = p1 * V1 / V2;
    const q = "Ein ideales Gas (" + p1 + " bar, " + V1 + " l) wird isotherm auf " + fmt(V2) + " l gebracht. Welcher Druck stellt sich ein?";
    return num(this.id, i, q, v, [p1 * V2 / V1, p1, p1 * V1 * V2], "bar", "Isotherm: p₁·V₁ = p₂·V₂ ⇒ p₂ = " + p1 + " bar · " + V1 + " l / " + fmt(V2) + " l ≈ " + fmt(v) + " bar.");
  }
  const [ip, a, b] = decode(spread(j, 150), [5, 5, 6]);
  const t1 = [0, 10, 20, 27, 50][a], t2 = [60, 100, 127, 150, 200, 327][b];
  const T1 = t1 + 273.15, T2 = t2 + 273.15;
  if (mode === 1) {
    const p1 = [1, 2, 3, 5, 10][ip], v = p1 * T2 / T1;
    const q = "Ein Gas in einem starren Behälter (" + p1 + " bar, " + t1 + " °C) wird auf " + t2 + " °C erwärmt. Welcher Druck stellt sich ein?";
    return num(this.id, i, q, v, [t1 ? p1 * t2 / t1 : p1 * t2 / 10, p1 * T1 / T2, p1 + (t2 - t1) / 100], "bar",
      "Isochor: p/T = konstant, T in Kelvin: p₂ = " + p1 + " bar · " + fmt(T2, 6) + " K / " + fmt(T1, 6) + " K ≈ " + fmt(v) + " bar.");
  }
  const V1 = [1, 2, 5, 10, 20][ip], v = V1 * T2 / T1;
  const q = "Ein ideales Gas (" + V1 + " l, " + t1 + " °C) wird bei konstantem Druck auf " + t2 + " °C erwärmt. Welches Volumen nimmt es ein?";
  return num(this.id, i, q, v, [t1 ? V1 * t2 / t1 : V1 * t2 / 10, V1 * T1 / T2, V1 + (t2 - t1) / 100], "l",
    "Isobar: V/T = konstant, T in Kelvin: V₂ = " + V1 + " l · " + fmt(T2, 6) + " K / " + fmt(T1, 6) + " K ≈ " + fmt(v) + " l.");
} });

gen({ id: "t-carnot", f: "Thermodynamik", d: 2, n: 168, make(i) {
  if (i < 105) {
    const [ik, iw] = decode(spread(i, 105), [7, 15]);
    const tk = ik * 10, tw = 100 + iw * 50, Tk = tk + 273.15, Tw = tw + 273.15;
    const v = (1 - Tk / Tw) * 100;
    const q = "Welchen Carnot-Wirkungsgrad hat eine Wärmekraftmaschine zwischen " + tw + " °C und " + tk + " °C?";
    const f = x => fmt(x, 3);
    return num(this.id, i, q, v, [(1 - tk / tw) * 100, Tk / Tw * 100, (Tw - Tk) / Tk * 100], "%", "η = 1 − T_k/T_w = 1 − " + fmt(Tk, 6) + " K / " + fmt(Tw, 6) + " K ≈ " + f(v) + " % (Temperaturen in Kelvin einsetzen!).");
  }
  const [ik, iw] = decode(spread(i - 105, 63), [7, 9]);
  const tk = [-15, -10, -5, 0, 5, 10, 15][ik], tw = 30 + iw * 5, Tk = tk + 273.15, Tw = tw + 273.15;
  const v = Tw / (Tw - Tk);
  const q = "Welche maximale (Carnot-)Leistungszahl hat eine Wärmepumpe, die von " + int(tk) + " °C auf " + tw + " °C pumpt?";
  return num(this.id, i, q, v, [Tk / (Tw - Tk), 1 - Tk / Tw, tw / (tw - tk)], "", "ε = T_w/(T_w − T_k) = " + fmt(Tw, 6) + " K / " + fmt(Tw - Tk) + " K ≈ " + fmt(v) + " (Temperaturen in Kelvin).");
} });

gen({ id: "t-kelvin", f: "Thermodynamik", d: 1, sizes: [71, 2], make(i) {
  const [it, mode] = decode(spread(i, 142), this.sizes);
  const t = -50 + it * 5, T = t + 273.15;
  const f = x => fmt(x, 5);
  if (mode === 0) {
    const q = "Wie viel Kelvin sind " + int(t) + " °C?";
    return num(this.id, i, q, T, [t - 273.15, t + 273, -t + 273.15, t + 237.15], "K", "T = ϑ + 273,15 = " + int(t) + " + 273,15 = " + f(T) + " K.", { fmt: f });
  }
  const q = "Wie viel Grad Celsius sind " + f(T) + " K?";
  return num(this.id, i, q, t, [T + 273.15, -t, t + 1, t - 10], "°C", "ϑ = T − 273,15 = " + int(t) + " °C.", { fmt: f });
} });

gen({ id: "t-wirkungsgrad", f: "Thermodynamik", d: 1, sizes: [12, 15], make(i) {
  const [ip, ir] = decode(spread(i, 180), this.sizes);
  const Pz = [100, 200, 250, 400, 500, 800, 1000, 1500, 2000, 2500, 4000, 5000][ip], eta = 0.25 + ir * 0.05, Pa = Pz * eta;
  const q = "Eine Maschine nimmt " + int(Pz) + " W auf und gibt " + fmt(Pa) + " W Nutzleistung ab. Wie groß ist ihr Wirkungsgrad?";
  return num(this.id, i, q, eta * 100, [Pz / Pa * 100, 100 - eta * 100, eta], "%", "η = P_ab/P_zu = " + fmt(Pa) + " W / " + int(Pz) + " W = " + fmt(eta) + " = " + fmt(eta * 100) + " %.");
} });

// ===== Informatik =====
const bin = n => n.toString(2);
const hex = n => n.toString(16).toUpperCase();
const revBits = s => s.split("").reverse().join("");
gen({ id: "i-zahl", f: "Informatik", d: 1, sizes: [255, 5], make(i) {
  const [inn, mode] = decode(spread(i, 1275), this.sizes);
  const n = inn + 1, r = rngFor("zahl:" + i);
  const flip = x => x ^ (1 << ri(r, 0, Math.max(0, bin(x).length - 1)));
  const e = n + " = " + bin(n) + "₂ = " + hex(n) + "₁₆.";
  if (mode === 0) return build(this.id, i, "Wie lautet die Dezimalzahl " + n + " im Binärsystem?", bin(n),
    [bin(flip(n)), revBits(bin(n)), bin(n + 1), bin(Math.max(1, n - 1))], e, [bin(n + 2), bin(n * 2), bin(n + 3)]);
  if (mode === 1) return build(this.id, i, "Welche Dezimalzahl entspricht der Binärzahl " + bin(n) + "?", String(n),
    [String(flip(n)), String(parseInt(revBits(bin(n)), 2)), String(n + 1), String(n - 1)], e, [String(n + 2), String(n * 2)]);
  if (mode === 2) return build(this.id, i, "Wie lautet die Dezimalzahl " + n + " im Hexadezimalsystem?", hex(n),
    [hex(n + 1), revBits(hex(n)), hex(n ^ 16), String(n), hex(Math.max(1, n - 1))], e, [hex(n + 16), hex(n + 2)]);
  if (mode === 3) return build(this.id, i, "Welche Dezimalzahl entspricht der Hexadezimalzahl " + hex(n) + "?", String(n),
    [String(parseInt(revBits(hex(n)), 16)), String(n + 1), String(n ^ 16), String(n - 1)], e, [String(n + 2), String(n + 16)]);
  return build(this.id, i, "Wie lautet die Binärzahl " + bin(n) + " in hexadezimaler Schreibweise?", hex(n),
    [revBits(hex(n)), hex(flip(n)), hex(n + 1), String(n)], e, [hex(n + 2), hex(n ^ 16), hex(n + 16)]);
} });

const b4 = n => n.toString(2).padStart(4, "0");
const OPS = [["AND", (a, b) => a & b], ["OR", (a, b) => a | b], ["XOR", (a, b) => a ^ b]];
gen({ id: "i-bitop", f: "Informatik", d: 2, sizes: [16, 16, 3], make(i) {
  const [a, b, o] = decode(spread(i, 768), this.sizes);
  const [name, fn] = OPS[o], v = fn(a, b);
  const q = "Was ergibt die bitweise Verknüpfung " + b4(a) + " " + name + " " + b4(b) + "?";
  const others = OPS.filter((_, k) => k !== o).map(([, g]) => b4(g(a, b)));
  return build(this.id, i, q, b4(v), others.concat([b4(~v & 15), b4(v ^ 1), b4(v ^ 8)]),
    b4(a) + " " + name + " " + b4(b) + " = " + b4(v) + ". " + (name === "AND" ? "AND: 1 nur, wo beide Bits 1 sind." : name === "OR" ? "OR: 1, wo mindestens ein Bit 1 ist." : "XOR: 1, wo die Bits verschieden sind."), [b4(v ^ 2), b4(v ^ 4)]);
} });

// Zufällige logische Ausdrücke in A und B, Antwort = Ausgangsspalte für AB = 00, 01, 10, 11
function randExpr(r, depth) {
  if (depth === 0 || r() < 0.25) {
    const v = pick(r, ["A", "B"]);
    return r() < 0.35 ? { s: "¬" + v, f: (A, B) => 1 - (v === "A" ? A : B) } : { s: v, f: (A, B) => (v === "A" ? A : B) };
  }
  const l = randExpr(r, depth - 1);
  let rr = randExpr(r, depth - 1);
  for (let k = 0; k < 10 && rr.s.replace("¬", "") === l.s.replace("¬", ""); k++) rr = randExpr(r, depth - 1);
  const op = pick(r, ["∧", "∨", "⊕"]);
  const g = op === "∧" ? (x, y) => x & y : op === "∨" ? (x, y) => x | y : (x, y) => x ^ y;
  const neg = r() < 0.2;
  const s = "(" + l.s + " " + op + " " + rr.s + ")";
  return neg ? { s: "¬" + s, f: (A, B) => 1 - g(l.f(A, B), rr.f(A, B)) } : { s, f: (A, B) => g(l.f(A, B), rr.f(A, B)) };
}
const col = f => [f(0, 0), f(0, 1), f(1, 0), f(1, 1)].join("");
// Position der zur ersten Klammer passenden schließenden Klammer
function closing(s) {
  let depth = 0;
  for (let k = 0; k < s.length; k++) {
    if (s[k] === "(") depth++;
    else if (s[k] === ")" && --depth === 0) return k;
  }
  return -1;
}
let LOGIK = null;
function logikList() {
  if (LOGIK) return LOGIK;
  LOGIK = [];
  const seen = new Set(), r = rngFor("logik");
  while (LOGIK.length < 300) {
    const ex = randExpr(r, 2);
    let s = ex.s;
    if (s[0] === "(" && closing(s) === s.length - 1) s = s.slice(1, -1);
    if (s.length < 9 || seen.has(s) || /([AB]) [∧∨⊕] ¬?\1\b/.test(s) || /¬?([AB]) [∧∨⊕] ¬?\1\)/.test(s)) continue;
    seen.add(s); LOGIK.push({ s, f: ex.f });
  }
  return LOGIK;
}
gen({ id: "i-logik", f: "Informatik", d: 3, n: 300, make(i) {
  const r = rngFor("logik:" + i), ex = logikList()[i], s = ex.s;
  const v = col(ex.f);
  const q = "f = " + s + ". Welche Werte hat f für AB = 00, 01, 10, 11 (in dieser Reihenfolge)?";
  const flipOne = (x, p) => x.slice(0, p) + (x[p] === "1" ? "0" : "1") + x.slice(p + 1);
  const wr = shuffle(r, [flipOne(v, 0), flipOne(v, 1), flipOne(v, 2), flipOne(v, 3), revBits(v), v.split("").map(c => c === "1" ? "0" : "1").join("")]);
  return build(this.id, i, q, v, wr, "Jede Zeile einsetzen: A = 0/1, B = 0/1 und den Ausdruck von innen nach außen auswerten.");
} });

const b8 = n => (n & 255).toString(2).padStart(8, "0");
gen({ id: "i-zweier", f: "Informatik", d: 2, sizes: [128, 2], make(i) {
  const [in_, mode] = decode(spread(i, 256), this.sizes);
  const n = in_ + 1;
  const e = "Zweierkomplement: Bits von " + n + " invertieren und 1 addieren: −" + n + " = " + b8(-n) + ".";
  if (mode === 0) return build(this.id, i, "Wie wird −" + n + " als 8-Bit-Zweierkomplement dargestellt?", b8(-n),
    [b8(~n), n < 128 ? "1" + b8(n).slice(1) : b8(n - 1), b8(n), b8(-n + 1)], e, [b8(-n - 1), b8(-n ^ 64)]);
  return build(this.id, i, "Welchen Wert hat das 8-Bit-Zweierkomplement " + b8(-n) + "?", "−" + n,
    [String(256 - n), "−" + (n - 1 || 2), "−" + (n + 1), String(n)], e, ["−" + (n + 2), String(255 - n)]);
} });

gen({ id: "i-shift", f: "Informatik", d: 2, sizes: [63, 2, 3], make(i) {
  const [ix, dir, is] = decode(spread(i, 378), this.sizes);
  const x = ix + 1, s = is + 1, v = dir ? x >> s : x << s;
  const q = "Was ergibt " + x + (dir ? " >> " : " << ") + s + " (bitweises Schieben, ganze Zahlen)?";
  return build(this.id, i, q, String(v), [String(dir ? x << s : x >> s), String(dir ? x >> (s + 1) : x << (s + 1)), String(dir ? Math.floor(x / s) : x * s), String(v + 1)],
    (dir ? "Rechtsschieben um " + s + " heißt ganzzahlig durch 2" + sup(s) + " teilen: ⌊" + x + "/" + (1 << s) + "⌋ = " + v : "Linksschieben um " + s + " heißt mit 2" + sup(s) + " multiplizieren: " + x + "·" + (1 << s) + " = " + v) + ".",
    [String(v + 2), String(v * 3 + 1), String(v ^ 1), String(x), String(x + s), String(v + 3)]);
} });

// ===== Tabellen: Physik (SI-Vorsätze, Einheiten, Konstanten, Umrechnung) =====
const PREFIX = [["Yotta", "Y", 24], ["Zetta", "Z", 21], ["Exa", "E", 18], ["Peta", "P", 15], ["Tera", "T", 12], ["Giga", "G", 9], ["Mega", "M", 6],
  ["Kilo", "k", 3], ["Hekto", "h", 2], ["Deka", "da", 1], ["Dezi", "d", -1], ["Zenti", "c", -2], ["Milli", "m", -3], ["Mikro", "µ", -6],
  ["Nano", "n", -9], ["Piko", "p", -12], ["Femto", "f", -15], ["Atto", "a", -18], ["Zepto", "z", -21], ["Yokto", "y", -24]];
const p10 = e => "10" + sup(e);
gen({ id: "p-vorsatz", f: "Physik", d: 1, sizes: [20, 3], make(i) {
  const [ip, mode] = decode(i, this.sizes);
  const [name, sym, ex] = PREFIX[ip];
  const r = rngFor("vorsatz:" + i);
  const near = shuffle(r, PREFIX.filter((_, k) => k !== ip && Math.abs(k - ip) <= 3));
  const e = name + " (" + sym + ") = " + p10(ex) + ".";
  if (mode === 0) return build(this.id, i, "Welchen Faktor bezeichnet der Vorsatz " + name + "?", p10(ex), near.map(x => p10(x[2])).concat([p10(-ex)]), e);
  if (mode === 1) return build(this.id, i, "Wie heißt der Einheitenvorsatz für den Faktor " + p10(ex) + "?", name, near.map(x => x[0]), e);
  return build(this.id, i, "Wofür steht das Vorsatzzeichen „" + sym + "“ (z. B. in " + sym + "m)?", name, near.map(x => x[0]), e);
} });

const UNITS = [["Kraft", "Newton", "N", "kg·m/s²"], ["Energie", "Joule", "J", "kg·m²/s²"], ["Leistung", "Watt", "W", "kg·m²/s³"],
  ["Druck", "Pascal", "Pa", "kg/(m·s²)"], ["elektrische Ladung", "Coulomb", "C", "A·s"], ["elektrische Spannung", "Volt", "V", "kg·m²/(A·s³)"],
  ["elektrischer Widerstand", "Ohm", "Ω", "kg·m²/(A²·s³)"], ["elektrische Kapazität", "Farad", "F", "A²·s⁴/(kg·m²)"],
  ["Induktivität", "Henry", "H", "kg·m²/(A²·s²)"], ["magnetische Flussdichte", "Tesla", "T", "kg/(A·s²)"], ["magnetischer Fluss", "Weber", "Wb", "kg·m²/(A·s²)"],
  ["Frequenz", "Hertz", "Hz", "1/s"], ["elektrischer Leitwert", "Siemens", "S", "A²·s³/(kg·m²)"],
  ["Länge", "Meter", "m", null], ["Masse", "Kilogramm", "kg", null], ["Zeit", "Sekunde", "s", null], ["elektrische Stromstärke", "Ampere", "A", null],
  ["thermodynamische Temperatur", "Kelvin", "K", null], ["Stoffmenge", "Mol", "mol", null], ["Lichtstärke", "Candela", "cd", null]];
const UNIT_IDX = [];
UNITS.forEach((u, k) => { for (let m = 0; m < (u[3] ? 3 : 2); m++) UNIT_IDX.push([k, m]); });
gen({ id: "p-einheit", f: "Physik", d: 1, n: UNIT_IDX.length, make(i) {
  const [iu, mode] = UNIT_IDX[i];
  const [qty, name, sym, base] = UNITS[iu];
  const r = rngFor("einheit:" + i);
  const others = shuffle(r, UNITS.filter((_, k) => k !== iu));
  const e = qty.charAt(0).toUpperCase() + qty.slice(1) + ": " + name + " (" + sym + ")" + (base ? " = " + base : ", eine SI-Basiseinheit") + ".";
  if (mode === 0) return build(this.id, i, "Welche SI-Einheit hat die Größe „" + qty + "“?", name + " (" + sym + ")", others.map(x => x[1] + " (" + x[2] + ")"), e);
  if (mode === 1) return build(this.id, i, "Welche Größe wird in " + name + " (" + sym + ") gemessen?", qty.charAt(0).toUpperCase() + qty.slice(1), others.map(x => x[0].charAt(0).toUpperCase() + x[0].slice(1)), e);
  return build(this.id, i, "Wie lautet die Einheit " + name + " (" + sym + ") in SI-Basiseinheiten?", base, others.filter(x => x[3]).map(x => x[3]), e);
} });

const CONST = [["die Lichtgeschwindigkeit im Vakuum c", 2.99792458, 8, "m/s"], ["die Elementarladung e", 1.602176634, -19, "C"],
  ["das Plancksche Wirkungsquantum h", 6.62607015, -34, "J·s"], ["die Boltzmann-Konstante k_B", 1.380649, -23, "J/K"],
  ["die Avogadro-Konstante N_A", 6.02214076, 23, "1/mol"], ["die Gravitationskonstante G", 6.674, -11, "m³/(kg·s²)"],
  ["die elektrische Feldkonstante ε₀", 8.854, -12, "F/m"], ["die Elektronenmasse m_e", 9.109, -31, "kg"],
  ["die Protonenmasse m_p", 1.673, -27, "kg"], ["die Stefan-Boltzmann-Konstante σ", 5.670, -8, "W/(m²·K⁴)"],
  ["die atomare Masseneinheit u", 1.661, -27, "kg"], ["die magnetische Feldkonstante μ₀", 1.257, -6, "H/m"]];
gen({ id: "p-konstante", f: "Physik", d: 3, sizes: [12, 2], make(i) {
  const [ic, mode] = decode(i, this.sizes);
  const [name, m, ex, unit] = CONST[ic];
  const val = (mm, ee) => String(Number(mm.toFixed(3))).replace(".", ",") + "·10" + sup(ee);
  const e = name.replace(/^die |^das /, "").replace(/^./, c => c.toUpperCase()) + " ≈ " + val(m, ex) + " " + unit + ".";
  if (mode === 0) return build(this.id, i, "Welchen Wert hat " + name + " etwa?", val(m, ex) + " " + unit,
    [val(m, ex + 1) + " " + unit, val(m, ex - 1) + " " + unit, val(m, -ex) + " " + unit, val(m, ex + 3) + " " + unit], e);
  const units = [...new Set(CONST.map(x => x[3]))].filter(u => u !== unit);
  return build(this.id, i, "Welche Einheit hat " + name + "?", unit, shuffle(rngFor("ku:" + i), units), e);
} });

const CONV = [
  { f: v => v / 3.6, from: "km/h", to: "m/s", vals: Array.from({ length: 40 }, (_, k) => (k + 1) * 9), wrong: v => [v * 3.6, v / 36, v / 60], e: "Durch 3,6 teilen (1 m/s = 3,6 km/h)." },
  { f: v => v * 3.6, from: "m/s", to: "km/h", vals: Array.from({ length: 40 }, (_, k) => (k + 1) * 2.5), wrong: v => [v / 3.6, v * 36, v * 60], e: "Mit 3,6 multiplizieren." },
  { f: v => v * 100, from: "bar", to: "kPa", vals: [0.2, 0.5, 0.8, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 40, 63, 100], wrong: v => [v * 1000, v * 10, v * 1e5], e: "1 bar = 100 000 Pa = 100 kPa." },
  { f: v => v * 3.6, from: "kWh", to: "MJ", vals: Array.from({ length: 30 }, (_, k) => k + 1), wrong: v => [v * 3600, v / 3.6, v * 0.36], e: "1 kWh = 1000 W · 3600 s = 3,6 MJ." },
  { f: v => v * 0.7355, from: "PS", to: "kW", vals: Array.from({ length: 36 }, (_, k) => 50 + k * 10), wrong: v => [v / 0.7355, v * 0.07355, v * 1.36 / 1000], e: "1 PS ≈ 0,7355 kW." },
  { f: v => v * 2 * Math.PI / 60, from: "1/min", to: "rad/s (Winkelgeschwindigkeit)", vals: Array.from({ length: 40 }, (_, k) => (k + 1) * 150), wrong: v => [v * 2 * Math.PI, v / 60, v * 60 / (2 * Math.PI)], e: "ω = 2π·n, mit n in 1/s: n/60 · 2π." },
  { f: v => v / 1000, from: "l", to: "m³", vals: [1, 2, 5, 10, 20, 25, 50, 75, 100, 150, 200, 250, 400, 500, 750, 1500, 2000, 5000, 8000, 12000], wrong: v => [v / 100, v / 1e6, v * 1000], e: "1 m³ = 1000 l." },
  { f: v => v / 1e6, from: "mm²", to: "m²", vals: [1, 5, 10, 20, 50, 78.5, 100, 200, 314, 500, 1000, 2500, 5000, 10000, 50000], wrong: v => [v / 1000, v / 100, v / 1e9], e: "1 m² = 1000 mm · 1000 mm = 10⁶ mm²." },
  { f: v => v * 1000, from: "g/cm³", to: "kg/m³", vals: [0.7, 0.79, 0.9, 1, 1.26, 2.7, 4.5, 7.85, 8.9, 11.3, 13.6, 19.3], wrong: v => [v * 100, v / 1000, v * 1e6], e: "1 g/cm³ = 1000 kg/m³." },
];
const CONV_IDX = [];
CONV.forEach((c, ci) => c.vals.forEach((_, vi) => CONV_IDX.push([ci, vi])));
gen({ id: "p-umrechnung", f: "Physik", d: 1, n: CONV_IDX.length, make(i) {
  const [ci, vi] = CONV_IDX[spread(i, CONV_IDX.length)];
  const c = CONV[ci], v = c.vals[vi], res = c.f(v);
  const q = "Wie viel " + c.to + " sind " + fmt(v, 4) + " " + c.from + "?";
  const u = c.to.replace(/ \(.*\)$/, "");
  return num(this.id, i, q, res, c.wrong(v), u, c.e + " " + fmt(v, 4) + " " + c.from + " = " + fmt(res, 4) + " " + u + ".", { sig: 4 });
} });

// ===== Tabellen: Allgemeinwissen (Hauptstädte, Periodensystem) =====
// Region: E = Europa, A = Asien, F = Afrika, M = Amerika, O = Ozeanien.
// Weggelassen sind Staaten mit strittiger/mehrdeutiger Hauptstadt und Staaten, deren Hauptstadt wie das Land heißt.
const CAPS = [
["Albanien","Tirana","E"],["Andorra","Andorra la Vella","E"],["Belgien","Brüssel","E"],["Bosnien und Herzegowina","Sarajevo","E"],["Bulgarien","Sofia","E"],
["Dänemark","Kopenhagen","E"],["Deutschland","Berlin","E"],["Estland","Tallinn","E"],["Finnland","Helsinki","E"],["Frankreich","Paris","E"],
["Griechenland","Athen","E"],["Irland","Dublin","E"],["Island","Reykjavík","E"],["Italien","Rom","E"],["Kroatien","Zagreb","E"],
["Lettland","Riga","E"],["Liechtenstein","Vaduz","E"],["Litauen","Vilnius","E"],["Malta","Valletta","E"],["Moldau","Chișinău","E"],
["Montenegro","Podgorica","E"],["Niederlande","Amsterdam","E"],["Nordmazedonien","Skopje","E"],["Norwegen","Oslo","E"],["Österreich","Wien","E"],
["Polen","Warschau","E"],["Portugal","Lissabon","E"],["Rumänien","Bukarest","E"],["Russland","Moskau","E"],["Schweden","Stockholm","E"],
["Schweiz","Bern","E"],["Serbien","Belgrad","E"],["Slowakei","Bratislava","E"],["Slowenien","Ljubljana","E"],["Spanien","Madrid","E"],
["Tschechien","Prag","E"],["Ukraine","Kiew","E"],["Ungarn","Budapest","E"],["Vereinigtes Königreich","London","E"],["Belarus","Minsk","E"],["Zypern","Nikosia","E"],
["Afghanistan","Kabul","A"],["Armenien","Jerewan","A"],["Aserbaidschan","Baku","A"],["Bahrain","Manama","A"],["Bangladesch","Dhaka","A"],
["Bhutan","Thimphu","A"],["Brunei","Bandar Seri Begawan","A"],["China","Peking","A"],["Georgien","Tiflis","A"],["Indien","Neu-Delhi","A"],
["Irak","Bagdad","A"],["Iran","Teheran","A"],["Japan","Tokio","A"],["Jemen","Sanaa","A"],["Jordanien","Amman","A"],
["Kambodscha","Phnom Penh","A"],["Kasachstan","Astana","A"],["Katar","Doha","A"],["Kirgisistan","Bischkek","A"],["Nordkorea","Pjöngjang","A"],
["Südkorea","Seoul","A"],["Laos","Vientiane","A"],["Libanon","Beirut","A"],["Malaysia","Kuala Lumpur","A"],["Malediven","Malé","A"],
["Mongolei","Ulaanbaatar","A"],["Myanmar","Naypyidaw","A"],["Nepal","Kathmandu","A"],["Oman","Maskat","A"],["Osttimor","Dili","A"],
["Pakistan","Islamabad","A"],["Philippinen","Manila","A"],["Saudi-Arabien","Riad","A"],["Sri Lanka","Sri Jayawardenepura Kotte","A"],["Syrien","Damaskus","A"],
["Tadschikistan","Duschanbe","A"],["Thailand","Bangkok","A"],["Türkei","Ankara","A"],["Turkmenistan","Aschgabat","A"],["Usbekistan","Taschkent","A"],
["Vereinigte Arabische Emirate","Abu Dhabi","A"],["Vietnam","Hanoi","A"],
["Ägypten","Kairo","F"],["Algerien","Algier","F"],["Angola","Luanda","F"],["Äquatorialguinea","Malabo","F"],["Äthiopien","Addis Abeba","F"],
["Benin","Porto-Novo","F"],["Botswana","Gaborone","F"],["Burkina Faso","Ouagadougou","F"],["Elfenbeinküste","Yamoussoukro","F"],["Eritrea","Asmara","F"],
["Gabun","Libreville","F"],["Gambia","Banjul","F"],["Ghana","Accra","F"],["Guinea","Conakry","F"],["Guinea-Bissau","Bissau","F"],
["Kamerun","Jaunde","F"],["Kap Verde","Praia","F"],["Kenia","Nairobi","F"],["Komoren","Moroni","F"],["Demokratische Republik Kongo","Kinshasa","F"],
["Republik Kongo","Brazzaville","F"],["Lesotho","Maseru","F"],["Liberia","Monrovia","F"],["Libyen","Tripolis","F"],["Madagaskar","Antananarivo","F"],
["Malawi","Lilongwe","F"],["Mali","Bamako","F"],["Marokko","Rabat","F"],["Mauretanien","Nouakchott","F"],["Mauritius","Port Louis","F"],
["Mosambik","Maputo","F"],["Namibia","Windhoek","F"],["Niger","Niamey","F"],["Nigeria","Abuja","F"],["Ruanda","Kigali","F"],
["Sambia","Lusaka","F"],["Senegal","Dakar","F"],["Seychellen","Victoria","F"],["Sierra Leone","Freetown","F"],["Simbabwe","Harare","F"],
["Somalia","Mogadischu","F"],["Sudan","Khartum","F"],["Südsudan","Juba","F"],["Tansania","Dodoma","F"],["Togo","Lomé","F"],
["Tschad","N’Djamena","F"],["Tunesien","Tunis","F"],["Uganda","Kampala","F"],["Zentralafrikanische Republik","Bangui","F"],
["Antigua und Barbuda","Saint John’s","M"],["Argentinien","Buenos Aires","M"],["Bahamas","Nassau","M"],["Barbados","Bridgetown","M"],["Belize","Belmopan","M"],
["Brasilien","Brasília","M"],["Chile","Santiago de Chile","M"],["Costa Rica","San José","M"],["Dominica","Roseau","M"],["Dominikanische Republik","Santo Domingo","M"],
["Ecuador","Quito","M"],["El Salvador","San Salvador","M"],["Grenada","St. George’s","M"],["Guyana","Georgetown","M"],["Haiti","Port-au-Prince","M"],
["Honduras","Tegucigalpa","M"],["Jamaika","Kingston","M"],["Kanada","Ottawa","M"],["Kolumbien","Bogotá","M"],["Kuba","Havanna","M"],
["Nicaragua","Managua","M"],["Paraguay","Asunción","M"],["Peru","Lima","M"],["St. Kitts und Nevis","Basseterre","M"],["St. Lucia","Castries","M"],
["St. Vincent und die Grenadinen","Kingstown","M"],["Suriname","Paramaribo","M"],["Trinidad und Tobago","Port of Spain","M"],["Uruguay","Montevideo","M"],
["Vereinigte Staaten","Washington, D.C.","M"],["Venezuela","Caracas","M"],
["Australien","Canberra","O"],["Fidschi","Suva","O"],["Kiribati","South Tarawa","O"],["Marshallinseln","Majuro","O"],["Mikronesien","Palikir","O"],
["Neuseeland","Wellington","O"],["Palau","Ngerulmud","O"],["Papua-Neuguinea","Port Moresby","O"],["Salomonen","Honiara","O"],["Samoa","Apia","O"],
["Tonga","Nukuʻalofa","O"],["Tuvalu","Funafuti","O"],["Vanuatu","Port Vila","O"]];
// „Hauptstadt …“: Genitiv bei Ländern mit Artikel, sonst „von …“
const GENITIV = { "Schweiz": "der Schweiz", "Slowakei": "der Slowakei", "Ukraine": "der Ukraine", "Vereinigtes Königreich": "des Vereinigten Königreichs",
  "Irak": "des Irak", "Iran": "des Iran", "Jemen": "des Jemen", "Libanon": "des Libanon", "Malediven": "der Malediven", "Mongolei": "der Mongolei",
  "Philippinen": "der Philippinen", "Türkei": "der Türkei", "Vereinigte Arabische Emirate": "der Vereinigten Arabischen Emirate", "Elfenbeinküste": "der Elfenbeinküste",
  "Komoren": "der Komoren", "Demokratische Republik Kongo": "der Demokratischen Republik Kongo", "Republik Kongo": "der Republik Kongo", "Senegal": "des Senegal",
  "Seychellen": "der Seychellen", "Sudan": "des Sudan", "Südsudan": "des Südsudan", "Tschad": "des Tschad", "Zentralafrikanische Republik": "der Zentralafrikanischen Republik",
  "Bahamas": "der Bahamas", "Dominikanische Republik": "der Dominikanischen Republik", "Vereinigte Staaten": "der Vereinigten Staaten", "Marshallinseln": "der Marshallinseln",
  "Salomonen": "der Salomonen" };
const land = s => s;
const vonLand = s => GENITIV[s] || "von " + s;
gen({ id: "aw-hauptstadt", f: "Allgemeinwissen", k: "Hauptstädte", d: 2, sizes: [CAPS.length, 2], make(i) {
  const [ic, mode] = decode(spread(i, CAPS.length * 2), this.sizes);
  const [country, cap, reg] = CAPS[ic];
  const r = rngFor("cap:" + i);
  const same = shuffle(r, CAPS.filter((x, k) => k !== ic && x[2] === reg));
  const e = "Die Hauptstadt " + vonLand(country) + " ist " + cap + ".";
  if (mode === 0) return build(this.id, i, "Wie heißt die Hauptstadt " + vonLand(country) + "?", cap, same.map(x => x[1]), e);
  return build(this.id, i, "Von welchem Staat ist " + cap + " die Hauptstadt?", land(country), same.map(x => land(x[0])), e);
} });

const ELEM = ("H Wasserstoff|He Helium|Li Lithium|Be Beryllium|B Bor|C Kohlenstoff|N Stickstoff|O Sauerstoff|F Fluor|Ne Neon|" +
  "Na Natrium|Mg Magnesium|Al Aluminium|Si Silicium|P Phosphor|S Schwefel|Cl Chlor|Ar Argon|K Kalium|Ca Calcium|" +
  "Sc Scandium|Ti Titan|V Vanadium|Cr Chrom|Mn Mangan|Fe Eisen|Co Cobalt|Ni Nickel|Cu Kupfer|Zn Zink|" +
  "Ga Gallium|Ge Germanium|As Arsen|Se Selen|Br Brom|Kr Krypton|Rb Rubidium|Sr Strontium|Y Yttrium|Zr Zirconium|" +
  "Nb Niob|Mo Molybdän|Tc Technetium|Ru Ruthenium|Rh Rhodium|Pd Palladium|Ag Silber|Cd Cadmium|In Indium|Sn Zinn|" +
  "Sb Antimon|Te Tellur|I Iod|Xe Xenon|Cs Caesium|Ba Barium|La Lanthan|Ce Cer|Pr Praseodym|Nd Neodym|" +
  "Pm Promethium|Sm Samarium|Eu Europium|Gd Gadolinium|Tb Terbium|Dy Dysprosium|Ho Holmium|Er Erbium|Tm Thulium|Yb Ytterbium|" +
  "Lu Lutetium|Hf Hafnium|Ta Tantal|W Wolfram|Re Rhenium|Os Osmium|Ir Iridium|Pt Platin|Au Gold|Hg Quecksilber|" +
  "Tl Thallium|Pb Blei|Bi Bismut|Po Polonium|At Astat|Rn Radon|Fr Francium|Ra Radium|Ac Actinium|Th Thorium|" +
  "Pa Protactinium|U Uran|Np Neptunium|Pu Plutonium|Am Americium|Cm Curium|Bk Berkelium|Cf Californium|Es Einsteinium|Fm Fermium|" +
  "Md Mendelevium|No Nobelium|Lr Lawrencium|Rf Rutherfordium|Db Dubnium|Sg Seaborgium|Bh Bohrium|Hs Hassium|Mt Meitnerium|Ds Darmstadtium|" +
  "Rg Roentgenium|Cn Copernicium|Nh Nihonium|Fl Flerovium|Mc Moscovium|Lv Livermorium|Ts Tenness|Og Oganesson").split("|").map(s => s.split(" "));
gen({ id: "aw-element", f: "Allgemeinwissen", k: "Periodensystem", d: 2, sizes: [118, 4], make(i) {
  const [iz, mode] = decode(spread(i, 472), this.sizes);
  const [sym, name] = ELEM[iz], Z = iz + 1;
  const r = rngFor("elem:" + i);
  // Ablenker: Elemente mit gleichem Anfangsbuchstaben im Symbol, sonst Nachbarn im Periodensystem
  const sim = shuffle(r, ELEM.filter(([s], k) => k !== iz && s[0] === sym[0]));
  const near = shuffle(r, ELEM.filter((_, k) => k !== iz && Math.abs(k - iz) <= 4));
  const cand = sim.concat(near);
  const e = name + ": Symbol " + sym + ", Ordnungszahl " + Z + ".";
  if (mode === 0) return build(this.id, i, "Welches Element hat das Symbol " + sym + "?", name, cand.map(x => x[1]), e);
  if (mode === 1) return build(this.id, i, "Welches chemische Symbol hat " + name + "?", sym, cand.map(x => x[0]), e);
  if (mode === 2) return build(this.id, i, "Welche Ordnungszahl hat " + name + " (" + sym + ")?", String(Z),
    shuffle(r, [Z - 1, Z + 1, Z - 2, Z + 2, Z + 8, Z - 8].filter(z => z >= 1 && z <= 118)).map(String), e);
  return build(this.id, i, "Welches Element hat die Ordnungszahl " + Z + "?", name, near.map(x => x[1]), e);
} });

// ---------- Öffentliche Schnittstelle ----------
for (const g of G) g.n = g.n || prod(g.sizes);
const BY_ID = {};
for (const g of G) BY_ID[g.id] = g;

// Variante erzeugen: {id, f, k?, d, q, a, c, e}
function makeQuestion(genId, i) {
  const g = BY_ID[genId];
  if (!g || !(i >= 0 && i < g.n)) return null;
  const x = g.make(i);
  const o = { id: "g:" + genId + ":" + i, f: g.f, d: g.d, q: x.q, a: x.a, c: x.c, e: x.e };
  if (g.k) o.k = g.k;
  return o;
}
function fromId(id) {
  const m = /^g:([a-z0-9-]+):(\d+)$/.exec(id);
  return m ? makeQuestion(m[1], Number(m[2])) : null;
}
const GEN = { GENERATORS: G, makeQuestion, fromId, total: () => G.reduce((s, g) => s + g.n, 0), _fmt: fmt };
if (typeof module !== "undefined" && module.exports) module.exports = GEN;
else root.GEN = GEN;
})(typeof self !== "undefined" ? self : this);
