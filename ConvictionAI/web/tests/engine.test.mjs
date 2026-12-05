import { test } from "node:test";
import assert from "node:assert/strict";
import * as E from "../src/engine.js";
import { COHORT_ROWS, SEGMENTS, ROUNDS } from "../src/data.js";

const near = (a, b, tol = 0.001) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

test("cohort CSV reconstructs the PRD bridge", () => {
  const b = E.cohortBridge(COHORT_ROWS);
  assert.equal(b.opening, 3000);
  assert.equal(b.churn, 165);
  assert.equal(b.contraction, 135);
  assert.equal(b.expansion, 690);
});

test("NRR 113%, GRR 90%, +11pp vs 124% claim", () => {
  const b = E.cohortBridge(COHORT_ROWS);
  near(E.nrr(b), 1.13);
  near(E.grr(b), 0.9);
  near((1.24 - E.nrr(b)) * 100, 11);
});

test("the erroneous $4M opening cohort would give 109.75%", () => {
  near(E.nrr({ opening: 4, churn: 0.165, contraction: 0.135, expansion: 0.69 }), 1.0975);
});

test("ARR growth, runway, ownership", () => {
  near(E.arrGrowth(6.4, 3.0), 1.1333);
  near(E.runwayMonths(4.9, 0.35), 14);
  near(E.ownershipAtClose(14, 86), 0.1628);
  assert.equal(E.burnMultiple(4.2, 0), null);
});

test("TAM / SAM / SOM and sensitivity range", () => {
  near(E.tam(65000, 150000) / 1e9, 9.75);
  near(E.tam(18000, 150000) / 1e9, 2.7);
  near(E.som(250, 180000) / 1e6, 45);
  const g = E.somGrid([125, 250, 400], [120000, 180000, 240000]);
  near(g[0][0] / 1e6, 15);
  near(g[2][2] / 1e6, 96);
});

test("VC scenarios match PRD within 0.1pp", () => {
  const base = { exitOwnership: 0.12, investment: 14, years: 5 };
  const d = E.vcScenario({ ...base, exitArr: 18, exitMultiple: 3 });
  const m = E.vcScenario({ ...base, exitArr: 48, exitMultiple: 6 });
  const u = E.vcScenario({ ...base, exitArr: 85, exitMultiple: 9 });
  near(d.proceeds, 6.48); near(d.moic, 0.4629); near(d.irr, -0.143, 0.001);
  near(m.proceeds, 34.56); near(m.moic, 2.4686); near(m.irr, 0.198, 0.001);
  near(u.proceeds, 91.8); near(u.moic, 6.5571); near(u.irr, 0.457, 0.001);
});

test("inflection index reproduces seeded segment scores", () => {
  const expected = { po: 81, me: 76, as: 84, ha: 70, ir: 79, dc: 73 };
  for (const s of SEGMENTS) near(E.inflectionIndex(s), expected[s.id], 0.5);
});

test("multi-segment company is not double counted", () => {
  const total = ROUNDS.reduce((a, r) => a + r.amount, 0);
  const bySeg = SEGMENTS.reduce((a, s) => a + ROUNDS.filter((r) => r.seg === s.id).reduce((x, r) => x + r.amount, 0), 0);
  assert.equal(total, bySeg);
});

test("unknown dimensions reduce coverage, not score", () => {
  const q = E.qualification([{ weight: 50, score: 5 }, { weight: 50, score: null }]);
  assert.equal(q.score, 100);
  assert.equal(q.rubricCoverage, 0.5);
});

test("LBO: paying for unverified EBITDA lowers returns", () => {
  const p = { entryMultiple: 9, leverage: 4, rate: 0.09, growth: 0.06, cashConversion: 0.75, capex: 1.2, exitMultiple: 9, years: 5 };
  const clean = E.lbo({ ...p, priceEbitda: 9.4, operatingEbitda: 9.4 });
  const overpay = E.lbo({ ...p, priceEbitda: 11, operatingEbitda: 9.4 });
  assert.ok(overpay.irr < clean.irr);
  near(overpay.actualLeverage, 44 / 9.4);
});

// ---------- value creation (same expected numbers as backend/tests/test_value_creation.py) ----------
import { readFileSync } from "node:fs";
const PS = JSON.parse(readFileSync(new URL("../../packs/parentsquare.json", import.meta.url)));
const targets = PS.addon_targets.map((t) => ({ ...t, is_available: t.available !== false }));

