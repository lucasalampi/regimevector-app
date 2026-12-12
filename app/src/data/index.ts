import edition from './edition.generated.json';
import research from '../../content/research.json';
import events from '../../content/events.json';
import positioning from '../../content/positioning.json';
import dataGaps from '../../content/data-gaps.json';

export type Role = 'Client' | 'Internal';

export interface Row {
  s: string; k: string; v: number; val: string;
  /** Latest session move, formatted; null for step series and values not re-observed in the latest edition. */
  chg: string | null;
  fmt: string; dp: number;
  /** How the instrument moves: differences scaled into bp / pp / pt, or percent changes. */
  mode: 'diff' | 'pct'; scale: number; unit: 'bp' | 'pp' | 'pt' | '%' | 'σ' | 'k';
  /** daily sessions, monthly prints / policy decisions / irregular revisions (steps), or flow: the value is itself a daily return or spread. */
  freq: 'daily' | 'monthly' | 'weekly' | 'policy' | 'revised' | 'flow';
  /** First archive index with an observation. */
  from: number;
  sub: string | null; note: string | null; derived: boolean;
  /** ISO date of the last real observation when the latest edition carried it forward. */
  asof: string | null;
  /** ISO date the latest change is measured against, when that is not the previous edition. */
  chgRef?: string | null;
  /** Operator-supplied calibration: reference levels (display units), a one-line summary, |z| tail thresholds [p95, p99],
   *  and a band conditional on S&P down days (p10 / p50 when the S&P falls by `spx`% or more). */
  refs?: { v: number; label: string }[];
  calib?: string;
  tails?: [number, number];
  downDay?: { p10: number; p50: number; spx: number };
  /** Flow series whose daily values do not add up: window statistics use the mean, not the sum. */
  agg?: 'mean';
}
export interface Group { id: string; name: string; rows: Row[] }
export interface Dim { name: string; tag: string; level: string; bd: number; data: string }
export interface Doc {
  id: string; kind: DocKind; title: string; code: string; date: string; pages: string; file: string;
  daily?: boolean; internal?: boolean;
  /** Mid-day orientation note: offered only on its own publication day. */
  midday?: boolean;
}
export type DocKind = 'Daily' | 'Events' | 'Executive' | 'Special';
export interface Issuer { tk: string; co: string; ed: string; status: string; doc?: string; last?: string; lastDate?: string }
export interface Alert {
  id: string; type: 'Event' | 'Policy' | 'Geo' | 'Data'; theme: string;
  /** ISO date of the event. */
  date: string;
  t: string; b: string; internal?: boolean;
  /** Instrument keys shown as live chips. */
  links?: string[];
  /** Intraday watch id: the item reports a snapshot between closes, not an archived edition. */
  intraday?: string;
}
export interface Theme { id: string; name: string; short: string; color: string; key?: string; internal?: boolean }

export const ED = edition.edition as {
  n: number; date: string; dateLong: string; dateShort: string; day: number; regime: string; trend: string;
  tenure: number | null; weakest: { name: string; bd: number } | null; internalStatus: string;
  views: { client: string; internal: string };
  scenarios: { matrix: string | null; revision: string | null; since: string | null; caption: string; cells: { key: string; name: string; v: number; chg: number }[] };
  dims: Dim[]; drivers: { t: string; b: string }[];
};
export const ARCHIVE = edition.archive;
/** Per-edition values; null before an instrument's first observation. */
export const SERIES = edition.series as Record<string, (number | null)[]>;
export const DATES = (edition as unknown as { dates: string[] }).dates;
export const GROUPS = edition.groups as Group[];
export const TRANSMISSION = edition.transmission as { window: number; nodes: string[]; keys: string[]; change: ('pct' | 'diff')[]; matrix: number[][] };

