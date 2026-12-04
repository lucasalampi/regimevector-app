// Intraday watch: an event snapshot between daily closes, read against the archived state it names.
// Nothing here feeds the archive, the classification, the weights or any chart elsewhere in the app.
import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { openDoc } from '@/components/edition';
import { basisLine, num, sg, snapLabel, statText, tone } from '@/components/Intraday';
import { Kicker, ProgrammeBar, Screen, Seg, Tap } from '@/components/ui';
import { DATES, DOCS, ED, intradayById, INTRADAY, rowByKey, SERIES, type Gauge, type IntradayCapture } from '@/data';
import { shortDate } from '@/lib/analytics';
import { useTerminal } from '@/lib/terminal';
import { useApp } from '@/store';
import { C, font, LEVEL_TINT, MUTED, tabular } from '@/theme';

const TINT: Record<string, [string, string]> = { r: LEVEL_TINT.RED, a: LEVEL_TINT.AMBER, g: LEVEL_TINT.GREEN };
const openKey = (k?: string) => { const r = k ? rowByKey(k) : undefined; if (r) router.push({ pathname: '/asset', params: { group: r.gk, sym: r.s } }); };

function Section({ title, note, children, pad = 14 }: { title: string; note?: string; children: ReactNode; pad?: number }) {
  return (
    <View>
      <ProgrammeBar label={title} note={note} />
      <View style={{ backgroundColor: '#fff', borderWidth: 1, borderTopWidth: 0, borderColor: C.divider, padding: pad, gap: 10 }}>{children}</View>
    </View>
  );
}
const P = ({ children, muted, size = 13 }: { children: ReactNode; muted?: boolean; size?: number }) => (
  <Text style={[font(400, size, 1.55), tabular, { color: muted ? MUTED : C.text }]}>{children}</Text>
);

/** Two columns on a computer, stacked on a phone. */
function Cols({ children, min = 380 }: { children: ReactNode; min?: number }) {
  const wide = useTerminal();
  return <View style={{ flexDirection: wide ? 'row' : 'column', gap: 22, flexWrap: 'wrap' }}>{wide ? (Array.isArray(children) ? children : [children]).map((ch, i) => <View key={i} style={{ flex: 1, minWidth: min }}>{ch}</View>) : children}</View>;
}

