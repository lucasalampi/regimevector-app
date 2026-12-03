// Single-release readings: macro fields the archive recorded on one edition only (release-day snapshots).
// They have no history to chart, so Macro › Activity lists them with the date they were recorded.
import { StyleSheet, Text, View } from 'react-native';
import { Kicker } from '@/components/ui';
import { RELEASES, type Release } from '@/data';
import { shortDate } from '@/lib/analytics';
import { useTerminal } from '@/lib/terminal';
import { C, font, MUTED } from '@/theme';

export const ACTIVITY_SUB = 'Activity';
const MINUS = '−';

function fmt(r: Release): string {
  if (r.fmt === 'note' || typeof r.v === 'string') return String(r.v);
  const a = Math.abs(r.v).toLocaleString('en-US', { minimumFractionDigits: r.dp, maximumFractionDigits: r.dp });
  const sign = r.v < 0 ? MINUS : '';
  const plus = r.v > 0 ? '+' : sign;
  switch (r.fmt) {
    case 'pct': return sign + a + '%';
    case 'pctchg': return plus + a + '%';
    case 'k': return sign + a + 'k';
    case 'kchg': return plus + a + 'k';
    case 'm': return sign + a + 'M';
    case 'usdbn': return sign + '$' + a + 'bn';
    default: return sign + a;
  }
}

export function ReleaseLog() {
  const wide = useTerminal();
  if (!RELEASES.length) return null;
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Kicker>Single-release readings</Kicker>
        <Text style={st.meta}>{RELEASES.length} in the archive</Text>
      </View>
      <View>
        {RELEASES.map(r => (
          <View key={r.key} style={[st.tr, !wide && { flexWrap: 'wrap' }]}>
            <Text style={[st.date, { width: 46 }]}>{shortDate(r.date)}</Text>
            <View style={{ flex: 1, minWidth: wide ? 0 : 180 }}>
              <Text style={st.label}>{r.label}</Text>
              {r.ctx ? <Text style={st.ctx}>{r.ctx}</Text> : null}
            </View>
            {r.fmt === 'note' ? null : <Text style={[st.val, typeof r.v === 'string' ? { maxWidth: wide ? 240 : 150, textAlign: 'right' } : null]}>{fmt(r)}</Text>}
          </View>
        ))}
      </View>
      <Text style={st.note}>Recorded on one edition each, the day of the release; the archive does not carry them, so they have no series to chart. Context restates the archive's notes for that edition.</Text>
    </View>
  );
}

const st = StyleSheet.create({
  meta: { ...font(600, 10), letterSpacing: 0.8, textTransform: 'uppercase', color: C.n500 },
  tr: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 7, borderTopWidth: 1, borderTopColor: C.divider },
  date: { ...font(500, 11), color: MUTED, fontVariant: ['tabular-nums'], paddingTop: 1 },
  label: { ...font(500, 12.5), color: C.text },
  ctx: { ...font(400, 11, 1.4), color: C.n500, marginTop: 1 },
  val: { ...font(600, 12.5), color: C.text, fontVariant: ['tabular-nums'] },
  note: { ...font(400, 11, 1.45), color: C.n500 },
});