const TINTS = edition.regimeTints as unknown as Record<string, [string, string]>;
export interface RegimeRun { from: number; to: number; name: string; tint: string; solid: string }
export const REGIMES: RegimeRun[] = (edition.runs as [number, string][]).map(([from, name], i, all) => {
  const [tint, solid] = TINTS[name] ?? ['#eef2f6', '#7a8fa3'];
  return { from, to: (all[i + 1] ?? [ARCHIVE.n])[0], name, tint, solid };
});

export const PROGRAMMES = research.programmes as Record<DocKind, string>;
export const DOCS = research.docs as Doc[];
export const LATEST_IDS = research.latest;
export const ISSUERS = research.issuers as Issuer[];
export interface GapItem { id: string; t: string; b: string; links: string[]; severity: 'high' | 'medium' | 'low' }
/** Data-gap checks per edition (written by build-data), shown to Internal under Desk ops. */
export const DATA_GAPS = (dataGaps as unknown as { editions: Record<string, { edition: number; instruments: number; items: GapItem[] }> }).editions;
const SEV: Record<GapItem['severity'], string> = { high: 'Action', medium: 'Watch', low: 'Note' };
const gapAlerts: Alert[] = Object.entries(DATA_GAPS).flatMap(([date, e]) => e.items.map(g => ({
  id: `gap-${date}-${g.id}`, type: 'Data' as const, theme: 'ops', date, internal: true,
  t: `Data gap · ${SEV[g.severity]}: ${g.t}`, b: g.b, links: g.links,
})));
export const ALERTS: Alert[] = [...(events.alerts as Alert[]), ...gapAlerts];
export const THEMES = (events as unknown as { themes: Theme[] }).themes;
export interface PosTest {
  id: string; name: string; kind: 'level' | 'tag' | 'event'; key: string; rule: string; hypothesis: string; counter: string;
  /** event tests: the dated decision, the outcomes that confirm / falsify, and the outcome once the operator records it
   *  (with its public source). The archive does not decide these; nothing is inferred from prices. */
  /** tag / level tests: judged on the closing edition only (the first dated on or after `resolves`), not on every edition. */
  endpoint?: boolean;
  event?: string; decides?: string; confirms?: string[]; falsifies?: string[]; outcome?: string | null; outcomeSource?: string;
  /** level tests: pass while the series stays above this line */
  above?: number;
  /** tag tests: the dimension read, and the tags that pass / fail */
  dim?: string; passTags?: string[]; failTags?: string[];
  /** context for the live cushion: a level line (structure, % vs 200-day) or a price edge (supply, $) */
  line?: number; edge?: number;
}
export const POSITIONING = positioning as unknown as {
  book: string; status: string; weekEnding: string; weekIso: string; days: string; briefDoc: string; sidecarDoc: string;
  headline: string; view: string;
  prior: { weekEnding: string; summary: string; note: string; legs: { name: string; outcome: 'Confirmed' | 'Falsified' | 'Unresolved'; b: string }[] };
  resolves: string; tests: PosTest[]; reserve: string; notHeld: { t: string; b: string }[]; watch: string[];
  internal: { stateRange: string; stateRows: { dim: string; from: string; to: string; read: string }[]; commodity: string; sizing: string };
};
/** Published dimension tag per edition. */
export interface Release { key: string; label: string; fmt: string; dp: number; v: number | string; date: string; n: number; ctx: string | null }
export const RELEASES = ((edition as unknown as { releases?: Release[] }).releases ?? []) as Release[];
export const TAG_HISTORY = (edition as unknown as { tagHistory: Record<string, (string | null)[]> }).tagHistory ?? {};

/** Regime dimension → instrument key it reads (navigation between Markets and Drill-down). */
export const DIM_LINKS = (edition as unknown as { dimensionLinks: Record<string, string> }).dimensionLinks ?? {};

export const ALL_ROWS = GROUPS.flatMap(g => g.rows.map(r => ({ ...r, gk: g.id, group: g.name })));
export type FlatRow = (typeof ALL_ROWS)[number];
export const rowByKey = (k: string) => ALL_ROWS.find(r => r.k === k);

