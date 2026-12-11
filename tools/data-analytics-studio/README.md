# Data Analytics Studio: handover and system documentation

Everything a new session needs to pick this system up and keep building it.

| | |
|---|---|
| **The app** | `resources/data-analytics-studio.html`: one self-contained HTML file (HTML + CSS + JavaScript, about 1,850 lines) |
| **Live URL** | https://www.tictechtoelabs.com/resources/data-analytics-studio.html |
| **Visibility** | Personal tool. **Not linked from the site navigation** and marked `noindex, nofollow`. It is still public to anyone who has the link. |
| **Hosting** | Static site (GitHub Pages, `CNAME` = www.tictechtoelabs.com). Whatever is on `main` is live. |
| **Test kit** | `tools/data-analytics-studio/tests/` (see [Testing](#9-testing)) |
| **Dependencies** | SheetJS 0.18.5 (reads Excel), and the Anthropic TypeScript SDK 1.20.0, loaded only when Claude insights are used. Both come from cdn.jsdelivr.net. Charts are hand-written SVG. There is no build step. |

---

## 1. Starting a new session

Paste this into a new session to give it the context:

> I'm continuing work on my Data Analytics Studio at `resources/data-analytics-studio.html` in the tictechtoelabsweb repo. Read `tools/data-analytics-studio/README.md` first. It explains the architecture, the decisions made so far and how to run the test kit. Run the tests before and after any change.

Working rules agreed so far:
- Push to the session's development branch **and** to `main`; `main` is what goes live. No pull requests unless asked.
- Don't add the page to the site navigation.
- Never put an API key in the page or the repo. Each user pastes their own key into their own browser.
- Fixes must improve the **system** (data-agnostic logic), never tune the test data to make results look good. The user explicitly asked for this.
- Keep model names out of commit messages and code comments. The model ID string inside the API call is the only exception, because it's required.

---

## 2. What the system does

The user loads a CSV or Excel file and clicks **Start Analysis**. Four tabs are produced:

| Tab | Question | Contents |
|---|---|---|
| 1 · Descriptive | What happened? | **Claude card "what it means"** (optional), tiles (rows, columns, missing cells, duplicates), key takeaways, summary statistics table, marketing funnel (marketing types), distribution histogram, category breakdown |
| 2 · Diagnostic | Why did it happen? | **Claude card "why it happened"** (optional), correlation heatmap, strongest drivers, category effects, outliers, anomaly rows (with the spreadsheet row number), breakouts (social/email) |
| 3 · Predictive | What will happen? | **Claude card "what to expect"** (optional), time-series chart with forecast and likely range, weekly or yearly seasonality, model accuracy on unseen rows, notes on columns left out and why |
| 4 · Prescriptive | What should we do? | **Claude card "action plan"** (optional), goal selector (increase/decrease), ranked recommended actions (High/Medium/Ongoing), best time and best days to post, what-if simulator with "Show best mix" |

Above the tool sit the **6 file rules** (a compliance box) and a collapsible **"How to use this system"** guide with 6 steps.

The results toolbar has the metric picker and an **Export PDF** button (see [PDF export](#6b-pdf-export)).

### The 6 compliance rules (shown at the top of the page)
1. One header row at the top. 2. One record per row (no subtotal or total rows). 3. One table per sheet. 4. No merged cells. 5. One kind of value per column. 6. Descriptive column names.

The system handles these without the user cleaning them first: mixed date formats, `$` and `%` signs, `N/A` and `--`, inconsistent capitals and spelling, duplicate rows, typing errors, and the title rows, `#` notes and total rows that platform exports add.

---

## 3. Map of the file

Line numbers are approximate. Search for the section comment.

| Section (search for) | What's there |
|---|---|
| `<style>` (top) | All CSS. Colour variables in `:root`. The Claude card styles are under `/* Claude insights */`; the PDF layout is the `@media print` block after them |
| `<section class="card rules"` | The 6 rules box |
| `<details class="card howto"` | How-to guide |
| `Step 1 · Load your data` | Data type `#dtype`, platform `#platform`, file input, preview, `#mapbox` (column matching) |
| `<section id="results"` | Tabs and panels `#p-desc`, `#p-diag`, `#p-pred`, `#p-pres` |
| `Helpers` | `$`, `esc` (HTML escaping), `fmt`, `pct`, `signed`, stats (`describe`, `corr`, `solve`, `fitOLS`, `invDiag`, `r2`, `linFit`) |
| `Loading & profiling` | `toNum`, `toDate`, `dateOrder`, `profile`, `loadRows`, `loadSheet`, `tableFromAoA` (finds the header row and removes total rows) |
| `Data types, platforms and column matching` | `TYPES`, `ROLES`, `PLATFORMS`, `FORMULAS`, `PRIMARY_EXPOSURE`, `TARGETS`, `MKT_RESULT`, `BIG_RATE`, `autoMap`, `applyType`, `renderMapBox`, `initTypeControls` |
| `sample data` | `sampleRows()`: the "Load sample sales data" button |
| `Chart primitives` | SVG charts: `histogram`, `hbars`, `heatmap`, `lineChart`, `scatter`, tooltips |
| `Analysis` | `pickTarget`, `startAnalysis`, `renderAll` |
| `1. DESCRIPTIVE` | `renderDescriptive`, `FUNNELS`, `funnelCard`, `groupMean` |
| `2. DIAGNOSTIC` | `renderDiagnostic` |
| `3. PREDICTIVE` | `findLeaks`, `buildModel`, `timeSeries`, `forecast`, `renderPredictive` |
| `4. PRESCRIPTIVE` | `GOAL`, `defaultGoal`, `renderPrescriptive` (recommendations and simulator) |
| `Claude insights` | `AI`, `AI_KINDS`, `AI_TITLE`, `aiFacts`, `AI_SYSTEM`, `AI_TASK`, `aiMd`, `aiIdle`, `aiCard`, `aiWire`, `aiRun`, `aiMount`, `aiRefreshIdle`, `aiAuto` |
| `Wiring` | Event handlers: file input, drag and drop, sheet picker, Start button, metric picker, Export PDF (`#pdfBtn`), tabs |

### Global state
- `DATA`: the loaded table: `fname`, `n`, `rows`, `cols` (each has `name`, `type` numeric/category/date/id/text, `values`, `missing`, `unique`, `merged`, `calc`, `virtual`), `dup`/`dupCount`, `type`, `map`, `roleCol` (role id → column name), `kind` (column → exposure/action/money/cost/pct/ratio), `deriv` (how calculated columns were built), `dateName`, `primaryExposure`, `srcRow`, `skipped`, `totals`, `baseCols`.
- `MODEL`: the result of `buildModel(target)`: `form`, `predict`, `base`, `p0`, `effects`, `catEffects`, `others`, `leaks`, `anomalies`, `testR2`, `testMAE`, `fitR2`, `mae`, `nested`, `season`, `trend`, `tried`.
- `GOAL`: the increase/decrease choice per metric. `AI`: Claude settings, the key, cached outputs (`out`), running jobs (`busy`), the auto-run queue (`queued`, `gen`) and how many run at once (`parallel`).

---

## 4. Data pipeline

1. **Read the file.** CSV, TSV or TXT is parsed by hand; Excel goes through SheetJS. `tableFromAoA` finds the real header row, skipping title rows and `#` comment lines, and drops total and summary rows. It spots those by their label (Total, Grand total, Summary…) or by a sum check on the first and last rows. `srow(i)` maps back to the user's spreadsheet row number.
2. **Profile each column** (`profile`). It decides the column type and cleans values: currency and `%` signs, `N/A` and `--`, spelling and capital variants merged (reported in the takeaways). Dates come in many formats. Day/month order is detected per column. AM/PM and ISO times are read. GA4-style `yyyymmdd` numbers are read as dates. Times are snapped to midnight only if at least 90% are near midnight; otherwise `hasTime` is set. Numeric columns named like an ID become type `id` if all unique or above 1e12.
3. **Data type and column matching** (`applyType`). The chosen type (`TYPES`: general, sales, social, paid, email, web, ops) plus the platform (`PLATFORMS`, with extra column-name patterns per platform) map columns to roles (`ROLES`, using regexes) such as impressions, reach, clicks, spend, revenue, post_type and date. The user can fix any match in the Column matching box.
4. **Calculated metrics** (`FORMULAS`). For example engagement rate = engagements ÷ reach (or impressions) × 100, CTR, CPC, CPM, CPA, conversion rate, ROAS, open rate, click rate, CTOR, unsubscribe rate, and website engagement and conversion rates. If the export already has the metric, it is kept. It is re-derived only if it matches the parts to within 5%. This matters for LinkedIn, whose engagement rate counts clicks and follows. Rates are put on a 0–100 scale and renamed with " (%)".
5. **Virtual columns** for marketing types: "Day of week" and "Time of day" (4-hour blocks), taken from the date and time.
6. **Pick the metric** (`pickTarget`): the type's preferred target (`TARGETS`), otherwise a name heuristic. **Goal** (`defaultGoal`): costs, CPA, CPC, CPM, unsubscribes and bounces default to decrease; everything else to increase.

---

## 5. The analytics engine (`buildModel`)

- **Regression:** OLS on standardised features with a small ridge term. `invDiag` gives t-stats, with |t| ≥ 3 treated as strong evidence.
- **Inputs:** numeric columns, category columns (one-hot, against a base level), the time trend and seasonality (day of week or month of year). Nested categories, where for example each Store always has the same Region, are collapsed into the broader column.
- **Leaks and exclusions:** `findLeaks` removes columns the target is calculated from (such as Revenue ≈ Price × Units) and anything in `DATA.deriv`. For marketing types, other result columns (likes, clicks, views and so on) are excluded as levers: they happen at the same time as the target and aren't set in advance. The primary exposure (reach, impressions, delivered or sessions) stays in as a control. The exception is paid ads with spend, where impressions are excluded because they come from spend.
- **Model forms:** additive, multiplicative (log) and rate-based ('per' unit of exposure). The best is chosen by R² on held-out rows; 'per' gets a +0.01 tie preference.
- **Anomalies:** a residual above 5× a robust scale. The scale is the larger of the global robust SD and the group's own robust SD (`scaleFor`, for groups of 30 or more rows; this fixed the false alarms on noisy Google Ads Search). Anomalies are capped at 2% of rows, or 4% for social and email. For social and email, rows that far *beat* the prediction are **breakouts** (viral), not errors. Unit typos (off by ×1000) are recognised.
- **Forecast** (`forecast`): trend plus weekly or yearly seasonality, with a likely range. A trend is called flat if |t| < 2 or the total change is under 5%.
- **Prescriptive rules** (`renderPrescriptive`): up to three levers from significant effects. Spend gets "diminishing returns" wording when more spend lowers a rate. Exposure columns become context, not levers. Other cards cover the best category levels, best time to post and best days, breakouts, the trend and season, and data-quality fixes. They are sorted by priority: hi, md, lo.

---

## 6. Claude insights (added December 2026)

Optional, AI-written cards at the top of **all four tabs**: Descriptive ("what it means"), Diagnostic ("why it happened"), Predictive ("what to expect") and Prescriptive ("action plan"). The statistics engine above stays the source of truth: Claude interprets its figures, connects them, ranks them and writes the action plan. It also takes account of optional business context the user types in.

**They are written automatically** (since 11 December 2026): once a key is saved, clicking **Start Analysis** writes all four, with no extra click. `renderAll` calls `aiAuto()` after the four tabs are drawn, because the insights read the findings on every tab. `aiAuto()` also runs when the metric changes, when the goal changes (only the action plan is missing then) and when a key is saved after an analysis. Without a key nothing is sent and the SDK isn't loaded.

### How it works
- **Key handling:** the user pastes their own Anthropic API key (`sk-ant-…`) into the card. If "Remember on this device" is ticked, the key is stored in `localStorage` under `das.anthropicKey`; otherwise it lives in memory for the session. "Change or forget key" removes it, and a 401 response removes it automatically. **No key is ever in the code or the repo.**
- **Library:** the official Anthropic TypeScript SDK, loaded lazily on the first run with `import('https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.20.0/+esm')`. The client is built with `dangerouslyAllowBrowser: true`, which makes the SDK send the `anthropic-dangerous-direct-browser-access` header that browser calls need. This is acceptable only because each person uses their own key in their own browser.
- **Request** (in `aiRun`): `client.beta.messages.stream({ model: 'claude-opus-5-5', max_tokens: 16000, thinking: {type:'adaptive'}, output_config: {effort:'high'}, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', system: AI_SYSTEM, messages: [...] })`.
  - The model's thinking is always on. Effort defaults to medium, so it is set to `high` explicitly.
  - Text streams into the card. `finalMessage()` gives `stop_reason` and `usage`.
  - **Refusal fallback is enabled:** if the model declines, the API reruns the request on a fallback model in the same call. The status line then shows "answered by …".
  - `stop_reason: 'refusal'` shows a "declined" message, and `max_tokens` adds "cut off".
- **Queue** (`aiAuto`): runs at most `AI.parallel` = 2 insights at a time, to stay clear of rate limits; the others show "Queued". Each call bumps `AI.gen`, so a newer call takes over the queue and the old workers stop. Cached insights are skipped, so nothing is paid for twice.
- **Stale jobs:** when the metric or goal changes during a run, `aiMount` aborts the old job and drops it from `AI.busy`. Inside `aiRun`, `live()` stops a stale job from writing into the new card or clearing the new job.
- **What is sent** (`aiFacts`): data type, platform, row count, date range, the metric and goal, summary statistics per numeric column, the metric averaged by category (top 15 levels), the model's drivers and category effects with t-stats, the columns left out, anomaly and breakout counts, the simple correlation of each numeric column with the metric (top 10), the forecast summary (period, trend and its t-stat, weekly or yearly pattern, next and final forecast with likely range, fit), the takeaways already shown on the Descriptive, Diagnostic and Predictive tabs, the funnel note, and (Prescriptive only) the rule-based recommendations. The same figures go to every card; only the task differs. **No rows are sent.** Column names and category labels are sent. The page text says so (lede, footer and the card).
- **Prompts:** `AI_SYSTEM` (role, grounding rules, plain English, Markdown format, file labels treated as data) and `AI_TASK.desc` / `.diag` / `.pred` / `.pres` (section structure and word limits). Edit these to change the tone or structure.
- **Output rendering:** `aiMd` is a small Markdown renderer that **escapes everything first**, then supports `###` headings, bullets, numbered lists, bold and italic. Model output can never inject HTML; this is tested.
- **Caching:** results are cached in memory per file, type, metric and goal (`aiKey`), so switching tabs, re-running the same analysis, or flipping the goal or metric and back keeps them without a new call. "Regenerate" makes a fresh call for one card (use it after typing business context, which is shared by all four boxes). A **Stop** button aborts a running stream. Changing the metric aborts a stream that belongs to the old metric.
- **Cost:** about $0.04–0.06 per insight, so about $0.15–0.25 per analysis for all four, at $4 / $20 per million input/output tokens. Each prompt is about 2–3k tokens and each answer about 1k plus thinking. A metric change costs another four; a goal change one. The status line shows an estimate from the input and output token counts.

### To change it
- Model: `AI.model`. Effort: `output_config.effort` in `aiRun`. SDK version: `AI.sdkUrl` (also bump `tests/package.json`).
- Something more to send: add it in `aiFacts`. Keep it aggregated.
- How many run at once: `AI.parallel`. Card titles: `AI_TITLE`. Wording of the idle and queued status: `aiIdle`.
- To stop auto-running and go back to click-only: remove the `aiAuto()` calls (in `renderAll`, the goal selector and `.aisave`).

### Errors handled
Bad key format (checked before sending), 401 (key cleared, queue stops), 403 (key not allowed to use the model), 429 (rate limit), connection failure, the SDK failing to load (offline or an ad blocker), user abort, refusal, and truncation.

## 6b. PDF export

The **Export PDF** button (`#pdfBtn`, next to the metric picker) opens the browser's print window, where the user picks "Save as PDF". The print route keeps text and charts as sharp vector output, needs no library, and works offline. A JavaScript PDF library would turn the page into a picture.
- The `@media print` block lays out the report: all four panels one after another, each on a new page under a heading ("1 · Descriptive: what happened?" and so on, via `::before`). The Claude insight leads each section.
- **Hidden in print:** site header, intro, rules, how-to, upload step, tabs, footer, the key and context boxes, the Claude buttons, error lines, empty Claude cards and cards still being written (`.ai.running`). Dropdowns print as plain text.
- The report line (`#printMeta`) adds data type, platform, metric, goal and export time. `document.title` becomes `Data Analytics Report - <file> - <metric>`, which Chrome and Edge use as the PDF file name. It is restored on `afterprint`.
- If insights are still being written, the button asks first. Cancel waits; OK exports without them.
- Chart cards don't split across pages; long text and table cards flow on, with rows and list items kept whole. Tables wrap and shrink to fit A4.

---

## 7. Supported data types and platforms

| Type | Unit | Platforms |
|---|---|---|
| General (any table) | row | – |
| Sales & revenue | row | – |
| Social media (organic) | post | Meta Business Suite (FB & IG), LinkedIn Page, TikTok, YouTube Studio, X, Pinterest, Threads, Hootsuite, Buffer, Sprout Social, Later, Other |
| Paid advertising | row | Meta Ads Manager, LinkedIn Campaign Manager, TikTok Ads, Google Ads, Snapchat Ads, Pinterest Ads, X Ads, Other |
| Email marketing | email | Mailchimp, Klaviyo, HubSpot, Brevo, ActiveCampaign, Campaign Monitor, Other |
| Website analytics | row | GA4, Adobe Analytics, Matomo, Shopify analytics, Other |
| Operations & cost | row | – |

**To add a platform:** add `['id','Label',{role:['extra column name patterns']}]` to `PLATFORMS[type]`, then test it with a synthetic export (see `marketing/gen3.py` for the pattern).

---

## 8. Decision log (why things are the way they are)

- **The system is fixed, never the data.** Every bug found by a test was fixed in general logic, and synthetic files mimic real platform exports, warts and all.
- **Standard template vs. auto-handling:** the decision was to keep auto-handling and add the 6 rules for what can't be fixed automatically.
- **Removed or changed after testing:**
  - A big Post ID was read as a number, so IDs became their own column type.
  - "Conv. value / cost" defaulted to decrease, so role-based goals now take priority.
  - LinkedIn's engagement rate was re-derived wrongly, so a provided rate is now kept unless it matches the parts.
  - GA4 channel ranking was wrong under the additive model, so the rate-based 'per' form was added.
  - Google Ads showed false alarms on Search, so noise is now measured per group.
  - Recommendations were not in priority order, so they are now sorted.
- **Claude insights are opt-in and added on top:** the engine still works offline and free. Claude gets aggregates only, so a file's rows never leave the browser.

---

## 9. Testing

All tests use Playwright with Chromium. In Claude Code cloud sessions, Chromium is pre-installed and `require('playwright')` works. **On a Windows PC:** add `npm install playwright --no-save` and `npx playwright install chromium` after `npm install`, and run the Python scorers with `uv run --no-project --with numpy --with pandas python <script>.py` if Python isn't installed. The scorers read UTF-8 explicitly, so Windows' default code page doesn't break the checks. They load the page from disk and serve SheetJS and the SDK from local `node_modules` (the sandbox can't reach the CDN).

```bash
cd tools/data-analytics-studio/tests
npm install            # xlsx, @anthropic-ai/sdk 1.20.0, esbuild
npm run build-sdk      # bundles the SDK to sdk.mjs (stands in for the jsDelivr +esm file in tests)

node smoke.js                                             # sales sample + Q3 CSV/XLSX, all tabs, simulator, tooltip; expect only the blocked-font console error

# Marketing suite: 6 synthetic platform exports, 29 checks
cd marketing
node run3.js IG_posts_MetaBusinessSuite.csv social fbig Asia/Singapore
node run3.js LinkedIn_page_posts.xlsx social linkedin Asia/Singapore
node run3.js Meta_Ads_adsets_daily.csv paid metaads Asia/Singapore
node run3.js GoogleAds_campaign_report.csv paid gads Asia/Singapore
node run3.js Mailchimp_campaigns.csv email mailchimp Asia/Singapore
node run3.js GA4_traffic_acquisition.csv web ga4 Asia/Singapore
python3 score4.py                                         # expect 29 PASS

# Retail stress test (11k rows, 15 planted anomalies) and operations (4 years monthly, 6 unit typos)
cd ../retail && node run.js Q3_2026_retail_sales.csv && python3 score2.py
cd ../ops && node run.js Delivery_Ops_2022-2025.csv no Asia/Singapore && node run.js Delivery_Ops_2022-2025.xlsx no Asia/Singapore && python3 score3.py
#   (run.js args: file, "shots" for screenshots or anything else, timezone)
#   For the 110k-row speed test: python3 gen.py (regenerates big_110k.csv), then node run.js big_110k.csv

# Claude insights + PDF export (mocked API, no key or cost): 32 PASS lines; writes out-report.pdf to look at
cd ../ai && node ai.js
```

What `ai/ai.js` checks: cards appear on all four tabs. With no key, nothing is loaded or sent. A bad key format is rejected. Saving a key after an analysis writes all four (one call each, never more than two at a time, "Queued" shown), and a saved key makes Start Analysis alone write all four. The request settings are model, adaptive thinking, high effort, `fallbacks: 'default'`, the fallback beta header, the browser header and streaming. No raw post IDs are sent. Diagnostic and Predictive get the correlations and forecast; only Prescriptive gets the rule-based recommendations. Markdown renders, and each card shows its own text. Numbered actions keep counting 1, 2, 3 when Claude puts Test/Success bullets under each (nested or not); a real export once showed 1, 1, 1. HTML in the output is escaped (XSS). Re-running the same analysis makes no new calls. Business context is included and mirrored to all boxes. A goal change auto-writes only the action plan, and flipping back restores it without a call. A metric change starts two, and switching back aborts them without their late text reaching the cards or the cache. A fallback model is reported. A refusal message appears and earlier output is kept. Export PDF calls print with the right title and report line. The print layout shows all four panels and insights with no controls (and saves `out-report.pdf`). Exporting while an insight is being written asks first. Stop works. A 401 clears the key on every card.

`smoke.js` scrolls the forecast chart into view before hovering, because the Claude card above it pushes it below a 900 px window.

`baseline-results/` holds JSON results from before the marketing work, for comparing the retail and ops numbers. The `gen*.py` scripts regenerate each data set, and the `truth*.json` files hold the planted "true" patterns the scorers check against.

### Expected results (December 2026)
- **Marketing:** 29/29.
  - Instagram: order Reels > Carousels > Images; best time 16:00–20:00; Sat & Sun; 6/6 breakouts.
  - LinkedIn: Document > Video > Image > Text; Tue, Wed & Thu.
  - Meta Ads: Retargeting > Lookalike > Prospecting; more spend lowers ROAS.
  - Google Ads: Search first, 0 false alarms.
  - Mailchimp: Customers > Newsletter > Leads; 08:00–12:00; Tue & Thu.
  - GA4: Email > Paid Search > … > Organic Social; 24-day forecast with average daily error 11.0% and 22 of 24 days in band.
- **Retail Q3:** Revenue model explains 84% on unseen rows, 15/15 anomalies, 25 duplicates, weekly pattern Sat & Sun high.
- **Ops:** Operating_Cost model explains 98%, 6/6 unit typos caught, yearly pattern with Dec high.
- **Claude insights and PDF export:** 32/32 mocked checks pass. **Live test passed on 11 December 2026** (before the four-card version): with a real key on the live page, the SDK loaded from jsDelivr's `+esm` build and both the Descriptive and Prescriptive cards generated. The A4 PDF of the Instagram test file is 11 pages.

---

## 10. Known limitations and ideas for next steps

- If the jsDelivr `+esm` import of the SDK ever stops working in the browser, switch `AI.sdkUrl` to `https://esm.sh/@anthropic-ai/sdk@1.20.0`.
- The page is public. Anyone with the link can use it with *their own* key; no one can use the owner's key.
- One target metric at a time, and one table per sheet.
- The model is linear (with log and rate forms). It shows association, not causation, and the page says so.
- Possible additions:
  - A "chat about this data" follow-up box.
  - More platforms (Reddit Ads, Amazon Ads, Bing Ads).
  - Month-over-month comparison of two files.
  - A saved history of insights.
