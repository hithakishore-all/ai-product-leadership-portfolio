# Conviction AI

**From identifying market opportunities to evidence-backed investment decisions.**

Conviction AI is an investment-intelligence workspace for venture capital and private equity teams. It follows one deal from "which market is inflecting?" to "should we take this to investment committee?", and at every step it shows where each number came from. When a company's pitch deck says one thing and its own data says another, the app keeps both values side by side, recomputes the metric from source rows, drafts the question for the CFO and holds the deal back from IC until a person resolves it.

![Conviction AI: the claimed 124% NRR recomputed at 113% from customer-level rows stored in Postgres](docs/screenshots/03-nrr-contradiction.png)

> **Demo data.** HelioOps, Crestline and every other demo company, fund, round and metric are **fictional**. The exceptions are **ClearOps**, **ParentSquare** and **Autire**, real companies researched from public sources: every fact links to the page it came from, and anything not public is shown as *Missing*. Nothing here is investment advice, and no paid data provider is connected.

> **New in 2.0: Private Company Primer.** A seven-section primer on **Autire** (Serent Capital, March 2026) for a VP the night before a CEO call: overview, market sizing with formulas, competitors and funding, public comps and M&A multiples, review sentiment, AI readiness, bull/bear and diligence. 60 public sources, every number linked, one printable page per section. [Jump to it](#private-company-primer-v20) · **[Live demo](https://claude.ai/artifact/1szn86rHK3UUQPL5r8kSvk)** (bundled data, opens on the primer).

## Contents

- [Why this exists](#why-this-exists)
- [Try it in 2 minutes](#try-it-in-2-minutes)
- [Three ways to run it](#three-ways-to-run-it)
- [Using the UI: the 5-minute walkthrough](#using-the-ui-the-5-minute-walkthrough)
- [The demo companies](#the-demo-companies)
- [How it works](#how-it-works)
- [Private Company Primer (v2.0)](#private-company-primer-v20)
- [Value creation: buy-and-build and exit readiness](#value-creation-buy-and-build-and-exit-readiness)
- [Data model](#data-model)
- [Real companies: company packs](#real-companies-company-packs)
- [Full setup](#full-setup)
- [Configuration reference](#configuration-reference)
- [HTTP API](#http-api)
- [Testing](#testing)
- [Project layout](#project-layout)
- [Security and data handling](#security-and-data-handling)
- [Troubleshooting](#troubleshooting)
- [FAQ and limitations](#faq-and-limitations)
- [Roadmap](#roadmap)
- [License](#license)

## Why this exists

Capital is concentrating in AI faster than investment teams can check the stories that attract it.

- **82.7%** of US venture deal value in the first nine months of 2026 went to AI companies ([PitchBook-NVCA Venture Monitor, Q3 2026, via SiliconANGLE](https://siliconangle.com/?p=849755)). When most of the money chases one theme, the hard question stops being "is AI growing?" and becomes "which sub-segment is actually being adopted, and is this company's traction real?"
- The share of PE and VC firms using AI to make investment decisions roughly doubled in a year, **from 13% to 28%**, and **57%** of investors spend 21 or more hours a week on deal research ([Affinity 2026 private capital predictions, 275 investors](https://affinity.co/blog/2026-private-capital-predictions)).

Most AI tools for investors make research faster: summarise the deck, draft the memo. Faster isn't the problem. A deck that claims 124% net revenue retention will produce a confident memo that says 124%. The expensive mistakes come from metrics that were never checked, private numbers that were guessed, and conflicting sources where one quietly overwrote the other.

Conviction AI is built around the opposite job: **make the evidence visible and make the gaps impossible to miss.**

| Principle | What it means in the product |
| --- | --- |
| The model never does the math | Every figure (NRR, GRR, runway, TAM, MOIC, IRR, the inflection index, LBO returns) comes from a tested, deterministic engine in [`backend/app/engine.py`](backend/app/engine.py) and its twin [`web/src/engine.js`](web/src/engine.js). Language is for explaining, not calculating. |
| Conflicts are kept, never overwritten | When two sources disagree, both values stay in `evidence_claim__c` with status *Disputed*. A reviewer records a resolution; the original value is still kept. |
| Unknown is shown as unknown | A missing metric shows as *Missing*. It never counts as a pass or gets a default score. |
| Coverage is separate from score | A company can score well and still be blocked because only 3 of 10 critical claims are evidenced. |
| Humans own decisions | Every pipeline stage change is a person's action, recorded in `opportunity_field_history` with who and when. |
| CRM-shaped from day one | The database mirrors Salesforce objects, so a firm already on Salesforce could sync it field for field. |

## Try it in 2 minutes

You only need a browser. The UI is one self-contained HTML file with the demo data bundled in.

**Option A: get just this folder with git**

```bash
git clone --filter=blob:none --sparse https://github.com/hithakishore-all/ai-product-leadership-portfolio.git
cd ai-product-leadership-portfolio
git sparse-checkout set ConvictionAI
cd ConvictionAI
open web/dist/index.html        # Mac. On Windows: start web\dist\index.html
```

**Option B: no git**

On the repository page, choose **Code → Download ZIP**, unzip it, open the `ConvictionAI` folder and double-click `web/dist/index.html`.

That's the **offline demo**: every screen works, and your changes (deal moves, resolutions, uploaded cohort CSVs) are saved in your browser. To run it on a real database instead, see [Full setup](#full-setup); it takes about ten minutes.

| | |
| --- | --- |
| ![Overview](docs/screenshots/01-overview.png) | ![Opportunity Radar](docs/screenshots/02-opportunity-radar.png) |
| **Overview**: what changed this week across markets, deals and evidence | **Opportunity Radar**: segments ranked by an inflection index, with or without the mega-rounds |
| ![Researched company](docs/screenshots/07-researched-company-clearops.png) | ![LBO-lite](docs/screenshots/08-pe-lbo-lite.png) |
| **Researched company**: ClearOps built only from public sources, gaps marked *Missing* | **PE mode**: LBO-lite showing how much of the return rests on unverified EBITDA |

## Three ways to run it

| Mode | What you need | What you get | Start with |
| --- | --- | --- | --- |
| **Offline demo** | A browser | All screens, bundled demo data, changes saved in your browser | `open web/dist/index.html` |
| **Full stack (live)** | Postgres, Python 3.9+, Node 18+ | UI served by FastAPI, every read and write goes to Postgres, cohort CSV upload, company-pack import, audit trail, API docs at `/docs` | `make doctor` → `make setup` → `make db` → `make run` |
| **Live research** (optional) | Full stack + an [Anthropic API key](https://console.anthropic.com) | Type any company name; a Claude research agent searches the web and builds a sourced company pack in 1–3 minutes | Add `ANTHROPIC_API_KEY` to `.env`, restart `make run` |
| **Developer** | Same as full stack | Edit `web/src`, rebuild the single HTML file, run 50 automated tests | `make build`, `make test` |

The UI decides its mode by itself. Served by the API at `http://localhost:8000`, the top-right badge reads **● Live · Postgres via API**. Opened as a file, it reads **Offline**. The screens and the design are identical in both.

## Using the UI: the 5-minute walkthrough

The left navigation follows the investment workflow: **Discover → Qualify → Decide**. The top bar switches funds and between **Growth VC** and **PE Buyout** mode, and holds an *Ask Conviction* box that answers questions about the workspace with citations.

1. **Overview.** The change feed: which segment moved, which deal changed stage, which claim is disputed.
2. **Opportunity Radar.** Six AI sub-segments scored on an inflection index (adoption 25%, technology 20%, funding 15%, white space 15%, catalysts 15%, talent 10%). Under **Mega-rounds**, choose **Exclude top 1** or **Exclude top 5**. With the five largest rounds removed, Physical Operations AI overtakes Enterprise Agent Security for #1: a lot of the "momentum" was a few giant rounds.
3. **Capital Flows** and **Market Map.** Which investors are writing checks where, and the companies in each segment.
4. **Fund Thesis.** The fund's mandate as rules: sectors, stages, check size, minimum growth, minimum NRR, maximum customer concentration, minimum runway. Edit them and every deal re-scores.
5. **Deal Pipeline.** Opportunities by stage. Moving a card is saved to Postgres with an audit record ([screenshot](docs/screenshots/04-deal-pipeline.png)).
6. **Company 360 → HelioOps.** Click **Load synthetic HelioOps data room**. Sixteen customer rows load from `customer_arr__c` and the engine recomputes NRR at **113.0%** against the deck's **124%**. The red banner holds both values and the +11.0 pp gap. **Inspect evidence chain** shows the formula and the rows. On the **Cohort data** tab you can upload your own CSV (`customer,opening_arr,ending_arr`) and watch it recompute.
7. **Underwriting.** Bottom-up TAM/SAM/SOM and VC exit scenarios (MOIC and IRR) from editable assumptions.
8. **Decision & IC Memo.** The recommendation is rule-based: *More diligence* below 65% evidence coverage, *Advance with conditions* while blockers remain or coverage is below 85%, *Advance to IC* only when both clear. Click **Make the bear case**, then **Prepare IC memo** for a sourced draft ([bear case](docs/screenshots/05-decision-bear-case.png) · [memo](docs/screenshots/06-ic-memo.png)).
9. **PE mode.** Switch to **PE Buyout**. Crestline Field Systems replaces HelioOps; the question becomes "can we buy durable cash flow at a price that returns capital?" In **LBO-lite**, tick which EBITDA adjustments you accept: pricing the deal on seller-adjusted EBITDA while accepting only $9.4M cuts IRR from 15.9% to 9.9% and pushes leverage to 4.68x against a 4.0x cap.
10. **Researched company.** In Company 360, choose **ClearOps · researched** from the company picker (live mode). Everything shown came from five public sources; six critical metrics are *Missing* and three facts are *Disputed*, so coverage is 30% and the recommendation is *More diligence*. **Copy data-room request** lists exactly what to ask the company for.
11. **Research any company live** (needs an API key). In Company 360, click **✦ Research a company**, type a name (and an optional hint such as city or sector) and click **Start research**. The agent log shows each web search as it happens. When it finishes, **Open in Company 360** shows the new company with every fact linked, private financials *Missing*, and the recommendation *More diligence*. The pack is also saved to `packs/` so it survives **Reset demo** ([screenshot](docs/screenshots/09-live-research.png)).
12. **AI landscape.** On a researched company (ClearOps or ParentSquare), open the **AI landscape** tab: the AI it already ships and what's planned, what competitors ship (all sourced), and recommended AI growth options ranked by impact and effort on a quick-win / big-bet matrix. Recommendations are labelled *Inferred* and each cites the evidence behind it ([screenshot](docs/screenshots/13-ai-landscape.png)).
13. **Company Primer (v2.0).** Open **Diligence → Company Primer**: the seven-section primer on Autire. Jump between sections with the chips, hover any [n] to see its source, then **Print / Save as PDF** for the one-page-per-section version ([screenshot](docs/screenshots/14-primer-autire.png)).
13. **Value creation (sponsor view).** Under **Value creation**, open **Add-on Screener** and **Exit Readiness** for ParentSquare, a real Serent Capital company. See the next section. Both work offline too.

**Reset demo** (bottom left) puts everything back. In live mode it reseeds Postgres.

A longer, timed presenter script is in [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md).

## The demo companies

| Company | Type | Role in the demo | Real? |
| --- | --- | --- | --- |
| **HelioOps** | Startup · Series B · Physical Operations AI | The signature story: 124% claimed NRR vs 113% recomputed | Fictional |
| **Crestline Field Systems** | PE Target · Buyout | PE mode: EBITDA adjustments, leverage, LBO-lite | Fictional |
| **Tracewell, Servient, KeyPath AI, ThermaGrid, PriorAuth Labs** | Startups in the pipeline | Pipeline stages, fund-fit rules, a passed deal | Fictional |
| 15 more startups and 8 investors | Startups and Investor accounts | Market map and capital flows | Fictional |
| **ClearOps** (Munich) | Startup · Series A · Parts & Service Orchestration | A real company built from public sources: €8.6M Series A (May 2026) led by Hitachi Ventures with Schoeller Group and Barkawi Group | **Real, sourced** |
| Hitachi Ventures, Schoeller Group, Barkawi Group | Investor accounts | ClearOps's round participants | Real, sourced |
| **ParentSquare** (Goleta, CA) | PE-backed growth company · K-12 family engagement | A sponsor-backed company tracked by Fund IV: Serent Capital's 2021 growth investment (amount undisclosed), the 2023 Remind acquisition, 444% three-year revenue growth per Inc. 5000. Sits outside the six AI segments, so it doesn't move the Radar ([screenshot](docs/screenshots/10-researched-company-parentsquare.png)) | **Real, sourced** |
| Serent Capital | Investor account | ParentSquare's sponsor | Real, sourced |

Funds: **Fund II · Growth** (Growth VC) and **Fund IV · Buyout** (PE). The demo date is **Sep 30, 2026**.

## How it works

```mermaid
flowchart LR
  subgraph Browser
    UI["React UI<br/>one self-contained index.html"]
    FX["Bundled fixtures<br/>(offline mode)"]
    JE["engine.js<br/>deterministic math"]
  end
  subgraph Server["FastAPI (backend/app)"]
    API["main.py<br/>/api/* endpoints"]
    PE["engine.py<br/>deterministic math"]
    PK["packs.py<br/>validate + import"]
  end
  DB[("PostgreSQL<br/>Salesforce-shaped schema")]
  PACKS["packs/*.json<br/>researched companies"]

  UI -- "api.js (only file that calls the server)" --> API
  UI -. "opened as a file" .-> FX
  UI --> JE
  API --> PE
  API --> DB
  PK --> DB
  PACKS --> PK
```

| Stage | What happens | Where |
| --- | --- | --- |
| 1. Seed | `make db` exports the demo fixtures to `db/seed.json`, rebuilds the schema and loads it, then imports every pack in `packs/` | `scripts/export-seed.mjs`, `backend/seed.py` |
| 2. Serve | FastAPI serves the single HTML file at `/` and JSON at `/api/*` | `backend/app/main.py` |
| 3. Detect mode | The UI calls `/api/health`; if the database answers, it switches to live mode | `web/src/app.jsx`, `web/src/api.js` |
| 4. Read | Screens ask for Salesforce-named objects; `api.js` maps them to the shapes the screens already use | `web/src/api.js` |
| 5. Compute | Retention, returns and rankings are computed from rows by the deterministic engine, never by a language model | `engine.py`, `engine.js` |
| 6. Write | Stage changes, claim resolutions, cohort uploads and pack imports write to Postgres; stage changes also write `opportunity_field_history` | `main.py` |
| 7. Decide | Coverage, blockers and fund-fit rules produce a rule-based recommendation for a human to act on | `web/src/model.js` |

The full component and sequence diagrams, and the reasons behind each design decision, are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

![Architecture](docs/architecture.svg)

## Private Company Primer (v2.0)

**Diligence → Company Primer** builds the brief a VP reads the night before a CEO call, from a researched company pack. The first one is **Autire**, a Serent Capital portfolio company (EBP audit software for CPA firms).

![Private Company Primer: Autire](docs/screenshots/14-primer-autire.png)

| Section | What it shows | Where the numbers come from |
| --- | --- | --- |
| 1. Company overview | What it does, plans covered, founder and CTO, ownership, business model, timeline; disputed facts kept side by side | Press releases, company site captures, CB Insights |
| 2. Market & customers | Plans audited per year, audit fee pool, software TAM, downside case, auditor hours; growth; who does the audits; tailwinds and headwinds | **Sourced inputs × engine formulas.** 86,863 plans × $750 per plan ≈ $65.1M software TAM; × $8,000–$20,000 fees ≈ $0.69–1.74B fee pool |
| 3. Competitive landscape | EBP specialists, AI audit platforms, incumbent suites, firm-built tools; VC raised in the last 3 years; founding years; AI releases | Funding releases, CB Insights; undisclosed rounds are counted, never estimated |
| 4. Comps & M&A | Six public comps with dated LTM EV/Revenue (median 3.6x); SafeSend 10.0x, AuditBoard ≈15x | multiples.vc (FactSet/Morningstar); deal releases |
| 5. Review sentiment | Autire: no G2/Capterra reviews (shown as Missing, never zero); DataSnipper, Fieldguide, Caseware with weighted ratings, pros and cons | G2, Capterra, Software Advice |
| 6. AI readiness | 10 signals across product, tech stack and organization, scored 0–2 → **Developing** (12/20) | Each signal sourced; the label is computed |
| 7. Bull, bear & diligence | Five points each way and six diligence asks, plus 3–5 questions for the deal team | Analyst judgment (tagged Inferred) over linked facts |

- **No LLM arithmetic.** The pack holds only researched inputs; `engine.primer_computed` (Python) and `primerComputed` (JavaScript) compute every estimate, tested to give the same numbers.
- **The validator** rejects a primer number without a source, a Missing item with a value, an AI readiness score out of range, a bull/bear point with no evidence, or fewer than 3 questions.
- **Print / Save as PDF** gives a cover page and one landscape page per section, with the source list at the end.
- Works live (`GET /api/accounts/autire/primer`) and offline (bundled pack, same math). Autire also appears in Company 360 with its evidence board and AI landscape tab.

## Value creation: buy-and-build and exit readiness

A growth-equity sponsor makes money after the deal: buying add-ons that make the platform worth more, and selling when the company is ready. Two screens apply the same evidence rules to those decisions, using ParentSquare (Serent Capital's 2021 growth investment) and six real candidates researched from public sources.

| | |
| --- | --- |
| ![Add-on Screener](docs/screenshots/11-addon-screener.png) | ![Exit Readiness](docs/screenshots/12-exit-readiness.png) |
| **Add-on Screener**: candidates ranked on product gap, cross-sell, availability, integration and size. Facts are sourced; the 1–5 scores are analyst judgments with their reasoning. Move the weights and the ranking recomputes | **Exit Readiness**: 13 items a buyer's diligence asks for, scored from the evidence on file (17% on public evidence), the sponsor's holding period against Serent's KEV Group exit, and a sale-prep plan ordered by what matters most |

- Default ranking: Onflo (formerly K12 Insight) 75, Edlio 66, Apptegy 62, Bloomz 57, SchoolStatus 40. KEV Group is listed as a partner and comparable exit, not a target: Serent sold it to Five Arrows in February 2025.
- Formulas: add-on score = weighted average of the five scores on 0–100; readiness = weighted credit per item (verified 100%, third-party 75%, company-reported 50%, inferred 25%, missing 0%). Both are in `engine.py` and `engine.js`, tested to give the same numbers.
- Data: an `addon_targets` section in [`packs/parentsquare.json`](packs/parentsquare.json) becomes `addon_target__c` rows plus a `PE Target` account per candidate with its facts as evidence claims.

## Data model

Postgres uses **Salesforce names on purpose**. Standard objects keep their Salesforce names; anything a CRM doesn't model ends in `__c`, exactly as a custom object would in Salesforce.

| Object | Kind | Holds |
| --- | --- | --- |
| `account` | Standard | Startups, PE targets and investors (`record_type`) |
| `contact` | Standard | Founders and executives |
| `opportunity` | Standard | A deal in a fund's pipeline (`stage_name`, owner, flag) |
| `opportunity_field_history` | Standard | Audit trail: field, old value, new value, who, when |
| `task` | Standard | Diligence follow-ups attached to an opportunity |
| `content_document` | Standard | Data-room files (deck, cohort CSV, P&L) |
| `fund__c` | Custom | Fund II · Growth, Fund IV · Buyout |
| `segment__c` | Custom | Six AI sub-segments with inflection signals |
| `account_segment__c` | Custom | Which segments a company belongs to (one primary) |
| `funding_round__c` | Custom | Rounds with amount, stage, quarter |
| `round_participant__c` | Custom | Investor accounts on each round (lead or participant) |
| `evidence_claim__c` | Custom | Every fact: value, status, source, locator, critical flag, resolution |
| `customer_arr__c` | Custom | Customer-level opening and ending ARR; NRR/GRR are computed from these rows |
| `ai_signal__c` | Custom | AI landscape per company: AI in use, competitors' AI (sourced) and recommended AI options with impact and effort scores (inferred) |
| `addon_target__c` | Custom | Add-on candidates for a platform company: what each adds, owner, availability, five 1–5 scores and their reasoning |
| `primer__c` | Custom | Private Company Primer inputs per company (each with a source id) and the pack's source list; derived numbers are computed on read |

Evidence statuses: `verified`, `calculated`, `company` (company-reported), `third` (third-party), `inferred`, `assumption`, `missing`, `disputed`. Schema: [`db/schema.sql`](db/schema.sql). Entity diagram: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#data-model).

## Real companies: company packs

A **company pack** is one JSON file that turns web research into data the app can show: profile, founders, funding rounds and investors, and every fact as an evidence claim with a source URL, a date and a status. Private metrics (ARR, NRR, burn, margins) stay `missing`; sources that disagree become `disputed` pairs.

```bash
make import PACK=packs/clearops.json   # add or refresh one company (re-import replaces it)
make db                                # rebuild everything; imports every pack in packs/
```

Or in the app: **Company 360 → Import pack**, or let the research agent build the pack for you with **✦ Research a company** (needs an API key). Either way, the importer validates the pack and refuses facts without sources. Format and rules: [packs/README.md](packs/README.md). How to research a new company: [docs/COMPANY_PACKS.md](docs/COMPANY_PACKS.md).

## Full setup

| Guide | Covers |
| --- | --- |
| [docs/SETUP_POSTGRES.md](docs/SETUP_POSTGRES.md) | Installing PostgreSQL on a Mac (official installer or Postgres.app), the `.env` connection line, exploring tables |
| [docs/COMPANY_PACKS.md](docs/COMPANY_PACKS.md) | Researching a real company and importing it |
| [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) | A timed walkthrough for presenting the demo |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Components, data model, request flows, design decisions |
| [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Symptoms, causes and fixes |

The short version, from the `ConvictionAI` folder:

```bash
make doctor   # checks Node, Python, Git, Postgres and .env; prints the fix for anything missing
make setup    # Python venv + packages, Node packages, builds the UI, creates .env
              # → open .env, replace CHANGE_ME with your Postgres password, run make doctor again
make db       # creates the conviction_ai database and loads demo data + every company pack
make run      # http://localhost:8000   (API docs at http://localhost:8000/docs)
```

Prerequisites: **PostgreSQL** ([official installer](https://www.postgresql.org/download/macosx/) or [Postgres.app](https://postgresapp.com)), **Python 3.9+**, **Node.js 18+** ([nodejs.org](https://nodejs.org)), and the Apple command line tools for `git` and `make` (`xcode-select --install`). No Homebrew needed. Linux works the same way; on Windows, use WSL.

## Configuration reference

All settings live in `.env` (created from [`.env.example`](.env.example) by `make setup`; never committed).

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `host=localhost port=5432 dbname=conviction_ai user=postgres password=CHANGE_ME` | Postgres connection. Accepts key=value form or a URL (`postgresql://localhost:5432/conviction_ai` for Postgres.app). The seed script creates the database if it doesn't exist. |
| `ANTHROPIC_API_KEY` | not set | Optional. Turns on **Research a company**. Without it, everything else works and the button explains how to enable it. |
| `RESEARCH_MODEL` | `claude-sonnet-5-5` | Optional. The Claude model the research agent uses. |

| Make target | Does |
| --- | --- |
| `make doctor` | Checks your machine and prints a fix for each problem |
| `make setup` | Creates `.venv`, installs Python and Node packages, builds the UI, copies `.env.example` to `.env` |
| `make db` | Rebuilds the schema and loads demo data and all packs. Safe to re-run; it resets everything. |
| `make import PACK=…` | Imports or refreshes one company pack |
| `make build` | Rebuilds `web/dist/index.html` from `web/src` |
| `make run` | Builds, then serves the app on port 8000 with auto-reload |
| `make test` | Runs the backend and UI test suites |

## HTTP API

Interactive docs at **http://localhost:8000/docs** while the app runs. Endpoints are named after the objects they serve.

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/api/health` | Database status and account count; the UI uses it to choose live or offline mode |
| GET | `/api/segments?exclude_top=5` | Opportunity Radar ranking, optionally without the largest rounds |
| GET | `/api/funding-rounds?investor=…` | Funding rounds with their investor accounts |
| GET | `/api/accounts?record_type=Startup&with_evidence=true` | Accounts by record type (Startup, PE Target, Investor) |
| GET | `/api/accounts/{slug}` | One account with contacts |
| GET | `/api/accounts/{slug}/profile` | Everything Company 360 shows: fields, founders, funding, sourced evidence, coverage |
| GET | `/api/accounts/{slug}/claims` | Evidence claims for an account |
| GET | `/api/accounts/{slug}/retention` | NRR and GRR recomputed from `customer_arr__c`, compared with the claimed NRR |
| POST | `/api/accounts/{slug}/customer-arr` | Upload a cohort CSV (`customer,opening_arr,ending_arr`); replaces the rows and recomputes |
| POST | `/api/claims/{id}/resolve` | Record a reviewer's resolution of a disputed claim (the value is kept) |
| GET | `/api/opportunities` | Pipeline deals with account and fund |
| PATCH | `/api/opportunities/{id}` | Change `stage_name`; writes `opportunity_field_history` |
| GET | `/api/opportunities/{id}/history` | Stage-change audit trail |
| GET / POST | `/api/opportunities/{id}/tasks` | Diligence tasks on a deal |
| POST | `/api/packs` | Import a company pack (validated; re-import replaces) |
| POST | `/api/returns` | VC exit scenarios: MOIC and IRR |
| GET | `/api/research/status` | Whether live research is enabled, and the model |
| POST | `/api/research` | Start a research agent: `{"company": "…", "hint": "…"}` → `{job_id}` (503 without an API key) |
| GET | `/api/research/{job_id}` | Progress log, then the imported account or the error |
| POST | `/api/accounts/{slug}/addons` | Add-on candidates ranked with the weights in the body (any of the five criteria) |
| GET | `/api/accounts/{slug}/ai-landscape` | AI in use, competitors' AI, and AI growth options ranked by priority (2 × impact − effort) with their quadrant |
| GET | `/api/accounts/{slug}/primer` | Private Company Primer: sourced inputs, source list, evidence counts and every derived number (market sizing, comps statistics, transaction multiples, funding, weighted reviews, AI readiness) |
| GET | `/api/accounts/{slug}/exit-readiness` | Buyer-diligence checklist, readiness score and sale-prep plan from the evidence on file |
| POST | `/api/demo/reset` | Reseed the database |

Try it:

```bash
curl -s localhost:8000/api/accounts/helioops/retention | python3 -m json.tool | head -20
curl -s "localhost:8000/api/segments?exclude_top=5" | python3 -c "import sys,json;[print(s['rank'],s['name']) for s in json.load(sys.stdin)]"
curl -s -X PATCH localhost:8000/api/opportunities/d3 -H 'Content-Type: application/json' \
     -d '{"stage_name":"Diligence","changed_by":"you"}'
curl -s localhost:8000/api/opportunities/d3/history
curl -s -F file=@packs/clearops.json localhost:8000/api/packs
curl -s localhost:8000/api/accounts/autire/primer | python3 -c "import sys,json;d=json.load(sys.stdin)['computed'];print(d['market']['software_tam'],d['readiness']['label'])"
```

## Testing

```bash
make test
```

| Suite | Count | Covers |
| --- | --- | --- |
| `backend/tests/test_engine.py` | 9 | Cohort bridge, NRR 113% / GRR 90%, new logos excluded, growth/runway/market size, VC scenarios, inflection index with mega-rounds excluded |
| `backend/tests/test_api.py` | 8 | Every main endpoint against a real Postgres: record types, recomputed retention, CSV upload and validation, stage history, claim resolution, returns, tasks |
| `backend/tests/test_packs.py` | 5 | ClearOps pack is valid, unsourced facts and invented metrics are rejected, profile shows gaps and conflicts, re-upload replaces |
| `backend/tests/test_research.py` | 6 | The research agent, against a scripted fake of the API (no key or network needed): valid pack and progress log, uncited URLs sent back to fix, invented numbers rejected, pause/resume, gives up cleanly, endpoint imports and saves, demo companies protected |
| `backend/tests/test_value_creation.py` | 6 | Add-on ranking and weights, exit readiness from evidence, add-on pack rules, both endpoints, candidates kept out of Company 360 |
| `backend/tests/test_ai_landscape.py` | 3 | Ranking and quadrants, pack rules (unsourced AI facts and evidence-free recommendations rejected), endpoint for ParentSquare and ClearOps |
| `backend/tests/test_primer.py` | 8 | Autire pack is valid; market sizing, comps median and mean, transaction multiples, funding window, weighted reviews (missing stays missing), AI readiness classification; validator rejects unsourced numbers and bad scores; endpoint |
| `web/tests/engine.test.mjs` | 16 | The browser engine: cohort bridge, NRR/GRR, scenarios, inflection index, no double counting, unknowns lower coverage not score, LBO, add-on ranking, exit readiness and AI opportunity ranking matching the server; the primer math matching `test_primer.py` |
| `web/tests/e2e_live.py` | end to end | A real browser against the running app: data room loads from Postgres, CSV upload persists, pipeline move is audited, the Autire primer renders engine numbers and lists every source, reset reseeds |

The end-to-end test needs Playwright (`pip install playwright && python -m playwright install chromium`); start the app, then run `python web/tests/e2e_live.py http://localhost:8000 /tmp/shots`.

API tests reseed the database, so don't point `DATABASE_URL` at data you care about.

## Project layout

```
ConvictionAI/
├── README.md                  you are here
├── CHANGELOG.md  CONTRIBUTING.md  SECURITY.md  LICENSE
├── Makefile                   doctor · setup · db · import · build · run · test
├── .env.example               connection settings template
├── CLAUDE.md                  project rules for AI coding assistants
├── db/
│   ├── schema.sql             Salesforce-shaped data model (16 objects)
│   └── seed.json              demo data, generated from web/src/data.js
├── backend/
│   ├── app/
│   │   ├── main.py            FastAPI app and endpoints
│   │   ├── engine.py          deterministic financial engine
│   │   ├── packs.py           company-pack validation and import
│   │   ├── research.py        live research agent (Claude + web search → pack)
│   │   └── db.py              .env loading and connections
│   ├── seed.py                creates the database, loads seed data and packs
│   ├── import_pack.py         CLI: import one pack
│   ├── requirements.txt
│   └── tests/                 pytest: engine, API, packs
├── web/
│   ├── src/                   React screens (screens4.jsx = value creation, ailandscape.jsx = AI landscape tab, primer.jsx = Private Company Primer), UI engine, API client, styles
│   ├── build.mjs              bundles everything into one HTML file
│   ├── dist/index.html        the built app (also the offline demo)
│   └── tests/                 engine tests + end-to-end browser test
├── packs/
│   ├── README.md              pack format and rules
│   ├── clearops.json          a real company, researched with sources
│   ├── parentsquare.json      a real PE-backed company, researched with sources
│   └── autire.json            Serent's EBP audit software company: 60 sources and the Private Company Primer
├── scripts/
│   ├── doctor.sh              environment checks
│   └── export-seed.mjs        writes db/seed.json from the UI fixtures
└── docs/
    ├── ARCHITECTURE.md  SETUP_POSTGRES.md  COMPANY_PACKS.md  DEMO_SCRIPT.md  TROUBLESHOOTING.md
    ├── architecture.svg  request-flows.svg
    └── screenshots/
```

## Security and data handling

- **Runs locally.** The server listens on `localhost:8000`. There is no authentication, so don't expose it to a network as-is.
- **No secrets in the repo.** The only secret is your local Postgres password, in `.env`, which git ignores.
- **External calls only for live research.** Without `ANTHROPIC_API_KEY` the app makes no external calls. With it, **Research a company** sends the company name and hint to the Anthropic API, which runs the web searches. Nothing from your database is sent. Each run costs a few web searches plus model tokens.
- **Packs are validated** before import: unknown statuses, missing sources and invalid segments are rejected.
- **Demo data is fictional**, except ClearOps and its investors, which use only public information with links.
- Uploaded CSVs are parsed as plain numbers, never executed. SQL uses parameters throughout.

See [SECURITY.md](SECURITY.md) for reporting a vulnerability.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `make doctor` shows a ✗ | Do what the line under it says, top to bottom, then run it again |
| `password authentication failed for user "postgres"` | Put the password you chose when installing PostgreSQL in `.env` |
| Browser shows a blank white page at `localhost:8000` | The UI isn't built: run `make build`, then reload |
| Badge says **Offline** while `make run` is running | Open `http://localhost:8000`, not the file; check the terminal for database errors |
| `Address already in use` on port 8000 | `pkill -f "[u]vicorn app.main"`, then `make run` |
| `npm ERR! EACCES` | `sudo chown -R $(id -u):$(id -g) ~/.npm` |
| `No matching distribution found for psycopg-binary` | Your Python is very new or very old; install Python 3.12 from python.org and rerun `make setup` |

More in [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md).

## FAQ and limitations

**Is any of this real data?** The demo companies, rounds and metrics are fictional. ClearOps and its three investors are real and every fact about them links to a public source.

**Where's the AI?** In research, where it's useful, and kept out of the math. **Research a company** is a Claude agent that searches the web and writes a company pack; the validator checks every fact has a source the agent actually found before anything reaches the database, and private metrics stay *Missing*. The *Ask Conviction* box and the bear case are rule-based and cite the records they draw on, so the scripted demo is reproducible and runs offline.

**Can it research any company?** Any company with a public footprint: funding news, a website, database profiles. You'll get the profile, founders, funding, investors and claimed outcomes. You won't get ARR, retention, margins or burn; those need the company's data room, which is exactly what the app then asks for. Common names are ambiguous, so add a hint (city, sector, round). Always check the sources before relying on a researched pack; it's marked *not yet reviewed*.

**Why Postgres and not Snowflake?** Postgres is free, runs on a laptop and handles transactional writes (stage changes, resolutions) well. Market-signal data at scale is a natural Snowflake workload later; the schema doesn't need to change for that.

**Does it connect to Salesforce?** Not yet. The schema mirrors Salesforce objects and field names so a sync is a mapping exercise, not a redesign.

**Why is the UI one HTML file?** So the offline demo is a single file anyone can open, email or host anywhere, and the live app is the same file served by the API. `web/src/api.js` is the only file that talks to the server.

**Limitations.** No authentication or multi-user support. Documents in the data room are represented by metadata, not parsed PDFs. LBO-lite is not a lender model or a Quality of Earnings report. Market signals are synthetic.

## Roadmap

- Parse real PDFs and spreadsheets with page-level source locators
- **Enrich** an existing company: news since the last check, competitor moves, hiring signals
- Read an uploaded pitch deck into claims with page numbers, then check them against the data room
- Authentication and multiple users
- Salesforce sync (the model already mirrors its objects)
- Snowflake for market-signal data
- Memo export to Word and PDF

## License

Apache 2.0. See [LICENSE](LICENSE). Fictional demo data included; ClearOps, ParentSquare and Autire information is from the public sources linked in their packs ([clearops.json](packs/clearops.json), [parentsquare.json](packs/parentsquare.json), [autire.json](packs/autire.json)).
