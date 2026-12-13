# LinkedIn launch post: week ending 11 Dec 2026

Every figure below is a closing value from the RegimeVector macro archive (Edition 142, `macro_archive_2026-12-11.json`, sha256 f0fca784…64ee) or from the client-facing positioning brief for the week ending 11 Dec. Nothing internal is used: no boundary distances, incident records, operator flags or internal views.

Use version **1d** (caption for newcomers) with `card-v2.png`, and repost with **2c**. Versions 1 and 1b and `card.png` are kept for reference only; see the licensing audit in §0.

---

## 0 · Licensing audit (12 Dec). Use version 1d below, not version 1

This is not legal advice. It is a source trace from the archive's own provenance fields (`source_attestation`, `corrections`, `*_source`).

| Figure in the post or card | Where the archive got it | Data owner | Exposure |
|---|---|---|---|
| Fed +25bp to 4.00–4.25%, 12–0 | FOMC decision (Reuters, US News, Stock Analysis) | Federal Reserve: public announcement, a fact | Low |
| Core CPI 2.9%, from 2.6%; no October release | BLS release (via CNBC, Morningstar) | BLS: US federal work, public domain | Low |
| 2Y 4.78 (0), 10Y 4.93 (+1bp) on 10 Dec; 2Y 4.74, 10Y 4.88 on 11 Dec; 10Y back below 5% | US Treasury daily par yield curve | US Treasury: public domain | Low |
| Classification, label change, tags, scenario weights | RegimeVector engine | Yours | None |
| Weekly tests, thresholds (4.70, 4.65), outcomes | RegimeVector positioning book | Yours (thresholds applied to public-domain Treasury yields) | None |
| S&P 500 −2.91% / −2.9% | EODHD API (GSPC close) | S&P Dow Jones Indices, via your EODHD plan | Medium: vendor terms and index data |
| S&P 4.32% below its 200-day | Derived: SPY 200-session average from EODHD / Twelve Data | Same, plus ETF data via vendor | Medium |
| VIX 26.23 (from 20.73) | EODHD API | Cboe, via your EODHD plan | Medium |
| Breadth 29 up / 454 down | investingLive first capture (CNBC confirms the 29) | A third party's compiled count | Medium: a specific publication's figure, unattributed |
| Brent Feb 84.77, lowest since August | Settle via CNBC market data / StockTitan; "since August" from your archive history | ICE | Medium |
| WTI Jan 77.20 settle; oil reference $2.44 above $75 | CME settle via news; reference derived from CME settles and the CME quotes page | CME (the reference is your calculation on CME inputs) | Medium |
| Card footer "Closing data, RegimeVector macro archive" | — | — | **Highest**: presents vendor data as redistribution of your own dataset |

**Reading.**
- Facts are not copyrightable. The exposure is contractual: the API plans you pulled through, and the index and exchange owners' market-data policies.
- A brand launch that ends in a commercial invitation is commercial use.
- Version 1 cites exact closes pulled from licensed feeds and says they come from your archive. That is the framing to avoid.
- Version 1b keeps exact figures only where the source is public domain (Fed, BLS, Treasury). It states market moves approximately, as widely reported, and removes the derived oil figure and the breadth count.

**Not covered by this post, and the bigger item.** The homepage stats strip and the terminal itself display licensed-vendor data: EODHD and Twelve Data closes, ICE BofA OAS via FRED, CME settles. Before any external user, trial or paid access, those need redistribution licences or replacement sources.

---

## 1e · Personal post: condensed caption (1,482 characters)

The same facts and framing as 1d, condensed. Attach `card-v2.png`.

Three checks passed this week. The macro regime changed anyway.

I'm building RegimeVector, a framework that reads the US macro backdrop every day across seven dimensions: risk appetite, oil supply, inflation, Fed policy, growth, the dollar and the stock market's trend. It sums them up in one label. The rules are fixed, and every reading stays on record.

