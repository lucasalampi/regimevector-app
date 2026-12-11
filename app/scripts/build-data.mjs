#!/usr/bin/env node
// Build the app's data bundle from a RegimeVector macro archive plus the editorial
// content manifests in content/.
//
//   node scripts/build-data.mjs [path/to/macro_archive_YYYY-MM-DD.json]
//
// With no argument it uses the newest macro_archive_*.json in ../project/uploads.
// Writes src/data/edition.generated.json and src/data/briefAssets.generated.ts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (...p) => path.join(ROOT, ...p);
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const MINUS = '−';

function fail(msg) { console.error('build-data: ' + msg); process.exit(1); }

function findArchive() {
  const arg = process.argv[2];
  if (arg) return path.resolve(arg);
  const dir = rel('..', 'project', 'uploads');
  const hits = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /^macro_archive_.*\.json$/.test(f)).sort() : [];
  if (!hits.length) fail('no archive given and none found in ' + dir);
  return path.join(dir, hits[hits.length - 1]);
}

const archivePath = findArchive();
const archive = readJson(archivePath);
const eds = archive.editions;
if (!Array.isArray(eds) || !eds.length) fail('archive has no editions');
const instruments = readJson(rel('content', 'instruments.json'));
const notesAll = readJson(rel('content', 'editions.json'));
const research = readJson(rel('content', 'research.json'));
const events = readJson(rel('content', 'events.json'));
const positioning = readJson(rel('content', 'positioning.json'));

// Basis adjustments the archive declares but leaves unapplied to the values it already holds (instruments.json › adjustments):
// values dated before `before` are multiplied by the archive's stated factor, once, before anything is computed,
// so every series and basket built on the field is on one basis. The raw values are kept for the archive-to-archive diff.
const adjApplied = [];
const unadjusted = {};
for (const adj of instruments.adjustments?.items ?? []) {
  let n = 0;
  for (const e of eds) {
    const v = e.assets?.[adj.key];
    if (e.date < adj.before && typeof v === 'number') { (unadjusted[adj.key] ??= {})[e.date] = v; e.assets[adj.key] = +(v * adj.factor).toFixed(6); n++; }
  }
  adjApplied.push({ ...adj, n });
  console.log(`build-data: ${adj.key} × ${adj.factor} on ${n} editions before ${adj.before} (${adj.why})`);
}
const last = eds[eds.length - 1];
const A = last.assets || {};
const N = eds.length;
const notes = notesAll[last.date] || {};
if (!notesAll[last.date]) console.warn(`build-data: no content/editions.json entry for ${last.date}; drivers will be empty`);

// ---------- series ----------
// Values are carried forward across interior gaps (an edition that did not re-observe a field keeps its last value),
// but nothing is invented before an instrument's first observation: those editions stay null and the app marks
// them "not in archive". Derived instruments (spreads, flies, relatives) are computed edition by edition from
// archive fields and exist only where every input does.
const allRows = instruments.groups.flatMap(g => g.rows);
// Ops on raw edition values (no carry-forward: a missing day stays empty).
const RAW_OPS = new Set(['coalesce', 'breadth', 'relret', 'geo', 'basket', 'advshare', 'abovebase', 'scenario']);
const operands = e => {
  if (e.op === 'fly') return [e.w1, e.body, e.w2];
  if (e.op === 'coalesce') return e.keys;
  if (e.op === 'breadth') return ['br_adv', 'br_dec'];
  if (e.op === 'relret') return [...e.a, e.b];
  if (e.op === 'geo') return [e.minus];
  if (e.op === 'basket' || e.op === 'advshare' || e.op === 'abovebase') return e.keys;
  if (e.op === 'scenario') return [];
  return [e.a, e.b];
};
const num = v => (typeof v === 'number' && isFinite(v) ? v : null);
/** Raw-value derived series: values only on editions that observed them. */
function rawOp(e) {
  if (e.op === 'coalesce') return eds.map(x => { for (const k of e.keys) { const v = num(x.assets?.[k]); if (v != null) return v * (e.mult ?? 1); } return null; });
  if (e.op === 'breadth') return eds.map(x => {
    const adv = num(x.assets?.br_adv), dec = num(x.assets?.br_dec);
    // S&P 500 member counts only (about 500 names); the early four-index counts (about 1,500) are not comparable.
    if (adv == null || dec == null || adv + dec === 0 || adv + dec > 700) return null;
    return e.mode === 'ratio' ? (dec ? adv / dec : null) : (adv / (adv + dec)) * 100;
  });
  if (e.op === 'relret') {
    const b = series[e.b]; let lvl = null;
    return eds.map((x, i) => {
      let ra = null; for (const k of e.a) { const v = num(x.assets?.[k]); if (v != null) { ra = v; break; } }
      const rb = i > 0 && b?.[i] != null && b?.[i - 1] != null ? b[i] / b[i - 1] - 1 : null;
      if (ra == null || rb == null) return null;
      lvl = (lvl ?? 100) * (1 + ra / 100) / (1 + rb);
      return lvl;
    });
  }
  if (e.op === 'geo') {
    // G10 layer: geo_state[j][f] (as published on each edition) minus a US series.
    const m = series[e.minus];
    return eds.map((x, i) => { const v = num(x.assets?.geo_state?.[e.j]?.[e.f]); return v == null || m?.[i] == null ? null : (v - m[i]) * (e.scale ?? 1); });
  }
  if (e.op === 'scenario') return eds.map(x => { const v = num(x.scenario_weights?.[e.slot]); return v == null ? null : v * 100; });
  if (e.op === 'basket') {
    // Equal-weight basket: mean of member daily returns (members observed on both days), compounded; 100 = first full close.
    let lvl = null;
    return eds.map((x, i) => {
      const now = e.keys.map(k => num(x.assets?.[k]));
      if (lvl == null) { if (now.every(v => v != null)) lvl = 100; return lvl; }
      const prev = e.keys.map(k => num(eds[i - 1].assets?.[k]));
      const rs = now.map((v, j) => (v != null && prev[j] != null ? v / prev[j] - 1 : null)).filter(r => r != null);
      if (!rs.length) return null;
      lvl *= 1 + rs.reduce((a, b) => a + b, 0) / rs.length;
      return lvl;
    });
  }
  if (e.op === 'advshare') return eds.map((x, i) => {
    // Share of members that closed higher, among those observed today and on the previous edition.
    if (!i) return null;
    const ch = e.keys.map(k => { const a = num(eds[i - 1].assets?.[k]), b = num(x.assets?.[k]); return a != null && b != null ? b - a : null; }).filter(c => c != null);
    return ch.length * 2 >= e.keys.length ? (ch.filter(c => c > 0).length / ch.length) * 100 : null;
  });
  if (e.op === 'abovebase') return eds.map((_, i) => {
    // Share of (earlier-built) indices above their starting level of 100.
    const v = e.keys.map(k => series[k]?.[i]).filter(x => x != null);
    if (v.every(x => x === 100)) return null; // base day: nothing to compare yet
    return v.length === e.keys.length ? (v.filter(x => x > 100).length / v.length) * 100 : null;
  });
  throw new Error(`unknown raw op ${e.op}`);
}
// Derived rows may build on other derived rows listed earlier (e.g. TSX in USD feeds the TSX pairs).
const derivedKeys = new Set(allRows.filter(r => r.expr).map(r => r.key));
const rawKeys = new Set([
  ...allRows.filter(r => !r.expr).map(r => r.key),
  ...allRows.filter(r => r.expr && !RAW_OPS.has(r.expr.op)).flatMap(r => operands(r.expr)),
  ...allRows.filter(r => r.expr?.op === 'relret').map(r => r.expr.b),
  ...allRows.filter(r => r.expr?.op === 'geo').map(r => r.expr.minus),
  ...instruments.transmission.nodes.map(n => n.key),
]);
const series = {}, coverage = {}, lastObs = {};
for (const k of [...rawKeys].filter(k => !derivedKeys.has(k))) {
  let lastV = null, seen = -1;
  const s = eds.map((e, i) => { const v = e.assets?.[k]; if (typeof v === 'number') { lastV = v; seen = i; } return lastV; });
  const from = s.findIndex(v => v != null);
  if (from < 0) { console.warn(`build-data: series ${k} has no values; skipped`); continue; }
  series[k] = s.map(v => (v == null ? null : +v.toFixed(6)));
  coverage[k] = from; lastObs[k] = seen;
}
for (const r of allRows.filter(r => r.expr && RAW_OPS.has(r.expr.op))) {
  const s = rawOp(r.expr).map(v => (v == null ? null : +v.toFixed(6)));
  const from = s.findIndex(v => v != null);
  if (from < 0) { console.warn(`build-data: ${r.key} has no observations; skipped`); continue; }
  series[r.key] = s; coverage[r.key] = from;
  lastObs[r.key] = s.reduce((m, v, i) => (v != null ? i : m), -1);
  const gaps = s.slice(from).filter(v => v == null).length;
  console.log(`build-data: ${r.key} ${s.length - from - gaps} observations from ${eds[from].date}${gaps ? `, ${gaps} empty editions` : ''}`);
}
for (const r of allRows.filter(r => r.expr && !RAW_OPS.has(r.expr.op))) {
  const e = r.expr, ins = operands(e);
  if (ins.some(k => !series[k])) { console.warn(`build-data: ${r.key} needs ${ins.join(', ')}; skipped`); continue; }
  const at = i => ins.map(k => series[k][i]);
  let base = null;
  series[r.key] = eds.map((_, i) => {
    const v = at(i); if (v.some(x => x == null)) return null;
    let out;
    if (e.op === 'spread') out = (v[0] - v[1]) * (e.scale ?? 1);
    else if (e.op === 'fly') out = (2 * v[1] - v[0] - v[2]) * (e.scale ?? 1);
    else if (e.op === 'pctvs') out = (v[0] / v[1] - 1) * 100;
    else if (e.op === 'ratio') out = v[0] / v[1];
    else if (e.op === 'rel') { const q = v[0] / v[1]; base ??= q; out = (q / base) * 100; }
    else throw new Error(`unknown expr op ${e.op}`);
    return +out.toFixed(6);
  });
  coverage[r.key] = series[r.key].findIndex(v => v != null);
  lastObs[r.key] = Math.min(...ins.map(k => lastObs[k]));
}
for (const [k, from] of Object.entries(coverage)) if (from > 0) console.log(`build-data: ${k} starts at edition ${from + 1} (${eds[from].date}); earlier editions left empty`);

