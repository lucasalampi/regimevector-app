// Intraday watch: snapshots taken between daily closes (project/intraday). They sit beside the archived state and are never
// written into it: every panel here names the archived close it is read against and the time of the snapshot.
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ED, intradayQuote, LIVE_INTRADAY, type FlatRow, type IntradayCapture, type IntradayQuote, type Row } from '@/data';
import { fmtValue, shortDate } from '@/lib/analytics';
import { C, font, MUTED, tabular } from '@/theme';

const MINUS = '−';
export const sg = (x: number, d = 2) => (x >= 0 ? '+' : MINUS) + Math.abs(x).toFixed(d);
export const num = (x: number, d = 2) => (x < 0 ? MINUS : '') + Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export const tone = (x: number | null | undefined) => (x == null || x === 0 ? MUTED : x > 0 ? C.up : C.down);
export const openIntraday = (c?: Pick<IntradayCapture, 'id'>) => router.push({ pathname: '/intraday', params: c ? { id: c.id } : {} });
const dayOf = (c: Pick<IntradayCapture, 'date'>) => `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(c.date + 'T12:00:00Z').getUTCDay()]} ${shortDate(c.date)}`;
export const snapLabel = (c: Pick<IntradayCapture, 'date' | 'ts'>) => `${dayOf(c)} ${c.ts.eq} ET`;
/** The sentence every intraday surface carries. */
export const basisLine = (c: Pick<IntradayCapture, 'basis'>) =>
  `Archived state: ${c.basis.label}, Edition ${c.basis.edition} at the ${shortDate(c.basis.date)} close. Levels, charts, statistics, the regime and the weights stay as archived; intraday readings are not archived.`;

/** A snapshot reading in the source's own terms: main figure plus what it is measured against. */
export function quoteText(q: IntradayQuote, row?: Pick<Row, 'fmt' | 'dp'>): { main: string; sub: string; dir: number | null } {
  const ref = `vs ${ED.dateShort} close`;
  switch (q.basis) {
    case 'level': {
      const lvl = row && q.v != null ? fmtValue(q.v, row) : q.v != null ? num(q.v) : '';
      const bits = [q.pct != null ? `${sg(q.pct)}% ${ref}` : null, q.chgPts != null ? `${sg(q.chgPts)} pts ${ref}` : null,
        q.prev != null ? `prior ${num(q.prev)} on the same basis` : null, q.hi != null ? `high ${num(q.hi)}` : null,
        q.range ? `session ${num(q.range[0])}–${num(q.range[1])}` : null].filter(Boolean);
      return { main: (q.approx ? '≈ ' : '') + lvl, sub: bits.join(' · '), dir: q.pct ?? q.chgPts ?? (q.prev != null && q.v != null ? q.v - q.prev : null) };
    }
    case 'pct': return { main: `${sg(q.pct!)}%`, sub: ref, dir: q.pct! };
    case 'bp': return { main: `${sg(q.v!, 1)} bp`, sub: 'ETF-implied yield change', dir: q.v! };
    case 'pp': return { main: `${sg(q.v!)}${q.unit?.startsWith('%') ? '%' : ' pp'}`, sub: [q.unit, q.lo != null ? `session low ${sg(q.lo)}` : null].filter(Boolean).join(' · '), dir: q.v! };
    case 'vsusd': return { main: `${q.ccy} ${sg(q.pct!)}%`, sub: `vs USD (positive = ${q.ccy} stronger)`, dir: q.pct! };
    case 'proxy': return { main: `${q.proxy} ${sg(q.pct!)}%`, sub: 'ETF stand-in, not this instrument', dir: q.pct! };
    case 'release': return { main: q.text ?? '', sub: 'release after the archived close', dir: null };
  }
}

/** Terminal: one line under the ticker while a watch is live. */
export function IntradayStrip() {
  const c = LIVE_INTRADAY;
  if (!c) return null;
  return (
    <Pressable onPress={() => openIntraday(c)} accessibilityRole="link" accessibilityLabel={`Intraday watch ${snapLabel(c)}: ${c.title}. Open`}
      style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [st.strip, hovered && { backgroundColor: '#f8eed6' }]}>
      <View style={st.live}><Text style={st.liveText}>INTRADAY WATCH</Text></View>
      <Text style={[font(600, 12), tabular, { color: C.noticeInk }]} numberOfLines={1}>{snapLabel(c)}</Text>
      <Text style={[font(500, 12), { color: C.text, flexShrink: 1 }]} numberOfLines={1}>{c.short}</Text>
      <Text style={[font(400, 11.5), { color: C.noticeInk, flexShrink: 2 }]} numberOfLines={1}>
        Everything else on screen is archived at the {shortDate(c.basis.date)} close (Ed. {c.basis.edition}); the regime and weights are not revised.
      </Text>
      <View style={{ flex: 1, minWidth: 8 }} />
      <Text style={[font(600, 12), { color: C.a700 }]}>Open watch ›</Text>
    </Pressable>
  );
}