test("add-on ranking: Onflo 75, Edlio 66, Apptegy 62, Bloomz 57, SchoolStatus 40; KEV unranked", () => {
  const r = E.rankAddons(targets);
  assert.deepEqual(r.map((t) => [t.slug, t.score == null ? null : Math.round(t.score * 10) / 10]),
    [["onflo", 75], ["edlio", 66], ["apptegy", 62], ["bloomz", 57], ["schoolstatus", 40], ["kevgroup", null]]);
  // weighting availability heavily moves the small, likely-seller Bloomz ahead of Apptegy
  const r2 = E.rankAddons(targets, { ...E.ADDON_WEIGHTS, availability: 0.6 });
  assert.ok(r2.findIndex((t) => t.slug === "bloomz") < r2.findIndex((t) => t.slug === "apptegy"));
});

test("exit readiness from ParentSquare's public evidence is 17%", () => {
  const r = E.exitReadiness(PS.claims);
  near(r.score, 17, 1e-9);
  assert.deepEqual(r.counts, { ready: 2, partial: 4, gap: 7 });
  assert.deepEqual(r.plan.slice(0, 3).map((i) => i.key), ["arr", "qoe", "ebitda"]);
});

test("AI opportunities: priority 2×impact − effort, quadrants, same order as the server", () => {
  const r = E.rankAiOpportunities(PS.ai_landscape.opportunities);
  assert.deepEqual(r.map((o) => [o.id, o.priority, o.quadrant]), [
    ["ps-opp-absence", 7, "big_bet"], ["ps-opp-appassistant", 6, "quick_win"], ["ps-opp-postcopilot", 6, "quick_win"],
    ["ps-opp-safety", 4, "fill_in"], ["ps-opp-supercopilot", 4, "fill_in"], ["ps-opp-payments", 3, "later"]]);
  assert.equal(E.aiQuadrant(5, 1), "quick_win"); assert.equal(E.aiQuadrant(2, 5), "later");
});

// ---------- Private Company Primer (same numbers as backend/tests/test_primer.py) ----------
import AU from "../../packs/autire.json" with { type: "json" };

test("primer: market sizing from sourced inputs", () => {
  const m = E.primerMarket(AU.primer.market.inputs);
  assert.equal(m.fee_pool_low, 694904000); assert.equal(m.fee_pool_high, 1737260000);
  assert.equal(m.software_tam, 65147250);
  assert.equal(m.audits_after_rule, 67363); assert.equal(m.software_tam_after_rule, 50522250);
  assert.equal(m.hours_low, 3474520); assert.equal(m.hours_high, 6949040);
});

test("primer: comps, transactions, funding", () => {
  const c = E.primerComps(AU.primer.comps);
  assert.equal(c.median, 3.6); near(c.mean, 4.15); assert.equal(c.low, 2.3); assert.equal(c.high, 6.5);
  const t = Object.fromEntries(E.primerTransactions(AU.primer.transactions).map((x) => [x.id, x]));
  assert.equal(t["t-safesend"].multiple, 10); assert.equal(t["t-auditboard"].multiple, 15); assert.equal(t["t-auditboard"].approximate, true);
  assert.equal(t["t-autire"].multiple, null);
  const f = E.primerFunding(AU.primer.competitors, AU.primer.funding_window_start, 2017);
  assert.equal(f.disclosed_usd_m, 175); assert.deepEqual(f.undisclosed_rounds.map((r) => r.name), ["AuditMiner"]);
  assert.deepEqual(f.founded_years, [2017, 2017, 2019, 2020]); assert.equal(f.founded_in_window, 0); assert.equal(f.direct_competitors, 3);
});

test("primer: weighted reviews, missing stays missing; AI readiness", () => {
  const r = E.primerReviews([AU.primer.reviews.target, ...AU.primer.reviews.competitors]);
  assert.deepEqual(r.map((x) => x.name), ["DataSnipper", "Fieldguide", "Caseware", "Autire"]);
  near(r[0].weighted_rating, 4.7626, 1e-4); near(r[2].weighted_rating, 4.1698, 1e-4); assert.equal(r[3].weighted_rating, null);
  const a = E.aiReadiness(AU.primer.ai_readiness.signals);
  assert.equal(a.score, 12); assert.equal(a.max, 20); assert.equal(a.label, "Developing"); near(a.coverage, 0.9);
  assert.deepEqual(Object.fromEntries(Object.entries(a.pillars).map(([k, v]) => [k, [v.score, v.max]])), { product: [4, 6], tech: [4, 6], org: [4, 8] });
});