// ---------- formatting ----------
const fmtNum = (v, dp) => v.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
const DP = { yield: 2, prob: 0, bp: 0, fx: 4, level: 1, pctlvl: 2, index: 2, pp: 2, k: 0, kchg: 0 };
function fmtValue(v, row) {
  const dp = row.dp ?? DP[row.fmt] ?? 2;
  const out = (() => {
    switch (row.fmt) {
      case 'yield': return v.toFixed(dp) + '%';
      case 'prob': return v.toFixed(dp) + '%';
      case 'pp': return v.toFixed(dp) + 'pp';
      case 'bp': return Math.round(v) + 'bp';
      case 'pctlvl': return (v > 0 ? '+' : '') + v.toFixed(dp) + '%';
      case 'k': return fmtNum(v, dp) + 'k';
      case 'kchg': return (v > 0 ? '+' : '') + fmtNum(v, dp) + 'k';
      case 'fx': case 'level': return v.toFixed(dp);
      default: return fmtNum(v, dp);
    }
  })();
  return out.replace(/^-/, MINUS);
}
const signed = (x, s) => (x > 0 ? '+' : x < 0 ? MINUS : '') + s;
// How each instrument moves: differences (scaled into bp / pp / pt) or percent changes.
function moveOf(r) {
  const step = r.freq === 'monthly' || r.freq === 'weekly' || r.freq === 'revised';
  switch (r.fmt) {
    case 'yield': return step ? { mode: 'diff', scale: 1, unit: 'pp' } : { mode: 'diff', scale: 100, unit: 'bp' };
    case 'bp': return { mode: 'diff', scale: 1, unit: 'bp' };
    case 'prob': case 'pctlvl': case 'pp': return { mode: 'diff', scale: 1, unit: 'pp' };
    case 'level': return { mode: 'diff', scale: 1, unit: 'pt' };
    case 'k': case 'kchg': return { mode: 'diff', scale: 1, unit: 'k' };
    default: return { mode: 'pct', scale: 1, unit: '%' };
  }
}
function fmtMove(d, unit) {
  const dp = unit === 'bp' ? 0 : unit === '%' || unit === 'σ' ? 2 : 1;
  const r = +d.toFixed(dp);
  return signed(r, Math.abs(r).toFixed(dp) + (unit === 'pt' ? ' pt' : unit));
}
const shortDate = iso => { const d = new Date(iso + 'T12:00:00Z'); return d.getUTCDate() + ' ' + d.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' }).slice(0, 3); };
const longDate = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).replace(',', '');

/** ISO date of the last real observation when the latest edition only carries a value forward, else null. */
function staleAsof(r) {
  if (r.expr && RAW_OPS.has(r.expr.op)) return lastObs[r.key] < N - 1 ? eds[lastObs[r.key]].date : null;
  const keys = r.expr ? operands(r.expr) : [r.key];
  let asof = null;
  for (const k of keys) {
    const own = typeof A[k + '_asof'] === 'string' && A[k + '_asof'] < last.date ? A[k + '_asof'] : null;
    const missing = lastObs[k] < N - 1 ? eds[lastObs[k]].date : null;
    const d = [own, missing].filter(Boolean).sort()[0] ?? null;
    if (d && (!asof || d < asof)) asof = d;
  }
  return asof;
}