/** Issuers whose edition is internal stay hidden from Client. */
export const visibleIssuers = (role: Role) => ISSUERS.filter(i => role === 'Internal' || !(i.doc && DOCS.find(d => d.id === i.doc)?.internal));
export const visibleDocs = (role: Role) => DOCS.filter(d => role === 'Internal' || !d.internal);
export const visibleThemes = (role: Role) => THEMES.filter(t => role === 'Internal' || !t.internal);
export const visibleAlerts = (role: Role) => ALERTS.filter(a => role === 'Internal' || !a.internal);
export const docById = (id: string) => DOCS.find(d => d.id === id);
const PDF_META = (edition as unknown as { pdfMeta: Record<string, { pages: number; aspects: number[] }> }).pdfMeta ?? {};
/** Build-time page count and page shapes for a PDF edition. */
export const pdfMeta = (d: Pick<Doc, 'file'>) => PDF_META[d.file];
export const docFormat = (d: Doc) => (/\.pdf$/i.test(d.file) ? 'pdf' : /\.html?$/i.test(d.file) ? 'html' : 'other');

// ---------- intraday watch (extra archive type: snapshots between daily closes) ----------
export interface IntradayQuote {
  key: string;
  /** level: a level at the snapshot · pct: session % change · bp: ETF-implied yield change · pp: spread or distance in the source's units ·
   *  vsusd: currency vs USD, % (positive = stronger than USD) · proxy: an ETF stand-in's % change · release: a data release (text). */
  basis: 'level' | 'pct' | 'bp' | 'pp' | 'vsusd' | 'proxy' | 'release';
  v?: number; pct?: number; prev?: number; chgPts?: number; hi?: number; lo?: number; range?: [number, number];
  unit?: string; ccy?: string; proxy?: string; text?: string; approx?: boolean; src: string;
}
export interface ShadowDim { name: string; atag: string; abd: number; acol: string; tag: string; col: string; bd: number | null; note: string; flip: boolean }
export interface Gauge { name: string; unit: string; prev: number; now: number; edges: number[]; min: number; max: number; labels: string[] }
export interface Checkpoint { leg: string; intraday: string; canonical: string; test: string; at: string; why: string; key?: string; rule?: { gte?: number; lt?: number }; ruleNote?: string; close: number | null; pass: boolean | null }
export interface IntradayCapture {
  id: string; date: string; kind: string; status: 'live' | 'closed' | 'superseded'; mark: string; title: string; short: string; sub: string; dayLabel: string;
  ts: { eq: string; fx: string; idx_eu: string; idx_jp: string }; tsNote: string;
  basis: { edition: number; date: string; day: number; label: string; tenure: number; weights: Record<string, number>; robustness: string; transmission: string };
  view: { text: string; approved: string; note: string };
  stats: { l: string; v: number; u: '%' | 'pp' | 'bp' | 'lvl'; s: string }[];
  snapshot: { spx: number; spx_prev: number; spx_hi: number; spx_lo: number; vix: number; vix_prev: number; vix_hi: number; dma: number; derived: Record<string, number | null> };
  shadow: ShadowDim[]; shadowNote: string; shadowFoot: string; gauges: Gauge[];
  drivers: { t: string; b: string }[];
  transmission: { ch: string; state: string; b: string }[];
  fxVsUsd: [string, number][];
  groups: Record<string, [string, number][]>;
  hist: [string, number][];
  regional: { region: string; local: string; lchg: number | null; proxy: string; pchg: string; read: string }[];
  megacaps: [string, number, number][]; rangePos: [string, number][]; breadthRead: string;
  rates: { etf: { etf: string; px: number; dur: number; dy: number; key: string }[]; par: { t: string; nom: [number, number]; real: [number, number]; be: [number, number]; beBp: number; key: string }[]; parNote: string; read: string };
  underpriced: string; otherSide: { t: string; b: string }[];
  timeline: [string, string, string][];
  checkpoints: Checkpoint[];
  /** archive: the value in the archive the capture was read against; now: the same date in the current archive (later revisions). */
  alignment: { leg: string; key: string; note: number; eodhd: number; disp: string; archive: number | null; now?: number | null; ok: boolean }[];
  findings: [string, string, string][];
  sources: { t: string; url: string }[]; sourceNote: string; governance: string;
  quotes: IntradayQuote[]; doc: string; files: { name: string; sha256: string; role: string }[];
  checks: { t: string; ok: boolean; b: string; note?: boolean }[];
  file: string; closeEdition: number | null;
}
/** Intraday captures, newest first. Never part of SERIES, the regime or the weights. */
export const INTRADAY = ((edition as unknown as { intraday?: IntradayCapture[] }).intraday ?? []) as IntradayCapture[];
/** The capture taken after the latest archived close, if any: shown beside the archived state until the next edition. */
/** The edition export (scripts/export-edition.mjs) sets this flag: an archived edition's pages carry no intraday overlay. */
const EXPORTING = (() => { try { return typeof localStorage !== 'undefined' && localStorage.getItem('rv-export') === '1'; } catch { return false; } })();
export const LIVE_INTRADAY = EXPORTING ? undefined : INTRADAY.find(c => c.status === 'live');
// One feed item per capture, on its own day.
ALERTS.push(...(EXPORTING ? [] : INTRADAY).map(c => ({
  id: `intraday-${c.id}`, type: 'Event' as const, theme: 'equity', date: c.date, intraday: c.id,
  t: `Intraday watch, ${c.ts.eq} ET: ${c.short}`,
  b: `${c.drivers.map(d => d.t).join('; ')}. Snapshot only, read against the archived ${+c.basis.date.slice(8)} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+c.basis.date.slice(5, 7) - 1]} close (Edition ${c.basis.edition}); the regime and weights are not revised.`,
})));
export const intradayById = (id?: string) => (id ? INTRADAY.find(c => c.id === id) : undefined) ?? LIVE_INTRADAY ?? INTRADAY[0];
/** The live capture's snapshot reading for an instrument. */
export const intradayQuote = (key: string) => LIVE_INTRADAY?.quotes.find(q => q.key === key);

