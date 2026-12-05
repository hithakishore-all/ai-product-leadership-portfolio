# Changelog

## 2.0.0 (2026-12-04)

- **Private Company Primer** (Diligence → Company Primer): the seven-section brief a VP reads before a CEO call, generated from a researched pack. Company overview; market sizing with sourced inputs and visible formulas; competitive landscape with VC raised in the last 3 years and founding years; public comps and M&A multiples; G2/Capterra sentiment; AI readiness (Leading / Developing / Lagging from scored product, tech and org signals); bull case, bear case, diligence areas and questions for the deal team. One printable landscape page per section.
- **Autire** pack (Serent Capital, March 2026): 26 claims and 60 public sources, a full primer section and an AI landscape (4 capabilities in use, 5 competitors' AI, 5 ranked options). ARR, retention, margin, burn and customers stay Missing.
- New engine functions in Python and JavaScript: `primer_market`, `primer_comps`, `primer_transactions`, `primer_funding`, `primer_reviews`, `ai_readiness`, `primer_computed`.
- New object `primer__c`, endpoint `GET /api/accounts/{slug}/primer`, pack section `primer` with its own validator rules.
- 61 automated tests (45 server, 16 browser) plus Primer checks in the end-to-end browser test.

## 1.3.0 (2026-11-01)

- **AI landscape tab** in Company 360 for researched companies: AI the company already ships or has announced, what competitors ship (every row sourced), and recommended AI growth options, each labelled Inferred with the evidence behind it, ranked by priority (2 × impact − effort) and shown on an impact × effort matrix.
- ParentSquare: 9 AI capabilities (7 live, 2 announced), SchoolStatus and Onflo as AI competitors, 6 recommendations led by chronic-absence early warning. ClearOps: ServiceNow Now Assist as the competitor, 3 recommendations.
- New object `ai_signal__c`, endpoint `GET /api/accounts/{slug}/ai-landscape`, pack section `ai_landscape`.
- 50 automated tests (37 server, 13 browser).

## 1.2.0 (2026-11-01)

- **Value creation for sponsors:** new **Add-on Screener** (buy-and-build ranking with adjustable weights, sourced facts and scored reasoning) and **Exit Readiness** (buyer-diligence checklist, readiness score, holding period vs a comparable exit, sale-prep plan). Both run live and offline.
- **ParentSquare** pack: a real Serent Capital company with 32 claims from 18 public sources and six researched add-on candidates.
- Packs can describe companies outside the six tracked segments and rounds with undisclosed amounts.
- New object `addon_target__c`; endpoints `POST /api/accounts/{slug}/addons` and `GET /api/accounts/{slug}/exit-readiness`.
- 46 automated tests (34 server, 12 browser).

## 1.1.0 (2026-10-31)

- **Live research:** **✦ Research a company** in Company 360 starts a Claude research agent with web search. It builds a company pack, the validator checks it (every source must be a page the agent actually found; private metrics stay missing), and it's imported into Postgres and saved to `packs/`.
- New endpoints: `GET /api/research/status`, `POST /api/research`, `GET /api/research/{job_id}`.
- Optional settings `ANTHROPIC_API_KEY` and `RESEARCH_MODEL`. Without a key everything else works as before.
- 6 new tests using a scripted fake of the API (38 in total).

## 1.0.0 (2026-10-29)

First public release.

- **Discover:** Opportunity Radar ranks six AI sub-segments on an inflection index, with mega-rounds included or excluded; Capital Flows; Market Map.
- **Qualify:** Fund Thesis as editable rules; Deal Pipeline with stage changes audited in `opportunity_field_history`; Company 360 with an evidence board.
- **Decide:** Underwriting (TAM/SAM/SOM, VC exit scenarios), rule-based recommendation, bear case, IC memo draft.
- **PE mode:** Crestline Field Systems with LBO-lite and EBITDA-adjustment acceptance.
- **Signature story:** HelioOps NRR recomputed at 113.0% from 16 customer rows against a 124% claim; both values kept until a reviewer resolves them.
- **Full stack:** PostgreSQL with a Salesforce-shaped schema (13 objects), FastAPI service, React UI built into one self-contained HTML file that also runs offline.
- **Company packs:** import real companies researched from public sources; ClearOps (Munich, €8.6M Series A) included.
- **Tooling:** `make doctor` environment checks, one-command setup, 32 automated tests plus an end-to-end browser test.