// ---------- scenario matrix in force (names + SN-1.0 order come from the registry, not the cell keys) ----------
const w = last.scenario_weights || {};
const registry = archive.metadata?.governance?.scenario_matrix || {};
const effectiveDate = m => (m.effective?.match(/\d{4}-\d{2}-\d{2}/)?.[0]) || m.registered || '';
const matrixKey = Object.keys(registry)
  .filter(k => registry[k].cells && effectiveDate(registry[k]) <= last.date && !(registry[k].closed && registry[k].closed < last.date))
  .sort((a, b) => effectiveDate(registry[a]).localeCompare(effectiveDate(registry[b])))
  .pop();
const scen = matrixKey ? registry[matrixKey] : null;
if (!scen) console.warn('build-data: no scenario matrix in force; falling back to cell keys');
/** Matrix cell names over time, for the scenario-weight instruments: same slot, names change with each matrix. */
const scenarioLabel = slot => scen?.cells?.[slot]?.name ?? slot;
function scenarioNote(slot) {
  const cur = scen?.cells?.[slot];
  const pos = (scen?.resolution_order ?? []).indexOf(slot);
  const earlier = Object.entries(registry).filter(([k, m]) => k !== matrixKey && m.cells?.[slot])
    .map(([k, m]) => `${k} (${m.registered ?? '?'} – ${m.closed ?? '?'}): ${m.cells[slot].name}`);
  return [cur?.definition ?? cur?.resolution_criteria, `Matrix ${matrixKey} weight${pos >= 0 ? `, SN-1.0 position ${pos + 1} of ${scen.resolution_order.length}` : ''}, in force from ${effectiveDate(scen)}; steps at each weight revision.`,
    earlier.length ? `Earlier history is the same slot under previous matrices, defined differently: ${earlier.join('; ')}; v1 (to 4 Jul) cell names are not registered.` : null].filter(Boolean).join(' ');
}

const groups = instruments.groups.map(g => ({
  id: g.id, name: g.name,
  rows: g.rows.filter(r => series[r.key]).map(r => {
    const s = series[r.key];
    // Raw-op series (breadth, flows) are not carried forward: if the latest edition has no reading,
    // show the last one and mark it "as of" (staleAsof returns that date).
    let li = N - 1; while (li > 0 && s[li] == null) li--;
    const v = s[li];
    const freq = ['monthly', 'weekly', 'policy', 'revised', 'flow'].includes(r.freq) ? r.freq : 'daily';
    const mv = { ...moveOf(r), ...(r.unit ? { unit: r.unit } : {}) };
    // Latest session move; archive *_prev fields win where they exist (they are the attested prior close).
    // Gappy raw-op series (breadth) compare with their last reading, and say which day that was.
    let prevI = N - 2;
    if (r.expr && RAW_OPS.has(r.expr.op)) while (prevI > 0 && s[prevI] == null) prevI--;
    const prev = (!r.expr && typeof A[r.key + '_prev'] === 'number') ? A[r.key + '_prev'] : s[prevI];
    // Carried, not re-observed: missing from the latest edition, or the archive's own *_asof date is older than the edition.
    const stale = staleAsof(r) != null;
    // basisBreaks: dates on which the field changed what it measures (e.g. the FOMC roll); no daily move is shown across them.
    const brk = (r.basisBreaks ?? []).includes(last.date);
    const chg = freq === 'daily' && !stale && !brk && li === N - 1 && prev != null && v != null
      ? fmtMove(mv.mode === 'pct' ? (v / prev - 1) * 100 : (v - prev) * mv.scale, mv.unit) : null;
    const label = r.label.replace(/\{asof:([a-z0-9_]+)\}/g, (_, f) => (A[f] ? shortDate(A[f]) : 'n/a'))
      .replace(/\{scenario:([a-z]+)\}/g, (_, k) => scenarioLabel(k));
    const note = r.expr?.op === 'scenario' ? scenarioNote(r.expr.slot) : r.note ?? null;
    return {
      s: label, k: r.key, v, val: fmtValue(v, r), chg, fmt: r.fmt, dp: r.dp ?? DP[r.fmt] ?? 2, ...mv, freq,
      from: coverage[r.key], sub: r.sub ?? null, note, derived: !!r.expr,
      asof: staleAsof(r),
      chgRef: chg && prevI < N - 2 ? eds[prevI].date : null,
      // Operator-supplied calibration (reference levels drawn on the chart, tail thresholds, conditional bands).
      ...(r.refs ? { refs: r.refs } : {}), ...(r.calib ? { calib: r.calib } : {}), ...(r.tails ? { tails: r.tails } : {}), ...(r.downDay ? { downDay: r.downDay } : {}),
      // Flow series whose daily values do not add up (z-scores, daily shares): window statistics use the mean.
      ...(r.agg ? { agg: r.agg } : {}),
    };
  }),
}));

// ---------- data gaps (Desk ops oversight) ----------
// Checks every instrument against the archive and records the result per edition in
// content/data-gaps.json (a running log, one entry per edition date), shown to Internal under Desk ops.
const GAP_WINDOW = 21;
const flat = groups.flatMap(g => g.rows.map(r => ({ ...r, group: g.name })));
const rowDef = Object.fromEntries(allRows.map(r => [r.key, r]));
const present = (k, i) => {
  const r = rowDef[k];
  if (r?.expr && RAW_OPS.has(r.expr.op)) return series[k]?.[i] != null;
  const keys = r?.expr ? operands(r.expr) : [k];
  return keys.every(x => (rowDef[x]?.expr ? present(x, i) : typeof eds[i].assets?.[x] === 'number'));
};
const listOf = rs => rs.map(r => r.s).join(', ');
const gapItems = [];
const add = (id, t, b, rows, severity) => gapItems.push({ id, t, b, links: rows.map(r => r.k).slice(0, 8), severity });

// 1. Not re-observed in the latest edition, grouped by the date they are carried from.
const notSeen = flat.filter(r => r.asof);
const byDate = {};
for (const r of notSeen) (byDate[r.asof] ??= []).push(r);
for (const [d, rs] of Object.entries(byDate).sort()) {
  add(`stale-${d}`, `${rs.length} instrument${rs.length > 1 ? 's' : ''} carried from ${shortDate(d)}`,
    `Not re-observed in Edition ${N} (${shortDate(last.date)}); the app shows "as of ${shortDate(d)}" and no daily move: ${listOf(rs)}.`, rs, 'high');
}
// 2. Missing readings inside the recent window (excluding the latest edition, covered above).
const holes = [];
for (const r of flat) {
  if (r.freq === 'monthly' || r.freq === 'weekly' || r.freq === 'policy' || r.freq === 'revised') continue;
  const miss = [];
  for (let i = Math.max(r.from, N - GAP_WINDOW); i < N - 1; i++) if (!present(r.k, i)) miss.push(eds[i].date);
  if (miss.length) holes.push({ r, miss });
}
if (holes.length) add('holes', `${holes.length} instrument${holes.length > 1 ? 's' : ''} with missing sessions (last ${GAP_WINDOW})`,
  holes.map(h => `${h.r.s}: ${h.miss.map(shortDate).join(', ')}`).join(' · ') + '. Prices carry the last value across a missing session; breadth and flow series leave it empty.',
  holes.map(h => h.r), 'medium');
