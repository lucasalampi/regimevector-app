// EQ-1.0 equity-market decomposition: calibration read-outs and the session table.
// Values come only from the archive; the reference levels are the operator-supplied 2005–2025 calibration.
import { StyleSheet, Text, View } from 'react-native';
import { Kicker, Tap } from '@/components/ui';
import { DATES, rowByKey, SERIES, type Row } from '@/data';
import { corr, fmtValue, shortDate, type Window } from '@/lib/analytics';
import { useTerminal } from '@/lib/terminal';
import { alpha, C, font, MUTED, tabular } from '@/theme';

export const EQ_SUB = 'Factor structure (EQ-1.0)';
const KEYS = { z1: 'x_eq_z1', z2: 'x_eq_z2', z3: 'x_eq_z3', s1: 'x_eq_s1', ar1: 'x_eq_ar1' } as const;
const MINUS = '−';
const sgn = (v: number, dp = 2) => (v > 0 ? '+' : v < 0 ? MINUS : '') + Math.abs(v).toFixed(dp);

/** S&P 500 change from the previous archived edition, % (null when either close is missing). */
const spxChg = (i: number) => { const s = SERIES.spx; return i > 0 && s?.[i] != null && s?.[i - 1] != null ? (s[i]! / s[i - 1]! - 1) * 100 : null; };

/** Where a value sits against the reference levels: names of the levels it is above / below. */
function placement(row: Row, v: number) {
  const refs = [...(row.refs ?? [])].sort((a, b) => a.v - b.v);
  if (row.tails) {
    const [p95, p99] = row.tails, a = Math.abs(v);
    return a >= p99 ? `beyond p99 (|z| ${p99.toFixed(3)})` : a >= p95 ? `beyond p95 (|z| ${p95.toFixed(3)})` : `inside p95 (|z| < ${p95.toFixed(3)})`;
  }
  const below = refs.find(r => v < r.v), above = [...refs].reverse().find(r => v >= r.v);
  return [above ? `above ${above.label} (${fmtValue(above.v, row)})` : null, below ? `below ${below.label} (${fmtValue(below.v, row)})` : null].filter(Boolean).join(' · ');
}