The week:
• Wed: the Fed raised rates a quarter point to 4.00–4.25%, 12–0.
• Thu: core inflation rose to 2.9% from 2.6%, and the label moved from "Disinflation / Hawkish Pivot" (22 trading days) to "Stagflationary Pressure / Supply Easing". Stocks fell almost 3% while yields barely moved: a growth scare, not a rates shock.
• Fri: oil fell about 6% to its lowest since August after a non-binding House vote. The new label held; the 2-year ended the week at 4.74% and the 10-year at 4.88%.

Each week the framework sets dated pass/fail checks on its own readings. Last week's three all passed, yet the regime still changed, on a monthly print no weekly check could catch. Passing your checks tells you about the checks, not the world.

Next checks, 18 Dec: Has the oil-supply reading moved to "normalising"? Is the stock trend still in "breakdown"? Does the 2-year stay above 4.65% every day? I'll post the results either way.

Sources: Federal Reserve, BLS, US Treasury (daily par yields, ~3:30 PM ET); market moves as widely reported. Research commentary, not investment advice.

#Macro #Inflation #FederalReserve #Markets

---

## 1d · Personal post: caption for newcomers (full version)

Written for investment professionals meeting the framework for the first time. It is plain language: the seven dimensions and "core inflation" are explained, the basis point is given as "0.01 percentage points", and nothing is shorthand. The hook comes before LinkedIn's "…see more" fold. 2,871 characters (limit 3,000). The figures, licence-light sourcing and non-commercial framing are the same as 1c. Attach `card-v2.png`.

Three checks passed this week. The macro regime changed anyway.

Here's what happened, in plain terms, and why the second sentence matters more than the first.

I'm building RegimeVector, a systematic framework that reads the US macro backdrop every day across seven dimensions: risk appetite, oil supply, inflation, Fed policy, growth, the dollar and the stock market's trend. It combines them into one label for the "regime" markets are in. The rules are fixed in advance, and every daily reading stays on record so it can be checked later.

This week, step by step:

1. Wednesday: the Fed raised rates by a quarter point, to 4.00–4.25%, in a unanimous 12–0 vote. Longer-term Treasury yields fell, and the 10-year ended the day back below 5%.

2. Thursday: core inflation (CPI excluding food and energy) came in at 2.9% for November, up from 2.6% in the last available reading. That was enough to move the framework's label from "Disinflation / Hawkish Pivot", which it had held for 22 trading days, to "Stagflationary Pressure / Supply Easing". Three of the seven dimensions changed on the same day.

3. How markets took it: as a growth scare, not an interest-rate shock. US stocks fell almost 3% and volatility jumped, but Treasury yields barely moved. The 2-year was unchanged at 4.78%, and the 10-year rose just 0.01 percentage points to 4.93%.

4. Friday: oil fell about 6% to its lowest level since August, after a non-binding vote in the US House on war powers. Nothing on the ground actually de-escalated, yet oil now sits close to the level where the framework would call the supply shock "normalising". Yields eased too: the 2-year ended the week at 4.74% and the 10-year at 4.88%. The new label held at Friday's close, with risk appetite back from "risk-off" to "transitional".

So why "three checks passed"?

Each week the framework writes down a few dated checks on its own readings, with pass/fail rules set beforehand. Last week's three were a December rate hike, the 2-year yield staying above 4.70%, and the oil-supply reading staying "easing". All three passed. But the regime still changed underneath them, on a monthly inflation number that no weekly check could capture.

The lesson: passing your checks tells you about the checks, not about the world. Both stay on the record.

Next checks, resolving 18 December:
• Has the oil-supply reading moved to "normalising"?
• Is the stock market's trend still in "breakdown"?
• Does the 2-year yield stay above 4.65% every day? (It ended Friday at 4.74%.)

I'll post the results either way, including any that fail.

Sources: Federal Reserve, BLS, US Treasury (daily par yields, ~3:30 PM ET); market moves as widely reported. Research commentary from a framework in development, not investment advice and not a recommendation to buy or sell anything.

#Macro #Inflation #FederalReserve #Markets #Research

---

## 1c · Personal post, build-phase version (superseded by 1d)

Calibrated to the company page: systematic macro research in development, commentary only. There is no commercial invitation, no access, pricing or terminal reference, and no "desk" language. Data stays on the licence-light basis from §0.