// 3. Daily series that have stopped moving (same archived value on 5+ consecutive editions).
const frozen = [];
for (const r of flat) {
  if (r.freq !== 'daily' || r.derived) continue;
  const vals = eds.slice(-8).map(e => e.assets?.[r.k]).filter(v => typeof v === 'number');
  let run = 1; for (let i = vals.length - 1; i > 0 && vals[i] === vals[i - 1]; i--) run++;
  if (run >= 5) frozen.push({ r, run });
}
if (frozen.length) add('frozen', `${frozen.length} daily series unchanged for 5+ editions`,
  frozen.map(f => `${f.r.s} (${f.run} editions at ${f.r.val})`).join(' · ') + '. Check the source feed.', frozen.map(f => f.r), 'medium');
// 4. Short histories (under three months of archive).
const shortHist = flat.filter(r => r.from > N - 63);
const byStart = {};
for (const r of shortHist) (byStart[eds[r.from].date] ??= []).push(r);
if (shortHist.length) add('history', `${shortHist.length} instruments with under 3 months of history`,
  Object.entries(byStart).sort().map(([d, rs]) => `from ${shortDate(d)} (${rs.length}): ${rs.length > 6 ? rs.slice(0, 6).map(r => r.s).join(', ') + ` and ${rs.length - 6} more` : listOf(rs)}`).join(' · ') +
  '. 3M statistics, regime behaviour and co-movement are thin or unavailable for these.', shortHist, 'low');
// 5. Source flags published by the archive itself.
const flags = [];
if (typeof A.cmd_eia_lag_bd === 'number' && A.cmd_eia_lag_bd > 5) flags.push(`EIA reconciliation leg ${A.cmd_eia_lag_bd} business days stale (as of ${A.cmd_eia_asof ?? 'n/a'}); EIA spot fields are not instrumented for that reason`);
if (typeof A.hormuz_canonical_age_bd === 'number' && A.hormuz_canonical_age_bd > 5) flags.push(/SUBSTITUTE/.test(A.hormuz_status ?? '')
  ? `Hormuz canonical direct series ${A.hormuz_canonical_age_bd} business days old (last obs ${A.hormuz_canonical_obs_date ?? 'n/a'}); the disruption instrument reads the declared substitute (obs ${A.hormuz_substitute_obs_date ?? 'n/a'}, ${A.hormuz_substitute_age_bd ?? '?'} business days old) until the canonical series prints`
  : `Hormuz canonical series ${A.hormuz_canonical_age_bd} business days old (${A.hormuz_status ?? 'carried'}); the disruption instrument holds its last print`);