const MONTH: Record<string, string> = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
/** "24 Nov 2026" → "2026-11-24". */
export const docIso = (d: Pick<Doc, 'date'>) => {
  const [day, mon, year] = d.date.split(' ');
  return `${year}-${MONTH[mon] ?? '01'}-${day.padStart(2, '0')}`;
};
/** Mid-day notes are offered only on the day they were published (the latest edition's day, or the live intraday watch's day). */
const middayDay = (d: Doc) => docIso(d) === ED.date || (!!LIVE_INTRADAY && docIso(d) === LIVE_INTRADAY.date);
export const isCurrent = (d: Doc) => !d.midday || middayDay(d);
/** The current mid-day note: the live intraday watch's note first, else one for the edition's day. */
export const todaysMidday = (role: Role) => {
  const xs = visibleDocs(role).filter(d => d.midday && middayDay(d));
  return xs.find(d => LIVE_INTRADAY && docIso(d) === LIVE_INTRADAY.date) ?? xs[0];
};
/** The daily brief for the current edition: the internal operating-state brief for Internal, the client brief otherwise. */
export const todaysBrief = (role: Role) => {
  const today = visibleDocs(role).filter(d => d.kind === 'Daily' && docIso(d) === ED.date);
  return (role === 'Internal' ? today.find(d => d.internal) : undefined) ?? today.find(d => !d.internal) ?? today[0];
};
/** Research published on the current edition's day (not daily briefs, not mid-day notes). */
export const todaysResearch = (role: Role) => visibleDocs(role).filter(d => !d.midday && d.kind !== 'Daily' && docIso(d) === ED.date);
/** Today's "Latest research": content order, same-day rule for mid-day notes, first three. */
export const latestDocs = (role: Role) => LATEST_IDS.map(id => visibleDocs(role).find(d => d.id === id)).filter((d): d is Doc => !!d && isCurrent(d)).slice(0, 3);
