#!/usr/bin/env python3
"""Thin wrapper around the RV-LI house renderer that adds one chart kind, `multiline`, for the
boundary-distance schematic (several dimensions on one axis). Everything else (canvas, type, blocks, fit
checks, draft band, carousel PDF) is the skill's own render_card.py, unchanged.

usage: python3 render_ext.py <spec.json> <out_dir>

multiline fields: series [{name, values [v|null per x], color: navy|gold|red|green|grey|muted, width, dash}],
xlabels [..], ymin, ymax, yticks, band [lo, hi] (cream shading), band_label, value_digits, height, marks
[{series, i, text, dy}] (annotated points).
"""
import sys, pathlib, html as H

SKILL = pathlib.Path("/root/.claude/plugins/synced/3b0ac9eb-e272-4c6d-9696-c3ea6b57d4c7_956fc889-12fd-40e6-ac82-2278f4e50fa2/rv-linkedin-commentary/skills/rv-linkedin-commentary/scripts")
sys.path.insert(0, str(SKILL))
import render_card as R  # noqa: E402

PAL = {"navy": R.NAVY, "gold": R.GOLD, "red": R.RED, "green": R.GREEN, "grey": "#9fb0c3", "muted": R.MUTED2}

def chart_multiline(c):
    w, h = 960, c.get("height", 400); L, Rr, T, B = 64, w - 210, 22, h - 36
    xl = c["xlabels"]; n = len(xl); y0, y1 = c["ymin"], c["ymax"]; d = c.get("value_digits", 3)
    X = lambda i: L + i / (n - 1) * (Rr - L); Y = lambda v: B - (v - y0) / (y1 - y0) * (B - T)
    o = [f'<svg viewBox="0 0 {w} {h}" width="{w}" height="{h}" font-family="Inter">']
    if c.get("band"):
        lo, hi = c["band"]
        o.append(f'<rect x="{L}" y="{Y(hi):.1f}" width="{Rr - L}" height="{Y(lo) - Y(hi):.1f}" fill="{R.CREAM}"/>')
        if c.get("band_label"):
            o.append(f'<text x="{L + 8}" y="{Y(hi) - 6:.1f}" font-size="14" font-weight="600" fill="{R.AMBER}">{H.escape(c["band_label"])}</text>')
    for v in c["yticks"]:
        o.append(f'<line x1="{L}" x2="{Rr}" y1="{Y(v):.1f}" y2="{Y(v):.1f}" stroke="{R.BORDER if v == 0 else R.HAIR}" stroke-width="{1.6 if v == 0 else 1}"/>'
                 f'<text x="{L - 10}" y="{Y(v) + 5:.1f}" font-size="15" fill="{R.MUTED2}" text-anchor="end">{v:.{c.get("tick_digits", 1)}f}</text>')
    for i, lab in enumerate(xl):
        o.append(f'<text x="{X(i):.1f}" y="{h - 8}" font-size="15" fill="{R.MUTED}" text-anchor="middle">{H.escape(lab)}</text>')
    ends = []
    for s in c["series"]:
        col = PAL.get(s.get("color", "navy"), R.NAVY); vals = s["values"]
        seg = []
        for i, v in enumerate(vals + [None]):
            if v is None:
                if len(seg) > 1:
                    o.append(f'<polyline points="{" ".join(seg)}" fill="none" stroke="{col}" stroke-width="{s.get("width", 3.5)}" stroke-linejoin="round"'
                             + (f' stroke-dasharray="{s["dash"]}"' if s.get("dash") else "") + "/>")
                seg = []
            else:
                seg.append(f"{X(i):.1f},{Y(v):.1f}")
        for i, v in enumerate(vals):
            if v is not None: o.append(f'<circle cx="{X(i):.1f}" cy="{Y(v):.1f}" r="{5 if i == n - 1 else 3.5}" fill="{col}"/>')
        last = max(i for i, v in enumerate(vals) if v is not None)
        ends.append([Y(vals[last]), f'{s["name"]} {vals[last]:.{d}f}', col])
    # end labels: keep them at least 22px apart, in value order
    ends.sort(key=lambda e: e[0])
    for k in range(1, len(ends)):
        if ends[k][0] - ends[k - 1][0] < 22: ends[k][0] = ends[k - 1][0] + 22
    for yv, txt, col in ends:
        o.append(f'<text x="{Rr + 14}" y="{yv + 6:.1f}" font-size="17" font-weight="700" fill="{col}">{H.escape(txt)}</text>')
    for m in c.get("marks", []):
        s = next(x for x in c["series"] if x["name"] == m["series"]); v = s["values"][m["i"]]
        o.append(f'<text x="{X(m["i"]) + m.get("dx", 0):.1f}" y="{Y(v) + m.get("dy", -12):.1f}" font-size="15" font-weight="700" '
                 f'fill="{PAL.get(s.get("color"), R.NAVY)}" text-anchor="{m.get("anchor", "middle")}">{H.escape(m["text"])}</text>')
    return "".join(o) + "</svg>"

R.CHARTS["multiline"] = chart_multiline

if __name__ == "__main__":
    R.main()
