# RegimeVector Mobile

Expo (React Native + TypeScript) build of the **RegimeVector Mobile v2** design from `../project/RegimeVector Mobile v2.dc.html`: the cross-asset regime platform for iOS, Android and web, in the house navy and gold.

## Run

```bash
npm install
npm run build:data      # archive + content → src/data (also vendors pdf.js)
npx expo start          # i / a / w for iOS, Android, web
npm run typecheck
npm run export:web      # static web build in dist/
```

The app needs no backend. Sign-in is mocked: any valid email and a password of 6+ characters works. Pick **Client** or **Internal** at sign-in, or switch later in Settings.

## Computer (terminal) layout

The web build switches to a **terminal layout** when the browser window is at least 1100px wide; narrower windows, phones and the native apps keep the mobile layout. It is the same app and the same data: no separate build.

- **Chrome:** navy status bar (edition, regime, scenario weights; Internal adds tenure and the weakest boundary), a ticker of key levels (click to open), a navigation rail, and a command palette.
- **Markets:** every instrument in one table: level, D/D, 1M, 3M, range position, realised vol, 21-session sparkline; filter by group or text, click a column to sort. Regime dimensions and the transmission map alongside.
- **Drill-down:** three panes: instrument list (with a filter across all groups), chart (taller; hover or arrow keys) with related instruments and boards, and statistics / behaviour by regime / co-movement. The URL follows the selection.
- **Research:** the library beside the open edition (zoom, page counter, save). Reader and viewer links open here.
- **Today** in two columns (adds dimensions and the day's events); **Positioning** shows the three tests side by side; other screens centre at a readable width.

**Keyboard:** `Ctrl K` or `/` search everything (instruments, research, issuers, screens) · `g` then `t m d e r p w n s` to go to a screen · `j`/`k` or `↓`/`↑` next / previous instrument or document · `[` `]` previous / next group · `←`/`→` step the chart crosshair one session, `Esc` clears · `1` `3` `a` chart range · `o` Timeline / Overlay · `w` watchlist · `b` save (Research) · `?` shortcut list. Shortcuts pause while typing in a field.

Code: `src/lib/terminal.ts` (`useTerminal`, `useKeys`), `src/components/terminal/` (shell, markets monitor, research split), `src/components/DocPane.tsx`.

## Hosting the web build

`npm run build:web` (data build + `expo export --platform web`) writes a static single-page site to `dist/`. To look at it locally: `npx serve dist -s`.

**Cloudflare Workers** serves it: `wrangler.jsonc` at the repository root names the Worker (`regimevector-terminal`) and serves `app/dist/` with single-page-app fallback, so deep links work. The root `package.json` has one script, `build:web`, which installs and builds `app/`. With the Worker connected to this repository (Workers Builds), Cloudflare builds and deploys on every push to `main`. Build settings: root directory empty (repository root), build command `npm run build:web`, deploy command `npx wrangler deploy`. The site is at `regimevector-terminal.<account>.workers.dev`. Sign-in is still mocked and every edition is bundled into the site, so keep it private with Cloudflare Access (Worker → Settings → Domains & Routes → workers.dev → enable Cloudflare Access).

`.github/workflows/build-web.yml` checks on every push that the site builds (data build, typecheck, export) and attaches it as a downloadable artifact.

## Screens

| Route | Screen |
| --- | --- |
| `/login` | Sign in with access role |
| `/` | Today: regime card, macro or strategist view, scenario weights, drivers, latest research |
| `/markets` | Jump links; regime dimensions (tap → the instrument each reads); cross-asset cards with tappable rows and section counts; transmission map with links to both nodes |
| `/asset?group=&sym=` | Drill-down: breadcrumb, instrument header, RV analytic note, chart (Timeline default / Overlay), related instruments and the dimension fed, range statistics, behaviour by regime, co-movement, sectioned instrument list |
| `/research` | Library grouped by programme, with filters |
| `/reader/[id]` | Reader: daily summary, fit-width edition pages, save |
| `/viewer/[id]` | Full-screen edition: zoom, text selection, page counter |
| `/events` | Thematic event feed: theme cards (count, unread, live tracked instrument) as filters; items grouped by day with theme colour, live instrument chips ("Now" on earlier days); Today's edition panel |
| `/positioning` | Weekly positioning book (PB-1.0): headline and view, last week's test outcomes, the dated tests with live cushions and window status from the archive, reserve, not-held list, what to watch; Internal adds the regime-state table, commodity read, sizing note and the research sidecar |
| `/more`, `/watchlist`, `/names`, `/name/[tk]`, `/search`, `/settings` | Secondary screens |

The navy masthead and the five-tab bar stay on every screen, as in the design. Tapping a tab clears any pushed screens.

## Data flow

```
../project/uploads/macro_archive_*.json ─┐
content/instruments.json   (catalogue)  ─┤
content/editions.json      (drivers)    ─┼─ scripts/build-data.mjs ─→ src/data/edition.generated.json
content/research.json      (library)    ─┤                           src/data/briefAssets.generated.ts
content/events.json, positioning.json   ─┘                           assets/pdfjs/*.txt
```

- **From the archive:** levels and daily changes, every archived edition (132 as of 27 Nov) as history for every chart, regime runs for the shading, the seven dimensions with boundary distances, scenario weights, both view texts, tenure and the weakest boundary. The transmission matrix is computed from the last 60 editions of daily changes: yield and OAS changes are differences, the rest are percent changes.
- **Editorial content:** `content/` holds what the archive does not: driver lists, the event feed, the research catalogue, issuers and the weekly positioning book.

**Coverage is never invented.** Values carry forward across a missing edition, but an instrument's history starts at its first observation. GBP/USD, for example, starts on 2 Sep 2026 (edition 72), and the chart marks the earlier stretch "Not in archive". Monthly releases (CPI, core CPI, core PCE, PPI, ISM prices, ISM manufacturing, ISM employment, nonfarm payrolls) are tagged `freq: monthly` and initial jobless claims `freq: weekly`; GDP is `freq: revised` (estimates and new quarters step the series) in `content/instruments.json`: they draw as steps and skip per-session statistics.

**Instruments (127)** live in `content/instruments.json`, grouped into sections:

| Group | Sections |
|---|---|
| Rates | Treasury curve (3M, 2Y, 5Y, 10Y, 30Y; 2s10s, 10s30s, 2s10s30s fly, 3M–10Y, 5s30s) · Policy (Fed funds, Dec hike odds, 2Y − Fed funds) · Real rates (real policy rate = Fed funds − core PCE; real 10Y proxy = US 10Y − core PCE) · Credit (HY/IG/CCC OAS, HY − IG, HYG) · Canada (2Y, 10Y, 2s10s) |
| FX | Dollar · Majors · Differentials (Canada − US 2Y/10Y, Fed − BoC policy) · G10 rate differentials (ECB, BoE, SNB, RBA, Norges Bank, Riksbank policy minus Fed; euro area, UK, Japan, Australia, Norway, Sweden 10Y minus US 10Y; G10 layer from 9 Nov) |
| Equities | Indices · Volatility · Market structure (S&P vs 200-day, S&P from 52-week high, RSP / SPY relative, RSP − S&P daily spread, S&P 500 % advancing and A/D ratio, SPY) · Factor structure (EQ-1.0: PC1 / PC2 variance shares, PC1–PC3 daily z, market-factor share of the day) · Relative performance (TSX in USD; all 10 pairs across S&P 500, Nasdaq, Dow, Russell 2000 and TSX in USD) |
| Macro | Inflation (CPI, core CPI, PCE, core PCE, PPI, ISM prices) · Activity (ISM manufacturing, ISM employment, nonfarm payrolls, initial jobless claims, unemployment rate, real GDP q/q annualised; thousands use `fmt: k` / `kchg`. Notes record the archive's carried stretches: ISM employment 48.6 Jun–Nov, payrolls and unemployment with no early-August release, claims 215k from 2 Jul to 3 Sep). Growth Signal links to payrolls. Activity rows also show **single-release readings**: archive fields recorded on one edition only (ADP, JOLTS, ISM services, retail sales, UMich, Empire, NAHB, productivity, durables, new home sales, goods deficit, GDP Q3 estimates), listed with their date from `instruments.json › releases` (`fmt: note` shows a sentence-length data line, such as the 3 Dec claims and ISM services line, in full under the label); they have no series, so they are never charted |
| Commodities | Energy (WTI, Brent Jan, Henry Hub, TTF, Hormuz disruption) · Scenario weights (the four cells of the matrix in force, in SN-1.0 order, full history) · Metals (gold, silver, copper) · Sleeves (broad PDBC; equal-weight energy, precious, base-metals, agriculture) · Breadth (ETFs % advancing, sleeves above 9 Nov level, leader − laggard sleeve) · Relative performance (each sleeve vs broad, base vs precious, oil vs gold, XLE vs USO, XME vs DBB, commodities vs S&P 500) · Ratios (gold/silver, copper/gold, Brent − WTI, 3-2-1 crack) · ETF closes (16) |

**Derived instruments** are built edition by edition from archive fields. An `expr` sets the formula: spread, fly, pctvs (percent versus), rel (relative, rebased to 100), basket (equal-weight daily returns, compounded, 100 = first full close), advshare (% of members up on the day) or abovebase (% of indices above 100). They are marked "RV" in the app.

Each row also states how it moves:
- yields in **bp**;
- probabilities and percent levels in **pp**;
- spreads already quoted in bp in **bp**;
- prices in **%**.

**Breadth and flows.**
- **Breadth** (BR-1.0 layer): S&P 500 member counts only, from 5 Nov. The 2–4 Nov counts covered four indices and are excluded.
- **RSP:** the RSP − S&P spread merges the archive's two spread fields, giving full coverage from 2 Nov. RSP / SPY compounds RSP's daily returns against the S&P 500, with 100 = 30 Oct close.
- **Flow series** (`freq: flow`) are daily returns or spreads. They chart as bars, show sum / average / positive-session / best / worst statistics, and are never carried forward over a missing day.

**Relative-performance boards.** In Drill-down, Market structure and Relative performance instruments add a ranked table of the five indexes' returns over the selected range, with each one's excess over the S&P 500. Commodity Sleeves, Breadth, Relative performance and ETF closes add two boards: the sleeves (and carbon) against broad commodities, and all 13 sleeve ETFs ranked with a members-up count.

**Commodity layer (CM-1.1, from 9 Nov).** Sleeve membership is the archive's own `cmd_sleeve_members_used` (energy USO/BNO/UNG; precious GLD/SLV/PPLT/PALL; base CPER/DBB; ags DBA/WEAT/CORN/SOYB). Henry Hub, TTF, copper, Brent − WTI and the crack spread are OilPriceAPI evening snapshots. **Scenario weights** come straight from each edition's `scenario_weights`, and their names come from the matrix registry (`metadata.governance.scenario_matrix`), so they always match Today's scenario bar. Each note gives the cell's resolution criteria and its earlier names: the same slot sat under v2 (4 Jul – 16 Nov) with different definitions. Tapping a scenario on Today opens its history. `deal_probability_pct` is not shown: the archive has held it at 74 since 1 Jul ("Held at 74"), so it no longer tracks the matrix. Hormuz disruption and the weights use `freq: revised`: they draw as steps held between revisions.

Left out on purpose: the EIA spot fields (`cmd_wti_spot`, `cmd_brent_spot`, `cmd_hh_spot`, unchanged since 3 Nov), the 20-observation change helpers, and futures-construction fields (`wti_f2_*`, `wti_fv_*`), which are engine internals. Also available but not yet shown: the remaining snapshot fields (Dubai, Murban, WCS, OPEC basket, JKM, RBOB, ULSD, gasoil, Newcastle coal, aluminium, nickel, iron ore, EUA, Baltic Dry, EU gas storage).

**Equity factor structure (EQ-1.0).** The archive publishes a principal-components decomposition of the ten sector ETFs (`eqpca-1.0`, PROPOSED, from 19 Nov). Equities › Factor structure instruments it: PC1 and PC2 variance shares (%), the day's standardized move on PC1 (market), PC2 (technology against defensives; XLK positive) and PC3 (energy; XLE positive) in σ, and the market-factor share of the day (0–100%; low = narrow, rotational session). Definitions and the 2005–2025 calibration are operator-supplied (1 Dec 2026) and stored with each row in `content/instruments.json` (`refs`, `tails`, `downDay`, `calib`): charts draw the reference levels, and Drill-down adds a calibration read-out (tail sessions beyond |z| p95 / p99; variance-share breaches; the market-factor share judged only on S&P down days of 1% or more, the only calibration supplied) and the session-by-session decomposition table. Values are never recomputed: the archive does not carry the sector ETF returns.

A value the latest edition did not re-observe shows **"as of <date>"** instead of a change. In the 27 Nov edition, credit (OAS, T+2) and Canada fields are as of 25 Nov.

**Chart interaction:**
- **Timeline** (default): the plot stays clean and a regime ribbon runs underneath. **Overlay**: the plot itself is tinted by regime. Switch on the chart, or set the default in Settings.
- **On phones:** a sideways drag, or a 180 ms press-and-hold, starts reading values with a crosshair, an axis value tag, the date and a light haptic tick. A vertical swipe still scrolls the page.
- **On the web:** hover to read.

**To publish a new edition:**
1. Drop the new archive in `../project/uploads/`, or pass its path to the script.
2. Add that date's drivers to `content/editions.json`.
3. Add new PDFs to `assets/briefs/` and list them in `content/research.json`.
4. Run `npm run build:data`.

The script fails loudly if a listed brief file is missing or if content refers to an unknown document id.

### Declared basis adjustments

When the archive states that a series was restated (a distribution or consolidation) but leaves its earlier values unadjusted, `instruments.json › adjustments` records the archive's own factor and cut-off date. The build multiplies the values before that date once, on load, so every series, basket and relative built on the field stays on one basis. It logs the step under Desk ops ("earlier values adjusted"). The archive-to-archive revision check still compares raw values. First case: PDBC, × 0.750022 before 3 Dec (archive Edition 137: $4.48708 distribution, ex 3 Dec).

## Edition report (portable PDF + CSV)

```bash
npm run export:web        # optional: interface screenshots come from dist/
npm run export:edition    # writes ../exports/
```

This produces `RegimeVector_Edition<N>_<date>_Client.pdf` and `_Internal.pdf`, together with the CSV companions `_instruments.csv` and `_series.csv`.

**What's in the PDFs:**
1. Edition summary
2. Regime dimensions and timeline
3. All instruments, with D/D, 1M and 3M changes, range, position, volatility and sparkline
4. Charts and behaviour by regime
5. Transmission map
6. Events by theme
7. Research index
8. Interface screenshots
9. Methodology and data provenance

**Format:** text-based, so every number can be searched and copied. Charts are vector, the Inter fonts are embedded as subsets, and pages are Letter size with bookmarks and accessibility tags. Each PDF runs to 9 pages and about 0.7 MB. The report reads the same generated data as the app, so its figures match the interface.

**Client edition:** excludes the strategist view, boundary distances, internal research, internal events and the Desk ops theme.

**Requirement:** Playwright with Chromium (`npm i -D playwright && npx playwright install chromium`).

## Data-gap oversight (Internal · Desk ops)

Every `npm run build:data` checks all instruments against the archive and writes the result for that edition to `content/data-gaps.json`, a running log with one entry per edition date (commit it with the edition). Internal sees each check under **Events › Desk ops** as "Data gap" items, labelled Action / Watch / Note, with chips for the affected instruments; the Internal PDF includes them; Client never sees them.

Checks:
- **Not re-observed:** instruments the latest edition did not observe, grouped by the date they are carried from (shown "as of" in the app).
- **Missing sessions:** editions in the last 21 with no reading (breadth and flow series stay empty; prices carry forward).
- **Frozen feeds:** daily series with the same archived value on 5+ consecutive editions.
- **Short history:** instruments with under three months of archive.
- **Archive source flags:** EIA reconciliation lag, Hormuz canonical-series age, credit OAS lag.
- **Curve check (Action):** the structured Treasury fields (3M, 2Y, 5Y, 10Y, 30Y) against the official par curve the archive quotes in its own notes. A mismatch means a field was not updated; the app keeps the archived field and says so until the archive is corrected (first catch: 1 Dec, US 5Y carried at 4.76 against 4.89, corrected in the reissued archive as r133a).
- **Prints unchanged past their release cycle (Watch):** a monthly series unchanged for more than 35 days, or a weekly one for more than 10, has probably missed a print or is being carried (on 1–2 Dec: CPI and core CPI, since no October CPI was published).
- **Basis changes (Action):** the Hormuz disruption series changing measure from one edition to the next (2 Dec: canonical direct series 71.7% → declared substitute, Kpler total clearance, 46.1%). The step is a change of measure, and the instrument note says so.
- **Corrections stated by the archive:** any `*_correction` field on the latest edition (1 Dec: ISM employment, and the 5Y/2s10s side-file fix r133a).
- **Revisions and late fills:** with the previous archive in `project/uploads`, the two archives are compared field by field for every archive field an instrument reads (through derived expressions too). Changed values are revisions; values that were empty and are now present are late fills. Without a previous archive it falls back to correction-log entries dated before the edition.
- **Awaiting definitions:** archive fields listed under `pending` in `content/instruments.json` (none at present; the EQ-1.0 factors were defined on 1 Dec).


Also flagged:

- **Policy probabilities rolled to the next meeting** (high), when the archive records `fomc_roll_event`. From 10 Dec (FR-1.0) `fed_hike_prob_dec` reads the next FOMC meeting, so the step on the roll day is a change of meeting, not a market move. The row is labelled "Next-FOMC hike (rolling)".
- **Prints unchanged past their release cycle** skips a monthly row whose `releaseField` prefix (for example `cpi_release_`) appears in the archive within the cycle. A release that reprints the same value is not stale.
## Events and the mid-day note

`content/events.json` holds client **themes** (id, name, colour, tracked instrument; `internal` themes are hidden from Client) and **alerts** (`theme`, ISO `date`, `type`, `links` to instruments).

Research entries flagged `midday: true` are mid-day orientation notes, and they are offered **only on their own publication day**. On that day, Events shows **Open mid-day orientation note** and Today's Latest research lists the note. On any other day both leave it out. Events then says that no mid-day note was issued and opens the day's brief instead (operating-state brief for Internal, client brief otherwise), with a link to the event-contingent archive in Research (`/research?filter=Events`).

If the day's daily briefs are not yet in the library, Events says so and offers research published that day instead (for 27 Nov, the XA-E3 Cross-Asset Equilibrium Brief).

## Intraday watch (extra archive type)

An intraday watch is an event snapshot taken **between daily closes**. It is a separate archive type: it never changes the macro archive, the classification, the scenario weights or any series, chart or statistic.

- **Files:** `project/intraday/intraday_YYYY-MM-DD.json` holds the capture record (schema `intraday-capture/1`). `project/intraday/sources/` keeps the operator-supplied sources (the E-special HTML and the mid-day note PDF) with `SHA256SUMS`. Numbers in the record are taken from those sources. `basis` names the archived edition the snapshot was read against.
- **Build checks:** `npm run build:data` loads every capture and checks it against the macro archive:
  - the basis edition and date, label, tenure and scenario weights;
  - the archived dimension tags and boundary distances;
  - the prior closes it quotes (S&P 500, VIX, 200-day);
  - the S&P path it draws;
  - the nominal par curve;
  - the note's archive-alignment column;
  - the source files' SHA-256.

  A difference is logged under **Build checks** (Internal), and the terminal shows the archive. The capture itself is not corrected. A capture that names an unknown instrument or a missing basis edition stops the build.
- **Status:**
  - `live` while the capture is newer than the latest archived edition and was read against it.
  - `closed` once the archive holds that day's close: the CP3 checkpoints then read the archived close and mark each rule held or broke.
  - `superseded` if the archive moved on without that day.
- **Where it shows while live**, labelled with its snapshot time and the archived close it is read against:
  - Terminal: an amber strip under the ticker, plus an **Intraday watch** rail item (`g i`, LIVE badge).
  - Today: an intraday card above the archived regime.
  - Drill-down: an *Intraday* panel on every instrument the capture quotes. It shows a level, a session %, an ETF-implied bp change, a currency vs USD, or an ETF stand-in, each named as such. The value above the chart, the chart and the statistics stay archived.
  - Events: a feed item on its own day bar ("Intraday · not archived"), and the watch plus its mid-day note above Today's edition.
  - More: an Intraday watch entry.
- **The watch screen (`/intraday`)** has these sections:
  - governance mark, archive basis and key stats;
  - the operator-approved view;
  - regime strip (archived close vs shadow replay; boundary distances for Internal only);
  - band positions, drivers, transmission map, cross-asset tape;
  - S&P path, drawn from **archived** closes plus a dashed snapshot step;
  - regional, breadth and rates context;
  - what's underpriced, the other side, the timeline and the CP3 checkpoints;
  - Internal only: archive alignment, build checks and findings;
  - sources, governance, and a link to the PDF note.
- **Edition export:** the export sets `localStorage['rv-export']`, so the archived edition's PDF carries no intraday overlay.

## Positioning book

`content/positioning.json` holds the Saturday book (from the executive brief and the sidecar). Each test is a `level` test on a series (`above`) or a `tag` test on a dimension (`passTags` / `failTags`). A test's window runs from the first edition after `weekIso` to the first edition on or after `resolves`; it is falsified by any failing edition and confirmed when the window closes clean. `build-data` writes `tagHistory` (published tags per edition) so tag tests resolve from the archive. A tag or level test marked `endpoint: true` (first used for the week ending 11 Dec) is read only on the closing edition, the first dated on or after `resolves`. Until then it shows "Read at endpoint", and earlier sessions neither pass nor fail it. An `event` test (first used for the 9 Dec FOMC decision) names the decision (`event`, `decides`) and the outcomes that confirm or falsify it. Prices never decide it: it reads *Scheduled* until the decision date and *Awaiting recorded outcome* after it. It resolves when the operator sets `outcome` (e.g. `HIKE_25`) and `outcomeSource` in the file. The card shows the linked pricing series (`key`) only as context. `internal.stateRange` labels the Internal regime-state table. To publish a new week, replace the file and add the two PDFs to `research.json` (set `briefDoc` and `sidecarDoc`).

## Reader

Editions are bundled with the app and rendered with **pdf.js 3.11.174**, vendored in `assets/pdfjs` so the reader works offline.

- **Reader (`/reader/[id]`)** shows the edition's pages at the phone's width, drawn at the screen's full resolution. Page count and page shapes are measured at build time by `build-data`, so the pages take their final size before they draw and nothing jumps while scrolling. Tapping a page, or **Read full screen**, opens the viewer at that page.
- **Viewer (`/viewer/[id]?page=n`)** is full screen with the tab bar hidden. The document scrolls on its own and draws pages as they come into view. **−/+** step through Fit, 125%, 150%, 200%, 250%, 300% and 400%, and each step redraws the pages sharp rather than stretching them; wider pages pan sideways. Text is selectable, and the bar shows "Page X of N" as you scroll. On phones, pinch-to-zoom also works.
- **Interactive specials (E4, E5)** are full-page layouts. The Reader shows a preview with **Open interactive edition**, and they run full screen in the viewer: sandboxed to scripts only on web; on native, links open in the system browser.
- **Research list rows** show each edition's page count, or "Interactive".

## Roles

**Internal** adds:
- Tenure, weakest boundary and the HY status line on the regime card.
- Red, amber and green dimension tints with boundary distances.
- Internal briefs, the positioning sidecar and the NVDA draft.
- Held and engine-log events.

Deep links to internal content redirect when the role is **Client**.

## Persistence

`zustand` with AsyncStorage (localStorage on web) keeps the session, role, watchlist, saved editions, read events, notification toggles and chart display.

## Not yet real

- **Auth:** mocked, in `src/store.ts` `signIn`.
- **Notifications:** the toggles are stored but nothing sends a notification yet.
- **Updates:** data is bundled at build time; a runtime edition feed would replace `src/data/index.ts`'s imports.