Three tests passed this week. The regime changed anyway.

I'm building RegimeVector, a systematic framework that classifies the US macro regime each day across seven dimensions: risk, supply, inflation, policy, growth, the dollar and market structure. It runs on fixed end-of-day rules and keeps every reading on one continuous record. I'll share commentary from it here while it's built out, and this week was a good first example.

What happened:

• Wednesday: the Fed raised rates 25bp to 4.00–4.25%, 12–0. Long Treasury yields fell, and the 10-year closed back below 5%.

• Thursday: November core CPI came in at 2.9%, up from 2.6% in the last available print (there was no October release). The framework's reading moved from Disinflation / Hawkish Pivot, where it had held for 22 sessions, to Stagflationary Pressure / Supply Easing. Inflation, risk and market structure all changed on the same day.

• The market read it as a growth scare, not a rates shock. US equities fell almost 3% in a broad sell-off and volatility jumped. Meanwhile the 2-year Treasury yield was unchanged on the day, at 4.78%, and the 10-year rose 1bp to 4.93%.

• Friday: oil fell about 6% after a non-binding House war-powers vote, to its lowest since August. That puts it close to the level where the framework would read the supply shock as normalising, with no executed de-escalation behind the move. Treasury yields eased with it: the week closed with the 2-year at 4.74% and the 10-year at 4.88%.

Every week the framework writes down a few dated checks on its own readings, with pass/fail rules set in advance. Last week had three: a December hike, the 2-year holding above 4.70%, and the supply reading staying "easing". All three passed. The regime changed underneath them anyway, on a monthly print no weekly check could reach. A clean sweep tells you about the checks, not about the regime. Both stay on the record.

This week's checks resolve on 18 December:
1. The supply reading has crossed to normalising by the 18th.
2. The equity-structure reading still shows a breakdown on the 18th.
3. The 2-year Treasury yield stays above 4.65% on every session until then (it closed Friday at 4.74%).

Any of them can fail. I'll post how they resolved either way.

Sources: Federal Reserve, BLS, US Treasury; market moves as widely reported. Independent research commentary from a framework in development. Not investment advice, and not a recommendation to buy or sell anything.

#Macro #FixedIncome #Inflation #Research

Attach `card-v2.png`.

---

## 2c · RegimeVector company page: repost with commentary (build-phase version)

Commentary from [Your name], who is building RegimeVector.

This week the framework's reading moved to Stagflationary Pressure / Supply Easing after November core CPI, under three weekly checks that had all passed. Every check, passed or failed, stays on the record.

Systematic macro research in development. Commentary only; not investment advice.

---

## 1b · Personal post (licence-light version; superseded by 1c)

Three tests passed this week. The regime changed anyway.

For some months I've been building RegimeVector, an independent research platform. Every day it classifies the macro state across seven dimensions (risk, supply, inflation, policy, growth, the dollar and market structure) using fixed end-of-day rules. Every edition stays on one record. This week shows why I built it that way.

What happened:

• Wednesday: the Fed raised rates 25bp to 4.00–4.25%, 12–0. Long Treasury yields fell, and the 10-year closed back below 5%.

• Thursday: November core CPI came in at 2.9%, up from 2.6% in the last available print (there was no October release). Our classification moved from Disinflation / Hawkish Pivot, where it had held for 22 sessions, to Stagflationary Pressure / Supply Easing. Inflation, risk and market structure all changed on the same day.

• The market read it as a growth scare, not a rates shock. US equities fell almost 3% in a broad sell-off and volatility jumped. Meanwhile the 2-year Treasury yield was unchanged and the 10-year rose just 1bp.

• Friday: oil fell about 6% after a non-binding House war-powers vote, to its lowest since August. That puts it close to the level where our framework would call the supply shock normalising, with no executed de-escalation behind the move.

Each week we pre-register a few dated tests, each with an explicit pass/fail rule. Last week had three: a December hike, the 2-year holding above 4.70%, and our supply reading staying "easing". All three confirmed. The regime still changed underneath them, on a monthly print no weekly test could reach. A clean sweep tells you about the tests, not about the regime. Both go on the record.