if (typeof A.credit_lag_bd === 'number' && A.credit_lag_bd > 0) flags.push(`Credit OAS lag ${A.credit_lag_bd} business day${A.credit_lag_bd > 1 ? 's' : ''} (source publishes T+2)`);
// 5c. Basis changes: the Hormuz disruption series switched measure (status changed from the prior edition).
{
  const P = eds[eds.length - 2]?.assets ?? {};
  // The status string can gain annotations ("…; carried") with no change of basis or value: only a new basis, or the same
  // basis re-declared at a different value, is a change of measure.
  const root = s => String(s).replace(/\s*\(.*\)\s*$/, '');
  const sameMeasure = root(A.hormuz_status) === root(P.hormuz_status) && A.hormuz_disruption_pct === P.hormuz_disruption_pct;
  if (A.hormuz_status && P.hormuz_status && A.hormuz_status !== P.hormuz_status && !sameMeasure) {
    const r = flat.find(x => x.k === 'hormuz_disruption_pct');
    add('basis-hormuz', 'Hormuz disruption changed basis',
      `${P.hormuz_status} → ${A.hormuz_status}: ${P.hormuz_disruption_pct ?? '—'}% → ${A.hormuz_disruption_pct ?? '—'}%. The step on ${shortDate(last.date)} is a change of measure, not a market move. ${A.hormuz_basis_rule ?? ''}`.trim(), r ? [r] : [], 'high');
  }
}
// 5d. Policy probability slots rolled to the next meeting (FR-1.0): the step is a change of meeting, not a market move.
if (A.fomc_roll_event && typeof A.fomc_roll_event === 'object') {
  const ev = A.fomc_roll_event, rs = ['fed_hike_prob_dec', 'fed_cut_prob_sep'].map(k => flat.find(x => x.k === k)).filter(Boolean);
  add('basis-policy', 'Policy probabilities rolled to the next meeting',
    `From ${shortDate(last.date)} the hike / cut fields read the ${ev.to_meeting} FOMC meeting instead of ${ev.from_meeting} (prior slots ${(ev.prior_slots_archive ?? ev.prior_slots ?? []).join(' / ')}). The step is a change of meeting, not a market move. The archive's shadow run under the prior slots gives the same label (${ev.shadow_label_prior_slots ?? '—'}). ${typeof A.fomc_policy_basis === 'string' ? A.fomc_policy_basis : ''}`.trim(), rs, 'high');
}
if (flags.length) add('flags', 'Archive source flags', flags.join(' · ') + '.', [rowDef.hormuz_disruption_pct, rowDef.credit_hy_oas].filter(Boolean).map(r => flat.find(x => x.k === r.key)).filter(Boolean), 'medium');
// 5a. Prints not refreshed: a monthly series unchanged for more than 35 days (weekly: 10)
// has probably missed a print (the archive carried ISM employment at 48.6 from Jun to Dec this way).
{
  const lastT = Date.parse(last.date), stale = [];
  for (const r of flat.filter(x => x.freq === 'monthly' || x.freq === 'weekly')) {
    const s = series[r.k] ?? [];
    let i = s.length - 1;
    if (s[i] == null) continue;
    while (i > 0 && s[i - 1] === s[i]) i--;
    const days = Math.round((lastT - Date.parse(eds[i].date)) / 864e5), cycle = r.freq === 'weekly' ? 10 : 35;
    // A release can reprint the same value (November CPI 3.7% after September 3.7%): an archive release record within the
    // cycle (instruments.json › releaseField, a key prefix such as "cpi_release_") shows the print was taken.
    const pre = rowDef[r.k]?.releaseField;
    const released = pre && eds.some(e => lastT - Date.parse(e.date) <= cycle * 864e5 && Object.keys(e.assets ?? {}).some(k => k.startsWith(pre)));
    if (days > cycle && !released) stale.push({ r, since: eds[i].date, days });
  }
  if (stale.length) add('monthly-stale', `${stale.length} print${stale.length > 1 ? 's' : ''} unchanged past their release cycle (monthly 35 days, weekly 10)`,
    stale.map(x => `${x.r.s}: ${x.r.v} since ${shortDate(x.since)} (${x.days} days)`).join(' · ') + '. Either the release was skipped or the archive is carrying an old figure; confirm the latest print.', stale.map(x => x.r), 'medium');
  // Corrections the archive states in its own *_correction fields on the latest edition.
  const notes = Object.entries(A).filter(([k, v]) => k.endsWith('_correction') && typeof v === 'string' && v);
  if (notes.length) add('archive-corrections', `${notes.length} correction${notes.length > 1 ? 's' : ''} stated by the archive`,
    notes.map(([k, v]) => `${k.replace(/_correction$/, '')}: ${v}`).join(' · ') + '.', notes.map(([k]) => flat.find(r => r.k === k.replace(/_correction$/, ''))).filter(Boolean), 'low');
}
// Archive fields each instrument reads (through derived expressions), for checks 5b and 6.
const leafFields = (k, seen = new Set()) => {
  if (seen.has(k)) return [];
  seen.add(k);
  const r = rowDef[k];
  if (!r?.expr) return [k];
  return operands(r.expr).flat().filter(Boolean).flatMap(x => leafFields(x, seen));
};
const usedBy = {};
for (const r of flat) for (const f of leafFields(r.k)) (usedBy[f] ??= []).push(r);
// 5b. Structured Treasury fields against the official par curve the archive quotes in its own notes
// ("Treasury par curve … OFFICIAL …: 1M 4.30, 3M 4.32, …"). A mismatch means a field was not updated;
// the app keeps showing the structured field (the archived value) and this item says so.
{
  const notes = typeof A.notes === 'string' ? A.notes : '';
  const m = notes.match(/Treasury par curve[^:]*OFFICIAL[^:]*:\s*([^;]*(?:;[^;]*)?)/);
  if (m) {
    const quoted = Object.fromEntries([...m[1].matchAll(/\b(\d+[MY])\s+(\d+\.\d+)/g)].map(x => [x[1], +x[2]]));
    const fields = { '3M': 'usy3m', '2Y': 'usy2', '5Y': 'usy5', '10Y': 'usy10', '30Y': 'usy30' };
    const off = Object.entries(fields).filter(([t, f]) => quoted[t] != null && typeof A[f] === 'number' && Math.abs(quoted[t] - A[f]) > 0.005)
      .map(([t, f]) => ({ t, f, field: A[f], note: quoted[t], prev: eds[eds.length - 2]?.assets?.[f] }));
    if (off.length) add('curve-check', `${off.length} Treasury field${off.length > 1 ? 's' : ''} disagree${off.length > 1 ? '' : 's'} with the official curve in the archive notes`,
      off.map(o => `${flat.find(r => r.k === o.f)?.s ?? o.f}: field ${o.field.toFixed(2)}${o.prev === o.field ? ' (same as the prior edition)' : ''}, notes ${o.note.toFixed(2)}`).join(' · ') +
      `. The app shows the archived field; derived spreads using it (e.g. 5s30s) inherit the difference. Correct the field in the archive to resolve.`,
      off.flatMap(o => usedBy[o.f] ?? []), 'high');
  }
}
// 6. Revisions to earlier editions. With the previous archive on disk, compare the two archives field by
// field for every archive field an instrument reads: changed values are revisions, values that were empty
// and are now present are late fills. Without it, fall back to the correction log (entries dated earlier).
const label = f => (usedBy[f].find(r => r.k === f)?.s ?? `${f} (${usedBy[f].map(r => r.s).join(', ')})`).replace(/ \(\d{1,2} [A-Z][a-z]{2}\)$/, '');
const prevArchivePath = (() => {
  const dir = path.dirname(archivePath);
  const hits = fs.readdirSync(dir).filter(f => /^macro_archive_.*\.json$/.test(f)).sort();
  const i = hits.indexOf(path.basename(archivePath));
  return i > 0 ? path.join(dir, hits[i - 1]) : null;
})();
if (prevArchivePath) {
  const prevByDate = Object.fromEntries(readJson(prevArchivePath).editions.map(e => [e.date, e]));
  const revised = [], filled = [];
  for (const e of eds) {
    const p = prevByDate[e.date];
    if (!p || e.date >= last.date) continue;
    for (const f of Object.keys(usedBy)) {
      const o = p.assets?.[f], n = unadjusted[f]?.[e.date] ?? e.assets?.[f]; // compare raw archive values, before any declared adjustment
      if (typeof n !== 'number') continue;
      if (typeof o === 'number' && o !== n) revised.push({ f, d: e.date, o, n });
      else if (o == null) filled.push({ f, d: e.date, n });
    }
  }
  const rowsOf = xs => [...new Set(xs.flatMap(x => usedBy[x.f]))];
  const since = `since ${path.basename(prevArchivePath)}`;
  if (revised.length) add('revisions', `${revised.length} archived value${revised.length > 1 ? 's' : ''} revised in earlier editions`,
    `Changed ${since}: ` + revised.map(x => `${label(x.f)} ${shortDate(x.d)}: ${x.o} → ${x.n}`).join(' · ') + '. Charts and statistics use the revised values.', rowsOf(revised), 'low');
  if (filled.length) add('fills', `${filled.length} earlier reading${filled.length > 1 ? 's' : ''} filled late`,
    `Empty in the previous archive, now recorded (${since}): ` + filled.map(x => `${label(x.f)} ${shortDate(x.d)}: ${x.n}`).join(' · ') + '.', rowsOf(filled), 'low');
} else {
  const revs = (last.corrections ?? []).filter(c => usedBy[c.field] && c.date && c.date < last.date);
  if (revs.length) add('revisions', `${revs.length} revision${revs.length > 1 ? 's' : ''} to instrumented fields`,
    revs.map(c => `${label(c.field)}: ${c.old} → ${c.new} (${shortDate(c.date)})`).join(' · ') + '.', revs.flatMap(c => usedBy[c.field]), 'low');
}
// 8. Basis adjustments applied at build (declared by the archive, see instruments.json › adjustments).
for (const adj of adjApplied) {
  const rs = flat.filter(r => r.k === adj.key || (rowDef[r.k]?.expr && operands(rowDef[r.k].expr).includes(adj.key)));
  add(`adjust-${adj.key}`, `${label(adj.key)}: earlier values adjusted × ${adj.factor}`,
    `${adj.source} The build multiplies the ${adj.n} values before ${shortDate(adj.before)} by ${adj.factor} so the series and everything built on it (${listOf(rs)}) stay on one basis; the archive's own values from ${shortDate(adj.before)} are used as entered.`, rs, 'low');
}
// 7. Archive fields waiting on definitions before they can be instrumented.
for (const pdg of instruments.pending ?? []) {
  const have = pdg.fields.filter(f => eds.some(e => e.assets?.[f] != null));
  if (have.length) add(`pending-${pdg.id}`, pdg.t, `${pdg.b} Fields: ${have.join(', ')}.`, [], 'low');
}
const gapsPath = rel('content', 'data-gaps.json');
const gapLog = fs.existsSync(gapsPath) ? JSON.parse(fs.readFileSync(gapsPath, 'utf8')) : { $comment: 'Written by scripts/build-data.mjs: one entry per edition date, the data-gap check for that edition. Shown to Internal under Events › Desk ops.', editions: {} };
gapLog.editions[last.date] = { edition: N, archive: path.basename(archivePath), instruments: flat.length, items: gapItems };
fs.writeFileSync(gapsPath, JSON.stringify(gapLog, null, 2) + '\n');
console.log(`build-data: data gaps for ${last.date}: ${gapItems.map(g => g.id).join(', ') || 'none'} → content/data-gaps.json`);