export function Calibration({ row, w }: { row: Row; w: Window }) {
  const s = SERIES[row.k];
  let li = w.end; while (li > w.from && s[li] == null) li--;
  const v = s[li];
  if (v == null) return null;
  const obs: { i: number; v: number }[] = [];
  for (let i = w.from; i <= w.end; i++) if (s[i] != null) obs.push({ i, v: s[i]! });
  const t95 = row.tails ? obs.filter(o => Math.abs(o.v) >= row.tails![0]) : [];
  const t99 = row.tails ? obs.filter(o => Math.abs(o.v) >= row.tails![1]) : [];
  const dd = row.downDay ? obs.filter(o => { const c = spxChg(o.i); return c != null && c <= row.downDay!.spx; }) : [];
  return (
    <View style={{ gap: 8 }}>
      <Kicker>Calibration · 2005–2025</Kicker>
      <View style={st.box}>
        <Text style={[font(600, 13), { color: C.text }]}>
          {shortDate(DATES[li])}: {fmtValue(v, row)} <Text style={[font(400, 12.5), { color: MUTED }]}>{row.downDay ? (() => { const c = spxChg(li); return c != null && c <= row.downDay!.spx ? `S&P ${sgn(c)}%: ${v < row.downDay!.p10 ? 'below' : v < row.downDay!.p50 ? 'between' : 'above'} the down-day ${v < row.downDay!.p10 ? 'p10' : v < row.downDay!.p50 ? 'p10 and p50' : 'p50'}` : `S&P ${c == null ? 'n/a' : sgn(c) + '%'}: not a down day of ${Math.abs(row.downDay!.spx)}% or more, so the supplied calibration does not apply`; })() : placement(row, v)}</Text>
        </Text>
        {row.tails ? (
          <Text style={st.line}>
            {obs.length} archived session{obs.length > 1 ? 's' : ''} in view: {t95.length ? `${t95.length} beyond p95 (${t95.map(o => `${shortDate(DATES[o.i])} ${sgn(o.v)}`).join(', ')})${t99.length ? `, ${t99.length === t95.length ? (t95.length > 1 ? 'all' : 'also') : t99.length} beyond p99` : ''}` : 'none beyond p95'}.
          </Text>
        ) : null}
        {!row.tails && !row.downDay && row.refs?.length ? (() => {
          const lowest = [...row.refs].sort((a, b) => a.v - b.v)[0], highest = [...row.refs].sort((a, b) => b.v - a.v)[0];
          const lo = obs.filter(o => o.v < lowest.v), hi = obs.filter(o => o.v > highest.v);
          const mn = obs.reduce((m, o) => (o.v < m.v ? o : m)), mx = obs.reduce((m, o) => (o.v > m.v ? o : m));
          return (
            <Text style={st.line}>
              {obs.length} archived sessions in view, range {fmtValue(mn.v, row)} ({shortDate(DATES[mn.i])}) to {fmtValue(mx.v, row)} ({shortDate(DATES[mx.i])}).
              {lo.length ? ` ${lo.length} below ${lowest.label} (${lo.map(o => shortDate(DATES[o.i])).join(', ')}).` : ''}{hi.length ? ` ${hi.length} above ${highest.label} (${hi.map(o => shortDate(DATES[o.i])).join(', ')}).` : ''}
            </Text>
          );
        })() : null}
        {row.downDay ? (
          <Text style={st.line}>
            The supplied calibration covers S&P down days of {Math.abs(row.downDay.spx)}% or more only (p10 {row.downDay.p10}% · p50 {row.downDay.p50}%).{' '}
            {dd.length
              ? `${dd.length} such session${dd.length > 1 ? 's' : ''} in the archive: ${dd.map(o => `${shortDate(DATES[o.i])} (S&P ${sgn(spxChg(o.i)!)}%, ${fmtValue(o.v, row)}: ${o.v < row.downDay!.p10 ? 'below p10' : o.v < row.downDay!.p50 ? 'p10–p50' : 'above p50'})`).join('; ')}.`
              : 'No such session in the archived window.'} Other sessions are not judged against it.
          </Text>
        ) : null}
        {row.calib ? <Text style={[st.line, { color: C.n500 }]}>{row.calib} Operator-supplied; the archive publishes the values only.</Text> : null}
      </View>
    </View>
  );
}