function Table({ head, rows, widths, align }: { head: string[]; rows: ReactNode[][]; widths?: (number | undefined)[]; align?: ('left' | 'right')[] }) {
  const cell = (i: number) => (widths?.[i] ? { width: widths[i] } : { flex: 1, minWidth: 0 });
  const wide = useTerminal();
  const body = (
    <View style={wide ? null : { width: Math.max(560, head.length * 130) }}>
      <View style={{ flexDirection: 'row', gap: 10, backgroundColor: C.navyMid, paddingVertical: 6, paddingHorizontal: 8 }}>
        {head.map((h, i) => <Text key={h} style={[font(600, 10), cell(i), { letterSpacing: 0.6, textTransform: 'uppercase', color: '#fff', textAlign: align?.[i] ?? 'left' }]}>{h}</Text>)}
      </View>
      {rows.map((r, ri) => (
        <View key={ri} style={{ flexDirection: 'row', gap: 10, paddingVertical: 7, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: C.a100, backgroundColor: ri % 2 ? '#fff' : '#f3f5f7' }}>
          {r.map((x, i) => (
            <View key={i} style={cell(i)}>
              {typeof x === 'string' || typeof x === 'number' ? <Text style={[font(400, 12.5, 1.4), tabular, { color: C.text, textAlign: align?.[i] ?? 'left' }]}>{x}</Text> : x}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
  // On a phone the table keeps its column widths and scrolls sideways.
  return wide ? body : <ScrollView horizontal showsHorizontalScrollIndicator>{body}</ScrollView>;
}

function Pill({ kind, label }: { kind: 'ok' | 'no' | 'amb'; label: string }) {
  const [bg, ink] = kind === 'ok' ? LEVEL_TINT.GREEN : kind === 'no' ? LEVEL_TINT.RED : LEVEL_TINT.AMBER;
  return <Text style={[font(600, 10.5), { alignSelf: 'flex-start', backgroundColor: bg, color: ink, paddingHorizontal: 6, paddingVertical: 2 }]}>{label}</Text>;
}

/** Horizontal bars around zero (session change, %). */
function Bars({ rows, dp = 2, unit = '' }: { rows: [string, number][]; dp?: number; unit?: string }) {
  const sorted = [...rows].sort((a, b) => b[1] - a[1]);
  const lo = Math.min(0, ...sorted.map(r => r[1])), hi = Math.max(0, ...sorted.map(r => r[1])), span = hi - lo || 1;
  return (
    <View style={{ gap: 3 }}>
      {sorted.map(([n, v]) => (
        <View key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 22 }}>
          <Text style={[font(500, 12), { width: 138, color: C.text, textAlign: 'right' }]} numberOfLines={1}>{n}</Text>
          <View style={{ flex: 1, height: 14, flexDirection: 'row' }}>
            <View style={{ width: `${((Math.min(0, v) - lo) / span) * 100}%` }} />
            <View style={{ width: `${(Math.abs(v) / span) * 100}%`, minWidth: 1, backgroundColor: v >= 0 ? C.up : C.down }} />
          </View>
          <Text style={[font(600, 12), tabular, { width: 58, color: C.text }]}>{sg(v, dp)}{unit}</Text>
        </View>
      ))}
    </View>
  );
}

function GaugeView({ G }: { G: Gauge }) {
  const [w, setW] = useState(0);
  const H = 80, L = 12, R = Math.max(L + 10, w - 12);
  const x = (v: number) => L + ((Math.min(Math.max(v, G.min), G.max) - G.min) / (G.max - G.min)) * (R - L);
  const bounds = [G.min, ...G.edges, G.max];
  return (
    <View style={{ gap: 2 }} onLayout={e => setW(e.nativeEvent.layout.width)}>
      <Text style={[font(600, 13), { color: C.text }]}>{G.name}</Text>
      <Text style={[font(400, 12), tabular, { color: MUTED }]}>{G.unit}: {G.prev} → <Text style={{ fontFamily: 'Inter_700Bold', color: C.text }}>{G.now}</Text></Text>
      {w ? (
        <Svg width={w} height={H} accessibilityLabel={`${G.name}: ${G.prev} at the archived close, ${G.now} at the snapshot`}>
          <Rect x={L} y={32} width={R - L} height={8} rx={4} fill={C.a100} />
          {bounds.slice(0, -1).map((b, i) => {
            if (!G.labels[i]) return null;
            // Keep the outermost label inside the plot: anchor it to the right edge when it would run past.
            const cx = (x(b) + x(bounds[i + 1])) / 2, tooFar = cx + G.labels[i].length * 3.2 > R;
            return <SvgText fontFamily="Inter_400Regular" key={i} x={tooFar ? R : cx} y={58} fontSize={10.5} fill={MUTED} textAnchor={tooFar ? 'end' : 'middle'}>{G.labels[i]}</SvgText>;
          })}
          {G.edges.map(e => [<Line key={'l' + e} x1={x(e)} x2={x(e)} y1={26} y2={46} stroke={C.gold} strokeWidth={2} />,
            <SvgText fontFamily="Inter_400Regular" key={'t' + e} x={x(e)} y={73} fontSize={10} fill={MUTED} textAnchor="middle">{e}</SvgText>])}
          <Line x1={x(G.prev)} x2={x(G.now)} y1={36} y2={36} stroke={C.navyMid} strokeWidth={3} />
          <Circle cx={x(G.prev)} cy={36} r={6} fill="#fff" stroke={C.text} strokeWidth={1.6} />
          <Circle cx={x(G.now)} cy={36} r={7} fill={C.navyMid} stroke="#fff" strokeWidth={1.5} />
          <SvgText fontFamily="Inter_600SemiBold" x={x(G.now)} y={18} fontSize={11} fill={C.text} textAnchor="middle">{G.now}</SvgText>
        </Svg>
      ) : <View style={{ height: H }} />}
    </View>
  );
}

/** S&P 500 closes from the ARCHIVE (not the capture), with the snapshot as a dashed step after the last close. */
function SpxPath({ c }: { c: IntradayCapture }) {
  const [w, setW] = useState(0);
  const from = `${c.basis.date.slice(0, 4)}-${c.hist[0]?.[0] ?? c.basis.date.slice(5)}`;
  const i0 = Math.max(0, DATES.findIndex(d => d >= from)), i1 = DATES.indexOf(c.basis.date);
  const pts = (SERIES.spx ?? []).slice(i0, i1 + 1).map((v, j) => ({ d: DATES[i0 + j], v: v as number })).filter(p => p.v != null);
  const s = c.snapshot, edge = s.dma * 0.98;
  // Once that day is archived, its close is drawn beside the snapshot.
  const close = c.closeEdition ? (SERIES.spx?.[c.closeEdition - 1] ?? null) : null;
  const H = 230, L = 52, T = 14, B = 196, R = Math.max(L + 40, w - 70);
  const ys = [...pts.map(p => p.v), s.spx, s.spx_lo, s.dma, edge, ...(close != null ? [close] : [])];
  const lo = Math.min(...ys) - 40, hi = Math.max(...ys) + 40, n = pts.length;
  const x = (i: number) => L + (i / n) * (R - L), y = (v: number) => T + ((hi - v) / (hi - lo)) * (B - T);
  const ticks = [6800, 7000, 7200, 7400, 7600, 7800].filter(v => v > lo && v < hi);
  return (
    <View onLayout={e => setW(e.nativeEvent.layout.width)}>
      {w && n ? (
        <Svg width={w} height={H} accessibilityLabel={`S&P 500 archived closes ${shortDate(pts[0].d)} to ${shortDate(c.basis.date)}, then the ${c.ts.eq} ET snapshot ${num(s.spx)}`}>
          {ticks.map(v => [<Line key={'g' + v} x1={L} x2={R} y1={y(v)} y2={y(v)} stroke={C.divider} />,
            <SvgText fontFamily="Inter_400Regular" key={'t' + v} x={L - 6} y={y(v) + 4} fontSize={10.5} fill={MUTED} textAnchor="end">{v.toLocaleString('en-US')}</SvgText>])}
          <Line x1={L} x2={R + 30} y1={y(s.dma)} y2={y(s.dma)} stroke={C.n500} strokeDasharray="5 4" />
          <SvgText fontFamily="Inter_400Regular" x={L + 4} y={y(s.dma) - 5} fontSize={10.5} fill={MUTED}>200-day {num(s.dma, 0)} (archived)</SvgText>
          <Line x1={L} x2={R + 30} y1={y(edge)} y2={y(edge)} stroke={C.gold} strokeWidth={1.5} />
          <SvgText fontFamily="Inter_400Regular" x={L + 4} y={y(edge) + 14} fontSize={10.5} fill={MUTED}>−2% line {num(edge, 0)}</SvgText>
          <Polyline points={pts.map((p, i) => `${x(i)},${y(p.v)}`).join(' ')} fill="none" stroke={C.navyMid} strokeWidth={2} />
          <Line x1={x(n - 1)} y1={y(pts[n - 1].v)} x2={x(n)} y2={y(s.spx)} stroke={C.down} strokeWidth={2} strokeDasharray="4 3" />
          <Line x1={x(n)} x2={x(n)} y1={y(s.spx_hi)} y2={y(s.spx_lo)} stroke={C.down} strokeWidth={1} opacity={0.6} />
          <Circle cx={x(n)} cy={y(s.spx)} r={4.5} fill={C.down} />
          <SvgText fontFamily="Inter_600SemiBold" x={x(n) + 8} y={y(s.spx) + 4} fontSize={11} fill={C.down}>{c.ts.eq} {num(s.spx, 0)}</SvgText>
          {[0, Math.floor(n / 3), Math.floor((2 * n) / 3)].map(i => <SvgText fontFamily="Inter_400Regular" key={i} x={x(i)} y={B + 18} fontSize={10.5} fill={MUTED} textAnchor="middle">{shortDate(pts[i].d)}</SvgText>)}
          <SvgText fontFamily="Inter_400Regular" x={x(n)} y={B + 18} fontSize={10.5} fill={C.down} textAnchor="middle">{shortDate(c.date)}</SvgText>
          {close != null ? [<Circle key="c" cx={x(n)} cy={y(close)} r={5} fill="#fff" stroke={C.navyMid} strokeWidth={2} />,
            <SvgText key="ct" fontFamily="Inter_600SemiBold" x={x(n) + 8} y={y(close) + (close < s.spx ? 14 : -6)} fontSize={11} fill={C.navyMid}>close {num(close, 0)}</SvgText>] : null}
        </Svg>
      ) : <View style={{ height: H }} />}
    </View>
  );
}

export default function IntradayScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const c = intradayById(id);
  const role = useApp(s => s.role), internal = role === 'Internal';
  const wide = useTerminal();
  const [mode, setMode] = useState<'Archived close' | 'Shadow replay'>('Shadow replay');
  const [sel, setSel] = useState('Policy Stance');
  const [grp, setGrp] = useState<string | null>(null);
  if (!c) return <Screen><P muted>No intraday watch is on record.</P></Screen>;

  const live = c.status === 'live';
  const groups = Object.keys(c.groups), g = grp && c.groups[grp] ? grp : groups[0];
  const d = c.shadow.find(x => x.name === sel) ?? c.shadow[0];
  const doc = DOCS.find(x => x.file === c.doc);
  const pathCheck = c.checks.find(x => x.t === 'S&P path closes');
  const parCheck = c.checks.find(x => x.t === 'Par curve (nominal)');
  const statusText = live ? `Live: taken after the ${shortDate(c.basis.date)} close; the next daily edition supersedes it.`
    : c.status === 'closed' ? `Closed: the ${shortDate(c.date)} close is archived (Edition ${c.closeEdition}); checkpoints below read the archived close.`
    : `Superseded: taken against Edition ${c.basis.edition}; the archive has moved on.`;

  return (
    <Screen maxWidth={1180} gap={18}>
      {/* Governance mark and the archive basis, first and unmissable */}
      <View style={{ backgroundColor: C.noticeBg, borderWidth: 1, borderColor: '#e7d6a8', paddingVertical: 7, paddingHorizontal: 12 }}>
        <Text style={[font(600, 10.5, 1.4), { letterSpacing: 0.6, textTransform: 'uppercase', color: C.noticeInk, textAlign: 'center' }]}>{c.mark}</Text>
      </View>

      <View style={{ backgroundColor: C.navy, borderTopWidth: 2, borderTopColor: C.gold, padding: 18, gap: 12, flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'flex-end' : 'stretch' }}>
        <View style={{ flex: wide ? 1 : undefined, gap: 6 }}>
          <Text style={[font(700, 10.5), { letterSpacing: 1.4, color: C.gold, textTransform: 'uppercase' }]}>RegimeVector · {c.kind} · intraday watch</Text>
          <Text style={[font(700, wide ? 26 : 21, 1.2), { color: '#fff', letterSpacing: -0.3 }]}>{c.title}</Text>
          <Text style={[font(400, 12, 1.45), { color: '#dfe6ee' }]}>{c.sub}</Text>
        </View>
        <View style={{ borderLeftWidth: wide ? 1 : 0, borderLeftColor: C.navyLine, paddingLeft: wide ? 16 : 0, gap: 2 }}>
          <Text style={[font(600, 12), tabular, { color: '#fff' }]}>{snapLabel(c)} · {c.dayLabel}</Text>
          <Text style={[font(400, 11.5, 1.5), tabular, { color: C.navyInk }]}>{c.tsNote}</Text>
          <Text style={[font(400, 11.5), tabular, { color: C.navyInk }]}>Archive n={c.basis.edition} · last edition {shortDate(c.basis.date)} (Day {c.basis.day})</Text>
        </View>
      </View>

      <View style={{ borderLeftWidth: 3, borderLeftColor: C.noticeInk, backgroundColor: '#fff', borderWidth: 1, borderColor: C.divider, padding: 12, gap: 4 }}>
        <Kicker color={C.noticeInk}>Archive basis</Kicker>
        <Text style={[font(600, 14, 1.4), { color: C.text }]}>{c.basis.label} · tenure {c.basis.tenure} · weights {Object.values(c.basis.weights).map(v => Math.round(v * 100)).join(' / ')} · transmission {c.basis.transmission}</Text>
        <P muted size={12}>{basisLine(c)} {statusText}</P>
        {c.basis.edition !== ED.n ? <P muted size={12}>The terminal now shows Edition {ED.n} ({ED.dateShort}).</P> : null}
      </View>

      {/* Key stats */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', borderWidth: 1, borderColor: C.divider, backgroundColor: '#fff' }}>
        {c.stats.map(x => (
          <View key={x.l} style={{ flexGrow: 1, flexBasis: wide ? 0 : '45%', padding: 12, borderRightWidth: 1, borderBottomWidth: wide ? 0 : 1, borderColor: C.divider, minWidth: 0 }}>
            <Text style={[font(600, 9.5), { letterSpacing: 0.6, textTransform: 'uppercase', color: C.n500 }]}>{x.l}</Text>
            <Text style={[font(700, 22, 1.2), tabular, { color: x.u === 'lvl' ? C.text : tone(x.v), marginTop: 4 }]}>{statText(x)}</Text>
            <Text style={[font(400, 11), { color: MUTED }]}>{x.s}</Text>
          </View>
        ))}
      </View>

      <Section title={internal ? "Strategist's view" : 'Mid-day view'} note={`A-2 · operator-approved ${c.view.approved}`}>
        <View style={{ backgroundColor: C.cream, borderLeftWidth: 3, borderLeftColor: C.gold, padding: 14 }}>
          <Text style={[font(400, 14.5, 1.6), { color: C.text }]}>{c.view.text}</Text>
        </View>
        <P muted size={11.5}>{c.view.note}</P>
      </Section>

      <Section title="Regime strip" note="shadow replay applies the coded bands to the snapshot; it is not a classification">
        <Seg fit options={['Archived close', 'Shadow replay'] as const} value={mode} onChange={setMode} height={36} size={12.5} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', borderWidth: 1, borderColor: C.divider }}>
          {c.shadow.map(x => {
            const arch = mode === 'Archived close', [bg, ink] = TINT[arch ? x.acol : x.col] ?? LEVEL_TINT.AMBER, bd = arch ? x.abd : x.bd;
            return (
              <Tap key={x.name} onPress={() => setSel(x.name)} accessibilityState={{ selected: x.name === sel }}
                style={{ flexGrow: 1, flexBasis: wide ? 0 : '45%', padding: 9, backgroundColor: bg, borderWidth: x.name === sel ? 2 : 0, borderColor: C.navyMid, minWidth: 0, alignItems: 'center', gap: 3 }}>
                <Text style={[font(700, 10.5), { color: C.text, textAlign: 'center' }]}>{x.name}</Text>
                <Text style={[font(700, 10.5), { color: ink, textAlign: 'center' }]}>{arch ? x.atag : x.tag}{!arch && x.flip ? ' · FLIP' : ''}</Text>
                {internal ? <Text style={[font(400, 10.5), tabular, { color: MUTED }]}>bd {bd == null ? 'n/r' : bd.toFixed(3)}</Text> : null}
              </Tap>
            );
          })}
        </View>
        <View style={{ borderLeftWidth: 2, borderLeftColor: C.divider, paddingLeft: 10 }}>
          <P size={12.5}><Text style={{ fontFamily: 'Inter_600SemiBold' }}>{d.name}.</Text> Archived {d.atag}{internal ? ` (bd ${d.abd.toFixed(3)})` : ''} → replay {d.tag}{internal ? ` (bd ${d.bd == null ? 'n/r' : d.bd.toFixed(3)})` : ''}. Input: {d.note}.</P>
        </View>
        <P muted size={12}>{c.shadowNote}</P>
        <P muted size={11}>{c.shadowFoot}</P>
      </Section>

      <Section title="Band positions" note="hollow = archived close · filled = snapshot · gold = coded edges">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18 }}>
          {c.gauges.map(G => <View key={G.name} style={{ flexGrow: 1, flexBasis: wide ? '45%' : '100%', minWidth: 260 }}><GaugeView G={G} /></View>)}
        </View>
      </Section>

      <Cols>
        <Section title="Top market drivers" note="session evidence · distinct from the view">
          {c.drivers.map((x, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 6, paddingTop: i ? 8 : 0, borderTopWidth: i ? 1 : 0, borderTopColor: C.divider }}>
              <Text style={[font(700, 15), { width: 20, color: C.a700 }]}>{i + 1}</Text>
              <View style={{ flex: 1 }}><Text style={[font(600, 13.5), { color: C.text }]}>{x.t}</Text><P muted size={12.5}>{x.b}</P></View>
            </View>
          ))}
        </Section>
        <Section title="Transmission map" note={`how the shock is, and is not, propagating · archive: ${c.basis.transmission}`}>
          {c.transmission.map(x => (
            <View key={x.ch} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <Text style={[font(600, 12), { width: 112, color: C.text }]}>{x.ch}</Text>
              <Pill kind={x.state === 'Active' ? 'no' : x.state === 'Off' || x.state === 'Quiet' ? 'ok' : 'amb'} label={x.state} />
              <Text style={[font(400, 12, 1.45), tabular, { flex: 1, color: MUTED }]}>{x.b}</Text>
            </View>
          ))}
          <Kicker style={{ marginTop: 6 }}>Currency vs USD, % (positive = stronger than USD)</Kicker>
          <Bars rows={c.fxVsUsd} />
        </Section>
      </Cols>

      <Section title="Cross-asset tape" note={`session change vs prior close, % · ${c.ts.eq} ET`}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }} accessibilityRole="tablist">
          {groups.map(k => (
            <Tap key={k} onPress={() => setGrp(k)} accessibilityRole="tab" accessibilityState={{ selected: k === g }} hoverBg={k === g ? C.navyMid : C.a100}
              style={{ paddingHorizontal: 11, paddingVertical: 6, borderWidth: 1, borderColor: k === g ? C.navyMid : C.divider, backgroundColor: k === g ? C.navyMid : '#fff' }}>
              <Text style={[font(600, 12), { color: k === g ? '#fff' : MUTED }]}>{k}</Text>
            </Tap>
          ))}
        </View>
        <Bars rows={c.groups[g]} />
      </Section>

      <Section title="S&P 500 path and the −2% line" note="archived closes · dashed red = snapshot · gold = Market Structure edge">
        <SpxPath c={c} />
        <P muted size={12}>
          Closes from the macro archive to {shortDate(c.basis.date)}; the dashed step is the {c.ts.eq} ET snapshot {num(c.snapshot.spx)} ({sg(c.snapshot.derived.sv ?? 0)}% vs the archived 200-day), session {num(c.snapshot.spx_lo)}–{num(c.snapshot.spx_hi)}. The session low stayed above the −2% line.
          {c.closeEdition && SERIES.spx?.[c.closeEdition - 1] != null ? ` The archived ${shortDate(c.date)} close, ${num(SERIES.spx[c.closeEdition - 1]!)}, is the open circle (Edition ${c.closeEdition}).` : ''}
          {pathCheck && !pathCheck.ok ? ` The special's own path differs from the archive on some sessions (${pathCheck.b.split(' · ').length} closes); the archive is drawn.` : ''}
        </P>
      </Section>

      <Cols>
        <Section title="Regional transmission" note="local session vs US-listed proxy" pad={0}>
          <Table head={['Region', 'Local', 'Chg %', 'Proxy', 'Chg %']} widths={[110, undefined, 56, 80, 86]} align={['left', 'left', 'right', 'left', 'right']}
            rows={c.regional.map(r => [r.region, r.local, r.lchg == null ? '—' : sg(r.lchg), r.proxy, r.pchg])} />
          <View style={{ padding: 12, gap: 6 }}>{c.regional.map(r => <P key={r.region} muted size={12}><Text style={{ fontFamily: 'Inter_600SemiBold', color: C.text }}>{r.region}.</Text> {r.read}</P>)}</View>
        </Section>
        <Section title="Breadth & concentration" note={`archive: TECHNICAL_NEUTRAL at the ${shortDate(c.basis.date)} close`}>
          <Table head={['Name', 'Last', 'Chg %']} widths={[undefined, 90, 70]} align={['left', 'right', 'right']}
            rows={c.megacaps.map(([n, l, ch]) => [n, num(l), <Text key={n} style={[font(600, 12.5), tabular, { color: tone(ch), textAlign: 'right' }]}>{sg(ch)}</Text>])} />
          <Kicker style={{ marginTop: 4 }}>Position in the session range (0 = low, 100 = high)</Kicker>
          {c.rangePos.map(([n, v]) => (
            <View key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 18 }}>
              <Text style={[font(500, 11.5), { width: 110, color: C.text }]} numberOfLines={1}>{n}</Text>
              <View style={{ flex: 1, height: 4, backgroundColor: C.a100 }}><View style={{ position: 'absolute', left: `${v}%`, top: -4, width: 10, height: 10, marginLeft: -5, borderRadius: 5, backgroundColor: C.navyMid }} /></View>
              <Text style={[font(500, 11), tabular, { width: 24, textAlign: 'right', color: MUTED }]}>{v}</Text>
            </View>
          ))}
          <P muted size={12}>{c.breadthRead}</P>
        </Section>
      </Cols>

      <Section title="Rates & curve context" note="official par curve (archived closes) + ETF-implied intraday direction" pad={0}>
        <Table head={['2 → 3 Dec', 'Nominal', 'Real', 'Breakeven (Δbp)']} align={['left', 'right', 'right', 'right']}
          rows={c.rates.par.map(r => [r.t, `${r.nom[0].toFixed(2)} → ${r.nom[1].toFixed(2)}`, `${r.real[0].toFixed(2)} → ${r.real[1].toFixed(2)}`, `${r.be[0].toFixed(2)} → ${r.be[1].toFixed(2)} (${sg(r.beBp, 0)})`])} />
        <Table head={['ETF (bucket)', 'Price Δ', 'Eff. dur. (assumed)', 'Implied Δy']} align={['left', 'right', 'right', 'right']}
          rows={c.rates.etf.map(r => [r.etf, `${sg(r.px)}%`, r.dur.toFixed(1), `${sg(r.dy, 1)} bp`])} />
        <View style={{ padding: 12, gap: 6 }}><P muted size={11.5}>{c.rates.parNote}{parCheck ? (parCheck.ok ? ' The nominal columns match the archive.' : ` The archive differs: ${parCheck.b}.`) : ''}</P><P size={12.5}>{c.rates.read}</P></View>
      </Section>

      <Cols>
        <Section title="What's underpriced" note="where the tape and the classified state diverge">
          <View style={{ backgroundColor: C.cream, borderLeftWidth: 3, borderLeftColor: C.gold, padding: 12 }}><P>{c.underpriced}</P></View>
        </Section>
        <Section title="The other side" note="the strongest case against the view">
          {c.otherSide.map((x, i) => <P key={i} size={12.5}><Text style={{ fontFamily: 'Inter_600SemiBold' }}>{i + 1}. {x.t}</Text> <Text style={{ color: MUTED }}>{x.b}</Text></P>)}
        </Section>
      </Cols>

      <Section title="Catalyst timeline" note="public sources only (I12)">
        {c.timeline.map(([dt, x, src], i) => (
          <View key={i} style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 14 : 2, paddingTop: i ? 8 : 0, borderTopWidth: i ? 1 : 0, borderTopColor: C.a100 }}>
            <Text style={[font(700, 12), tabular, { width: wide ? 120 : undefined, color: C.gold }]}>{dt}</Text>
            <View style={{ flex: wide ? 1 : undefined }}><P size={12.5}>{x}</P><Text style={[font(400, 10.5), { color: C.n500 }]}>{src}</Text></View>
          </View>
        ))}
      </Section>

      <Section title="What the close must confirm" note={live ? 'CP3 · resolves when the next edition is archived' : 'CP3 · read against the archived close'} pad={0}>
        <Table head={['Leg', 'Snapshot', 'Canonical close', 'At snapshot', c.status === 'closed' ? 'Archived close' : 'Why it matters']} widths={[118, undefined, undefined, 88, undefined]}
          rows={c.checkpoints.map(k => [
            k.key ? <Pressable key="l" onPress={() => openKey(k.key)} accessibilityRole="link"><Text style={[font(600, 12.5), { color: C.a700, textDecorationLine: 'underline' }]}>{k.leg}</Text></Pressable> : k.leg,
            k.intraday, k.test,
            <Pill key="p" kind={k.at === 'inside' ? 'ok' : k.at === 'outside' ? 'no' : 'amb'} label={k.at} />,
            c.status === 'closed' ? (k.close == null ? 'not resolvable from the archive' : `${num(k.close)}${k.pass == null ? '' : k.pass ? ' · held' : ' · broke'}`) : k.why,
          ])} />
        {live ? <View style={{ padding: 12 }}><P muted size={11.5}>When the {shortDate(c.date)} edition is archived, this table reads the archived close for each leg that has a series and marks whether it held.</P></View> : null}
      </Section>

      {internal ? (
        <>
          <Section title="Archive alignment" note="the note's archive column re-checked against the macro archive at build" pad={0}>
            <Table head={['Leg', 'Note: archive', 'Macro archive', 'EODHD prior close', 'Disposition']} widths={[150, 96, 104, 120, undefined]} align={['left', 'right', 'right', 'right', 'left']}
              rows={c.alignment.map(a => [a.leg, String(a.note), a.archive == null ? '—' : `${a.archive}${a.now != null && a.now !== a.archive ? ` (now ${a.now})` : ''}`, String(a.eodhd),
                <View key="d" style={{ gap: 3 }}><Pill kind={a.ok ? 'ok' : 'no'} label={a.ok ? 'archive verified' : 'archive differs'} /><Text style={[font(400, 11.5), { color: MUTED }]}>{a.disp}</Text></View>])} />
          </Section>
          <Section title="Build checks" note={`${c.checks.filter(x => x.ok && !x.note).length} of ${c.checks.filter(x => !x.note).length} pass · ${c.file}`}>
            {c.checks.map((x, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                <Pill kind={x.note ? 'amb' : x.ok ? 'ok' : 'no'} label={x.note ? 'note' : x.ok ? 'pass' : 'differs'} />
                <Text style={[font(400, 12, 1.45), tabular, { flex: 1, color: C.text }]}><Text style={{ fontFamily: 'Inter_600SemiBold' }}>{x.t}.</Text> {x.b}</Text>
              </View>
            ))}
            <P muted size={11.5}>Where the capture and the archive differ, the terminal shows the archive and logs the difference here; the capture is not corrected.</P>
          </Section>
          <Section title="Findings" note="logged, not patched" pad={0}>
            <Table head={['#', 'Finding', 'Disposition']} widths={[36, undefined, wide ? 300 : 120]} rows={c.findings.map(([n, f, dp]) => [n, f, dp])} />
          </Section>
        </>
      ) : null}

      <Section title="Sources and governance" note="public sources only">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {c.sources.map(s => (
            <Pressable key={s.url} onPress={() => Linking.openURL(s.url)} accessibilityRole="link">
              <Text style={[font(500, 12.5), { color: C.a700, textDecorationLine: 'underline' }]}>{s.t}</Text>
            </Pressable>
          ))}
        </View>
        <P muted size={12}>{c.sourceNote}</P>
        {internal ? <P muted size={12}>{c.governance}</P> : null}
        <P muted size={11.5}>Source files ({c.files.length}): {c.files.map(f => `${f.name} (${f.role})`).join(' · ')}. Stored with their SHA-256 under project/intraday/sources.</P>
        {doc ? (
          <Tap onPress={() => openDoc(doc)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: C.a700, paddingHorizontal: 12, height: 44 }}>
            <Text style={[font(700, 12.5), { letterSpacing: 0.6, textTransform: 'uppercase', color: C.a700 }]}>Open the mid-day orientation note (PDF)</Text>
            <Text style={[font(500, 16), { color: C.a700 }]}>›</Text>
          </Tap>
        ) : null}
      </Section>

      {INTRADAY.length > 1 ? (
        <View style={{ gap: 4 }}>
          <Kicker>Other intraday captures</Kicker>
          {INTRADAY.filter(x => x.id !== c.id).map(x => (
            <Tap key={x.id} onPress={() => router.setParams({ id: x.id })} style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.divider }}>
              <Text style={[font(500, 13), { color: C.text }]}>{x.short}</Text>
              <Text style={[font(400, 11.5), { color: MUTED }]}>{snapLabel(x)} · {x.status}</Text>
            </Tap>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