// ---------- regime runs ----------
// Single-release readings (instruments.json `releases`): archive fields recorded on one edition only.
const releases = (instruments.releases?.items ?? []).map(c => {
  const at = eds.filter(e => e.assets?.[c.key] != null && e.assets[c.key] !== '');
  if (!at.length) { console.log(`build-data: release ${c.key} not in archive; skipped`); return null; }
  let v = at[0].assets[c.key], lead = null;
  // Text readings like "+76k (80k expected; …)": the figure is the value, the parenthetical is context.
  if (typeof v === 'string') { const m = v.match(/^\s*([^()]+?)\s*\((.+)\)\s*$/); if (m) { v = m[1]; lead = m[2]; } }
  // fmt "note": a sentence-length data line (e.g. data_dec3) is shown in full as context, with no value column.
  if (c.fmt === 'note') { lead = String(v); v = ''; }
  const ctx = [lead, c.ctx, ...Object.entries(c.ctxFields ?? {}).map(([lbl, f]) => at[0].assets?.[f] != null ? `${lbl} ${at[0].assets[f]}` : null)].filter(Boolean).join('; ') || null;
  return { key: c.key, label: c.label, fmt: c.fmt, dp: c.dp ?? 1, v, date: at[0].date, n: at.length, ctx };
}).filter(Boolean).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
const labelOf = e => e.regime_tags?.composite || e.composite_label || 'Unclassified';
const runs = [];
eds.forEach((e, i) => { const l = labelOf(e); if (!runs.length || runs[runs.length - 1][1] !== l) runs.push([i, l]); });