/** Today: the live watch in summary. */
export function IntradayCard() {
  const c = LIVE_INTRADAY;
  if (!c) return null;
  return (
    <Pressable onPress={() => openIntraday(c)} accessibilityRole="link"
      style={({ hovered, pressed }: { pressed: boolean; hovered?: boolean }) => [st.card, (hovered || pressed) && { backgroundColor: '#fbf1dc' }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <View style={st.live}><Text style={st.liveText}>INTRADAY WATCH</Text></View>
        <Text style={[font(600, 11.5), tabular, { color: C.noticeInk }]}>{snapLabel(c)} · not archived</Text>
      </View>
      <Text style={[font(700, 16, 1.25), { color: C.text }]}>{c.title}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 }}>
        {c.stats.map(x => (
          <View key={x.l} style={{ minWidth: 92 }}>
            <Text style={[font(600, 9.5), { letterSpacing: 0.6, textTransform: 'uppercase', color: C.n500 }]} numberOfLines={1}>{x.l}</Text>
            <Text style={[font(700, 15), tabular, { color: x.u === 'lvl' ? C.text : tone(x.v) }]}>{statText(x)}</Text>
          </View>
        ))}
      </View>
      <Text style={[font(400, 11.5, 1.45), { color: C.noticeInk }]}>{basisLine(c)}</Text>
      <Text style={[font(600, 12), { color: C.a700 }]}>Open intraday watch ›</Text>
    </Pressable>
  );
}
export const statText = (x: IntradayCapture['stats'][number]) => (x.u === 'lvl' ? x.v.toFixed(2) : x.u === 'bp' ? `${sg(x.v, 1)} bp` : `${sg(x.v)}${x.u === '%' ? '%' : ' pp'}`);

/** Drill-down: this instrument's snapshot reading, beside its archived value. */
export function IntradayQuotePanel({ row }: { row: FlatRow | Row }) {
  const c = LIVE_INTRADAY, q = intradayQuote(row.k);
  if (!c || !q) return null;
  const t = quoteText(q, row);
  return (
    <Pressable onPress={() => openIntraday(c)} accessibilityRole="link" accessibilityLabel={`Intraday snapshot ${snapLabel(c)}: ${t.main}. Not archived. Open watch`}
      style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [st.quote, hovered && { backgroundColor: '#fbf1dc' }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <View style={st.live}><Text style={st.liveText}>INTRADAY</Text></View>
        <Text style={[font(600, 11.5), tabular, { color: C.noticeInk }]}>{snapLabel(c)} · not archived</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
        <Text style={[font(700, q.basis === 'release' ? 14 : 20, 1.2), tabular, { color: q.basis === 'release' ? C.text : t.dir == null ? C.text : tone(t.dir), flexShrink: 1 }]}>{t.main}</Text>
        {t.sub ? <Text style={[font(400, 12), tabular, { color: MUTED, flexShrink: 1 }]}>{t.sub}</Text> : null}
      </View>
      <Text style={[font(400, 11, 1.45), { color: C.noticeInk }]}>
        {q.src}. The value above the chart, the chart and the statistics are the archived {shortDate(c.basis.date)} close (Edition {c.basis.edition}). Open the watch ›
      </Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  strip: { height: 32, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, backgroundColor: C.noticeBg, borderBottomWidth: 1, borderBottomColor: '#e7d6a8' },
  live: { backgroundColor: C.noticeInk, paddingHorizontal: 6, paddingVertical: 2 },
  liveText: { ...font(700, 9.5), letterSpacing: 0.9, color: '#fff' },
  card: { gap: 8, padding: 14, backgroundColor: C.noticeBg, borderWidth: 1, borderColor: '#e7d6a8', borderLeftWidth: 3, borderLeftColor: C.noticeInk },
  quote: { gap: 4, paddingVertical: 10, paddingHorizontal: 12, backgroundColor: C.noticeBg, borderWidth: 1, borderColor: '#e7d6a8', borderLeftWidth: 3, borderLeftColor: C.noticeInk },
});