/** One row per archived EQ-1.0 session: the market, tech-vs-defensives and energy factors, and breadth of the move. */
export function EqTable({ onOpen }: { onOpen: (key: string) => void }) {
  // Phones drop the variance-share column and the bars so the table fits the width.
  const wide = useTerminal();
  const W = wide ? 62 : 50;
  const r = { z1: rowByKey(KEYS.z1), z2: rowByKey(KEYS.z2), z3: rowByKey(KEYS.z3), s1: rowByKey(KEYS.s1), ar1: rowByKey(KEYS.ar1) };
  if (!r.z1 || !r.s1) return null;
  const idx = DATES.map((_, i) => i).filter(i => SERIES[KEYS.z1][i] != null);
  const pairs = idx.map(i => ({ z: SERIES[KEYS.z1][i]!, c: spxChg(i) })).filter((p): p is { z: number; c: number } => p.c != null);
  const rho = pairs.length >= 3 ? corr(pairs.map(p => p.z), pairs.map(p => p.c)) : null;
  const cell = (row: Row | undefined, v: number | null) => {
    if (!row || v == null) return <Text style={[st.td, { width: W }]}>—</Text>;
    const tail = row.tails && Math.abs(v) >= row.tails[1] ? 2 : row.tails && Math.abs(v) >= row.tails[0] ? 1 : 0;
    return (
      <View style={{ width: W, alignItems: 'flex-end' }}>
        <Text style={[st.td, tail ? { backgroundColor: alpha(C.gold, tail === 2 ? 0.45 : 0.2), paddingHorizontal: 4 } : null, { color: v > 0 ? C.up : v < 0 ? C.down : C.text }]}>{sgn(v)}</Text>
      </View>
    );
  };
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Kicker>Equity decomposition · EQ-1.0</Kicker>
        <Text style={st.meta}>{idx.length} sessions · {shortDate(DATES[idx[0]])} – {shortDate(DATES[idx[idx.length - 1]])}</Text>
      </View>
      <View style={{ borderTopWidth: 1, borderTopColor: C.text }}>
        <View style={[st.tr, { borderTopWidth: 0 }]}>
          <Text style={[st.th, { flex: 1 }]}>Session</Text>
          <Text style={[st.th, st.num, { width: W + 4 }]}>S&P</Text>
          {(['z1', 'z2', 'z3'] as const).map(k => (
            <Tap key={k} onPress={() => onOpen(KEYS[k])} style={{ width: W }} accessibilityLabel={`Open ${r[k]?.s}`}>
              <Text style={[st.th, st.num, { textDecorationLine: 'underline' }]}>{k === 'z1' ? 'Market' : k === 'z2' ? (wide ? 'Tech/def' : 'Tech') : 'Energy'}</Text>
            </Tap>
          ))}
          <Tap onPress={() => onOpen(KEYS.s1)} style={{ width: wide ? 92 : 46 }} accessibilityLabel={`Open ${r.s1.s}`}><Text style={[st.th, st.num, { textDecorationLine: 'underline' }]}>{wide ? 'Market share' : 'Share'}</Text></Tap>
          {wide ? <Tap onPress={() => onOpen(KEYS.ar1)} style={{ width: 62 }} accessibilityLabel={`Open ${r.ar1?.s}`}><Text style={[st.th, st.num, { textDecorationLine: 'underline' }]}>PC1 var.</Text></Tap> : null}
        </View>
        {[...idx].reverse().map(i => {
          const c = spxChg(i), s1 = SERIES[KEYS.s1][i];
          const down = r.s1!.downDay && c != null && c <= r.s1!.downDay.spx;
          return (
            <View key={i} style={st.tr}>
              <Text style={[font(500, 12), tabular, { flex: 1, minWidth: 44, color: C.text }]} numberOfLines={1}>{shortDate(DATES[i])}</Text>
              <Text style={[st.td, { width: W + 4, color: c == null ? MUTED : c > 0 ? C.up : C.down }]}>{c == null ? '—' : `${sgn(c)}%`}</Text>
              {cell(r.z1, SERIES[KEYS.z1][i])}{cell(r.z2, SERIES[KEYS.z2][i])}{cell(r.z3, SERIES[KEYS.z3][i])}
              <View style={{ width: wide ? 92 : 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
                {wide ? <View style={{ width: 36, height: 6, backgroundColor: C.a200 }}><View style={{ width: `${Math.max(0, Math.min(100, s1 ?? 0))}%`, height: 6, backgroundColor: C.a700 }} /></View> : null}
                <Text style={[st.td, down && s1 != null && s1 < r.s1!.downDay!.p10 ? { color: C.noticeInk } : null]}>{s1 == null ? '—' : `${Math.round(s1)}%`}</Text>
              </View>
              {wide ? <Text style={[st.td, { width: 62 }]}>{SERIES[KEYS.ar1][i] == null ? '—' : `${SERIES[KEYS.ar1][i]!.toFixed(1)}%`}</Text> : null}
            </View>
          );
        })}
      </View>
      <Text style={st.note}>
        z: the day’s move on each factor, standardized; gold marks |z| beyond the 2005–2025 p95, darker gold beyond p99. Market share: the share of the day’s sector movement explained by the market factor (low = narrow, rotational session). S&P d/d against the previous archived edition.
        {rho != null ? ` Observed in the archive, market-factor z against the S&P daily change: ρ ${sgn(rho)} (n ${pairs.length}); the supplied long-run figure is 0.877 against SPY.` : ''}
      </Text>
    </View>
  );
}

const st = StyleSheet.create({
  box: { gap: 6, padding: 12, backgroundColor: C.cream, borderLeftWidth: 3, borderLeftColor: C.gold },
  line: { ...font(400, 12, 1.45), color: C.n800 },
  meta: { ...font(600, 10), letterSpacing: 0.8, textTransform: 'uppercase', color: C.n500 },
  tr: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 34, paddingVertical: 5, borderTopWidth: 1, borderTopColor: C.divider },
  th: { ...font(600, 10), letterSpacing: 0.5, textTransform: 'uppercase', color: MUTED },
  td: { ...font(500, 12), color: C.text, textAlign: 'right', fontVariant: ['tabular-nums'] },
  num: { textAlign: 'right' },
  note: { ...font(400, 11, 1.45), color: C.n500 },
});