// ---------- dimensions ----------
const TAG_WORDS = { RISK_OFF: 'Risk-off', RISK_ON: 'Risk-on' };
const prettyTag = t => TAG_WORDS[t] || t.split('_').map((w, i) => (w === 'USD' ? w : i === 0 ? w[0] + w.slice(1).toLowerCase() : w.toLowerCase())).join(' ').replace(/\b(Cost|cost) push\b/, '$1-push');
const cleanData = s => String(s || '').replace(/\s*\[[^\]]*\]/g, '').replace(/(^|[\s(])-(?=\d)/g, '$1' + MINUS).trim();
const dimsRaw = last.regime_tags?.dimensions || {};
const dims = Object.entries(dimsRaw).map(([name, d]) => ({
  name, tag: prettyTag(d.tag), level: String(d.color || 'amber').toUpperCase(), bd: d.boundary_distance,
  data: notes.dimData?.[name] ?? cleanData(d.data),
}));
const weakest = dims.reduce((m, d) => (m == null || d.bd < m.bd ? d : m), null);

// ---------- transmission ----------
const T = instruments.transmission;
const changes = T.nodes.map(n => {
  const s = series[n.key]; const out = [];
  for (let i = 1; i < s.length; i++) if (s[i] != null && s[i - 1] != null) out.push(n.change === 'diff' ? s[i] - s[i - 1] : s[i] / s[i - 1] - 1);
  return out.slice(-T.window);
});
const corr = (x, y) => {
  const n = x.length, mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n;
  let c = 0, vx = 0, vy = 0;
  for (let i = 0; i < n; i++) { c += (x[i] - mx) * (y[i] - my); vx += (x[i] - mx) ** 2; vy += (y[i] - my) ** 2; }
  return vx && vy ? c / Math.sqrt(vx * vy) : 0;
};
const matrix = changes.map(a => changes.map(b => +corr(a, b).toFixed(2)));

// ---------- research assets ----------
const briefDir = rel('assets', 'briefs');
for (const d of research.docs) if (!fs.existsSync(path.join(briefDir, d.file))) fail(`research doc ${d.id} points at missing assets/briefs/${d.file}`);
const docIds = new Set(research.docs.map(d => d.id));
for (const ref of [...research.latest, ...research.issuers.map(i => i.doc).filter(Boolean), positioning.briefDoc])
  if (!docIds.has(ref)) fail(`content references unknown research doc id "${ref}"`);

// Page count and page shapes (height / width) per PDF, so the reader can lay pages out before they render.
const pdfMeta = {};
{
  let pdfjsNode = null;
  // Only page sizes are read, nothing is drawn: stub the canvas globals so pdf.js doesn't try to polyfill them.
  globalThis.DOMMatrix ??= class {}; globalThis.Path2D ??= class {};
  try { pdfjsNode = createRequire(import.meta.url)('pdfjs-dist/legacy/build/pdf.js'); } catch { console.warn('build-data: pdfjs-dist missing; page metadata skipped'); }
  for (const d of research.docs) {
    if (!pdfjsNode || !/\.pdf$/i.test(d.file)) continue;
    const data = new Uint8Array(fs.readFileSync(path.join(briefDir, d.file)));
    const doc = await pdfjsNode.getDocument({ data, isEvalSupported: false, useSystemFonts: true, verbosity: 0 }).promise;
    const aspects = [];
    for (let i = 1; i <= doc.numPages; i++) { const vp = (await doc.getPage(i)).getViewport({ scale: 1 }); aspects.push(+(vp.height / vp.width).toFixed(4)); }
    pdfMeta[d.file] = { pages: doc.numPages, aspects };
    await doc.destroy();
  }
}

{
  const themeIds = new Set((events.themes ?? []).map(t => t.id));
  const keys = new Set(instruments.groups.flatMap(g => g.rows.map(r => r.key)));
  for (const a of events.alerts) {
    if (!themeIds.has(a.theme)) fail(`event ${a.id} has unknown theme "${a.theme}"`);
    for (const k of a.links ?? []) if (!keys.has(k)) fail(`event ${a.id} links unknown instrument "${k}"`);
  }
}
const assetLines = research.docs.map(d => `  ${JSON.stringify(d.file)}: require('../../assets/briefs/${d.file}'),`);
fs.writeFileSync(rel('src', 'data', 'briefAssets.generated.ts'),
  `// GENERATED by scripts/build-data.mjs — do not edit.\n// Static requires so Metro bundles every brief listed in content/research.json.\nexport const BRIEF_ASSETS: Record<string, number> = {\n${assetLines.join('\n')}\n};\n`);

// ---------- vendored pdf.js (reader works offline) ----------
const pdfjsSrc = rel('node_modules', 'pdfjs-dist', 'build');
const pdfjsOut = rel('assets', 'pdfjs');
if (fs.existsSync(pdfjsSrc)) {
  fs.mkdirSync(pdfjsOut, { recursive: true });
  for (const f of ['pdf.min.js', 'pdf.worker.min.js']) fs.copyFileSync(path.join(pdfjsSrc, f), path.join(pdfjsOut, f + '.txt'));
} else if (!fs.existsSync(path.join(pdfjsOut, 'pdf.min.js.txt'))) {
  fail('pdfjs-dist is not installed and assets/pdfjs is empty; run npm install');
}

const order = scen?.resolution_order ?? Object.keys(scen?.cells ?? w);
// The last revision that moved weights: compare with the most recent edition carrying different weights.
const same = (a, b) => order.every(k => (a?.[k] ?? 0) === (b?.[k] ?? 0));
let revIdx = N - 1;
while (revIdx > 0 && same(eds[revIdx - 1].scenario_weights, w)) revIdx--;
const priorW = revIdx > 0 ? eds[revIdx - 1].scenario_weights : null;
const revNo = String(A.revision ?? '').match(/#\d+/)?.[0] ?? null;
const scenarios = {
  matrix: matrixKey ?? null,
  revision: revNo,
  since: priorW ? shortDate(eds[revIdx].date) : null,
  caption: [matrixKey ? `Matrix ${matrixKey}` : null, revNo ? `revision ${revNo}` : null, priorW ? `since ${shortDate(eds[revIdx].date)}` : null].filter(Boolean).join(' · '),
  cells: order.map(k => ({
    key: k,
    name: scen?.cells?.[k]?.name ?? k[0].toUpperCase() + k.slice(1),
    v: w[k] ?? 0,
    chg: priorW ? Math.round(((w[k] ?? 0) - (priorW[k] ?? 0)) * 100) : 0,
  })),
};
// ---------- intraday watch captures (extra archive type; never written into series or the classification) ----------
// project/intraday/intraday_*.json: snapshots taken between daily closes. Each names the archived edition it was taken
// against (`basis`); the build checks that basis, the prior closes it quotes and its source files against the archive,
// and marks it `live` while it is newer than the latest archived edition.
const intraday = (() => {
  const dir = rel('..', 'project', 'intraday');
  if (!fs.existsSync(dir)) return [];
  const rowKeys = new Set(instruments.groups.flatMap(g => g.rows.map(r => r.key)));
  const idxOf = d => eds.findIndex(e => e.date === d);
  const dpOf = v => (String(v).split('.')[1] ?? '').length;
  const near = (a, b, dp) => a != null && b != null && Math.abs(a - b) <= 0.5 * 10 ** -dp + 1e-9;
  const caps = fs.readdirSync(dir).filter(f => /^intraday_.*\.json$/.test(f)).sort().map(f => ({ f, c: readJson(path.join(dir, f)) }));
  return caps.map(({ f, c }) => {
    const checks = [];
    const chk = (t, ok, b, note = false) => checks.push({ t, ok: !!ok, b, ...(note ? { note: true } : null) });
    // Check against the archive as it stood when the snapshot was taken (that day's archive file), not as later revised.
    const basisFile = path.join(rel('..', 'project', 'uploads'), `macro_archive_${c.basis.date}.json`);
    const basisName = fs.existsSync(basisFile) ? path.basename(basisFile) : path.basename(archivePath);
    const B = basisName === path.basename(archivePath) ? eds : readJson(basisFile).editions;
    const bAt = d => B.findIndex(e => e.date === d);
    /** Raw archive field on a date, carried forward from its last observation (as the series are). */
    const raw = (E, k, d) => { let v = null; for (const e of E) { if (e.date > d) break; if (typeof e.assets?.[k] === 'number') v = e.assets[k]; } return v; };
    const bv = (k, d) => raw(B, k, d);
    const bi = c.basis.edition - 1, be = B[bAt(c.basis.date)];
    if (!be || bAt(c.basis.date) !== bi || eds[bi]?.date !== c.basis.date) fail(`${f}: basis edition ${c.basis.edition} (${c.basis.date}) is not in the archive`);
    chk('Basis edition', true, `Edition ${c.basis.edition}, ${shortDate(c.basis.date)} close, checked against ${basisName}`);
    chk('Archived label', labelOf(be) === c.basis.label, `archive ${labelOf(be)} · capture ${c.basis.label}`);
    if (c.basis.tenure != null) chk('Tenure', be.hy_state?.published_tenure === c.basis.tenure, `archive ${be.hy_state?.published_tenure} · capture ${c.basis.tenure}`);
    const bw = be.scenario_weights ?? {};
    const wOk = Object.entries(c.basis.weights ?? {}).every(([k, v]) => Math.abs((bw[k] ?? 0) - v) < 1e-9);
    chk('Scenario weights', wOk, Object.keys(c.basis.weights ?? {}).map(k => `${k} ${Math.round((bw[k] ?? 0) * 100)}`).join(' · '));
    const dimsB = be.regime_tags?.dimensions ?? {};
    const badDims = (c.shadow ?? []).filter(d => dimsB[d.name]?.tag !== d.atag || !near(dimsB[d.name]?.boundary_distance, d.abd, 3));
    chk('Archived dimension tags', !badDims.length, badDims.length ? badDims.map(d => `${d.name}: archive ${dimsB[d.name]?.tag} ${dimsB[d.name]?.boundary_distance} · capture ${d.atag} ${d.abd}`).join('; ') : `${(c.shadow ?? []).length} of ${(c.shadow ?? []).length} match the archive`);
    const sn = c.snapshot ?? {};
    const priors = [['S&P 500', 'spx', sn.spx_prev], ['VIX', 'vix', sn.vix_prev], ['200-day average', 'spx_200dma', sn.dma]].filter(x => x[2] != null)
      .map(([l, k, v]) => ({ l, a: bv(k, c.basis.date), v, ok: near(bv(k, c.basis.date), v, 2) }));
    chk('Prior closes quoted', priors.every(p => p.ok), priors.map(p => `${p.l} ${p.v} vs archive ${p.a}`).join(' · '));
    const hist = (c.hist ?? []).map(([md, v]) => { const d = `${c.basis.date.slice(0, 4)}-${md}`; return { d, v, a: bAt(d) >= 0 ? bv('spx', d) : null }; });
    const histBad = hist.filter(h => !near(h.a, h.v, 2));
    if (hist.length) chk('S&P path closes', !histBad.length, histBad.length ? histBad.map(h => `${shortDate(h.d)} ${h.v} vs archive ${h.a ?? 'none'}`).join(' · ') : `${hist.length} of ${hist.length} closes match the archive`);
    const align = (c.alignment ?? []).map(a => {
      const v = bv(a.key, c.basis.date), now = raw(eds, a.key, c.basis.date);
      return { ...a, archive: v ?? null, now: now ?? null, ok: near(v, a.note, dpOf(a.note)) };
    });
    if (align.length) chk('Archive alignment', align.every(a => a.ok), `${align.filter(a => a.ok).length} of ${align.length} legs: the note's archive column matches the archive`);
    const par = (c.rates?.par ?? []).filter(r => r.key);
    if (par.length) {
      const prevD = B[bAt(c.basis.date) - 1]?.date;
      const bad = par.filter(r => !near(bv(r.key, prevD), r.nom[0], 2) || !near(bv(r.key, c.basis.date), r.nom[1], 2));
      chk('Par curve (nominal)', !bad.length, bad.length ? bad.map(r => `${r.t} ${r.nom.join(' → ')} vs archive ${bv(r.key, prevD)} → ${bv(r.key, c.basis.date)}`).join(' · ') : `${par.map(r => r.t).join(' / ')} match the archive on ${shortDate(prevD)} and ${shortDate(c.basis.date)}`);
    }
    // Later archives may revise the basis day; list those revisions (they are not capture errors).
    if (B !== eds) {
      const keys = [...new Set([...align.map(a => a.key), 'spx', 'vix', 'spx_200dma'])];
      const rev = keys.map(k => ({ k, o: bv(k, c.basis.date), n: raw(eds, k, c.basis.date) })).filter(x => x.o != null && x.n != null && x.o !== x.n);
      const dimsNow = eds[bi].regime_tags?.dimensions ?? {};
      const dimRev = Object.keys(dimsB).filter(n => dimsNow[n] && (dimsNow[n].tag !== dimsB[n].tag || dimsNow[n].boundary_distance !== dimsB[n].boundary_distance))
        .map(n => `${n} ${dimsB[n].tag} ${dimsB[n].boundary_distance} → ${dimsNow[n].tag} ${dimsNow[n].boundary_distance}`);
      const lines = [...rev.map(x => `${x.k} ${x.o} → ${x.n}`), ...dimRev];
      chk('Revised since capture', true, lines.length ? `${path.basename(archivePath)} revises the ${shortDate(c.basis.date)} close: ${lines.join(' · ')}. The capture was right against the archive it was read from; the terminal shows the revised values.` : `${path.basename(archivePath)} leaves the ${shortDate(c.basis.date)} values the capture quotes unchanged.`, true);
    }
    const unknown = (c.quotes ?? []).filter(q => !rowKeys.has(q.key)).map(q => q.key);
    if (unknown.length) fail(`${f}: quotes name unknown instruments ${unknown.join(', ')}`);
    const srcDir = path.join(dir, 'sources');
    for (const file of c.files ?? []) {
      const p = path.join(srcDir, file.name);
      const ok = fs.existsSync(p) && createHash('sha256').update(fs.readFileSync(p)).digest('hex') === file.sha256;
      chk('Source file', ok, `${file.name} ${ok ? 'sha256 verified' : 'missing or hash mismatch'}`);
    }
    if (c.doc && !research.docs.some(d => d.file === c.doc)) fail(`${f}: doc ${c.doc} is not in content/research.json`);
    // Once the archive holds that day's close, the watch is a record: checkpoints read the archived close.
    const ci = idxOf(c.date);
    const status = ci >= 0 ? 'closed' : c.basis.edition === N ? 'live' : 'superseded';
    const checkpoints = (c.checkpoints ?? []).map(k => {
      const close = ci >= 0 && k.key ? series[k.key]?.[ci] ?? null : null;
      const r = k.rule, pass = close == null || !r ? null : (r.gte == null || close >= r.gte) && (r.lt == null || close < r.lt);
      return { ...k, close, pass };
    });
    const failed = checks.filter(x => !x.ok);
    console.log(`build-data: intraday ${c.id} (${c.date}) ${status}; ${checks.length - failed.length}/${checks.length} checks pass${failed.length ? ' — ' + failed.map(x => x.t).join(', ') : ''}`);
    return { ...c, file: f, status, checks, alignment: align, checkpoints, closeEdition: ci >= 0 ? ci + 1 : null };
  }).reverse();
})();

const out = {
  generatedFrom: path.basename(archivePath),
  edition: {
    n: N, date: last.date, dateLong: longDate(last.date), dateShort: shortDate(last.date), day: last.day_of_series,
    regime: labelOf(last), trend: last.regime_tags?.composite_trend ?? '',
    tenure: last.hy_state?.published_tenure ?? null,
    weakest: weakest ? { name: weakest.name, bd: weakest.bd } : null,
    internalStatus: notes.internalStatus ?? `HY-1.0 ${last.hy_state?.mode ?? ''} · gate ${A.hy_gate ?? 'n/a'}`,
    views: { client: last.macro_view_client ?? '', internal: last.strategist_view ?? '' },
    scenarios,
    dims, drivers: notes.drivers ?? [],
  },
  archive: { n: N, first: eds[0].date },
  series, runs, groups,
  transmission: { window: T.window, nodes: T.nodes.map(n => n.name), keys: T.nodes.map(n => n.key), change: T.nodes.map(n => n.change), matrix },
  dates: eds.map(e => e.date),
  // Published dimension tags per edition (positioning tests resolve on tags, not on levels).
  releases,
  intraday,
  tagHistory: Object.fromEntries(Object.keys(dimsRaw).map(name => [name, eds.map(e => e.regime_tags?.dimensions?.[name]?.tag ?? null)])),
  regimeTints: instruments.regimeTints,
  dimensionLinks: instruments.dimensionLinks ?? {},
  pdfMeta,
};
fs.writeFileSync(rel('src', 'data', 'edition.generated.json'), JSON.stringify(out) + '\n');
console.log(`build-data: Edition ${N} (${last.date}) from ${path.basename(archivePath)} → src/data/edition.generated.json (${Object.keys(series).length} series, ${runs.length} regime runs, ${research.docs.length} briefs)`);