This week's tests resolve on 18 December:
1. Our supply reading has crossed to normalising by the 18th.
2. Our equity-structure reading still shows a breakdown on the 18th.
3. The 2-year Treasury yield stays above 4.65% on every session until then.

Any of them can fail, and if they do, that stays on the record too.

RegimeVector is in private development. I'm sharing selected work as access opens to a small number of investment and research teams. If a governed, testable macro read would be useful to your desk, I'd welcome a conversation.

Sources: Federal Reserve, BLS, US Treasury; market moves as widely reported. Descriptive research, not investment advice. The weekly tests are research tests of a classifier, not trades or allocations.

#Macro #CrossAsset #FixedIncome #Markets #Research

(Superseded: 1b still ends with a commercial invitation.)

---

## 1 · Personal post (original, superseded by 1b)

Three tests passed this week. The regime changed anyway.

For some months I've been building RegimeVector, an independent research platform. Every day it classifies the macro state across seven dimensions (risk, supply, inflation, policy, growth, the dollar and market structure) using fixed end-of-day rules. Every edition stays on one archive. This week shows why I built it that way.

What happened, at the close:

• Wed 9 Dec: the Fed raised rates 25bp to 4.00–4.25%, 12–0. Long yields fell, and the 10-year closed back below 5%.

• Thu 10 Dec: November core CPI came in at 2.9%, up from 2.6% in the last available print (there was no October release). The classification moved from Disinflation / Hawkish Pivot, where it had held for 22 sessions, to Stagflationary Pressure / Supply Easing. Inflation, risk and market structure all changed tag on the same day.

• The market read it as a growth scare, not a rates shock. The S&P 500 fell 2.9%, with 29 stocks up and 454 down, and the VIX hit 26.2. Meanwhile the 2-year was unchanged and the 10-year rose 1bp.

• Fri 11 Dec: oil fell 6% after a non-binding House war-powers vote, and February Brent closed at 84.77, its lowest since August. Our oil reference now sits $2.44 above the line where we would call the supply shock normalising, with no executed de-escalation behind the move.

Each week we pre-register a few dated tests, each with an explicit pass/fail rule. Last week had three: a December hike, the 2-year holding above 4.70, and supply staying "easing". All three confirmed. The regime still changed underneath them, on a monthly print no weekly test could reach. A clean sweep tells you about the tests, not about the regime. Both go on the record.

This week's tests resolve on 18 December:
1. Supply has crossed to normalising by the 18th.
2. The equity breakdown still holds on the 18th.
3. The 2-year stays above 4.65 on every session until then.

Any of them can fail, and if they do, that stays on the record too.

RegimeVector is in private development. I'm sharing selected work as access opens to a small number of investment and research teams. If a governed, testable macro read would be useful to your desk, I'd welcome a conversation.

Descriptive research, not investment advice. The weekly tests are research tests of a classifier, not trades or allocations.

#Macro #CrossAsset #FixedIncome #Markets #Research

---

## 2 · RegimeVector company page: repost with commentary (superseded by 2c)

Use LinkedIn's "Repost with your thoughts" on the personal post:

The first public note from [Your name], who leads RegimeVector.

This week the classification moved to Stagflationary Pressure / Supply Easing, under three pre-registered tests that had all passed. We publish the tests before the fact and keep the failures on the record. This week's three resolve on 18 December.

Independent macro research in private development · not investment advice.

---

## 3 · Posting notes

- **Timing.** Post the personal note first. Repost from the company page an hour or two later, so the original gathers its own engagement first.
- **First comment.** Not needed: 1c already promises the follow-up. On or after 18 Dec, post the resolution from that edition, pass or fail, in the same licence-light form.
- **Keep it non-commercial.** No links to the homepage or terminal, no pricing or access language, no "desk" or client framing. If the homepage draft (with its pricing section) is ever made public, the build-phase framing no longer holds.
- **Before publishing.** The homepage footer says public distribution is subject to launch and compliance review. This is the first public use of edition figures and of the positioning tests, so clear the text against that first.
- **Placeholder.** Replace [Your name] in the company commentary.
