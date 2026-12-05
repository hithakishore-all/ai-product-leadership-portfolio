// Offline (static demo) versions of the researched-company endpoints, built from the same bundled packs the
// importer reads. They mirror backend/app/main.py (profile, ai-landscape, account list) and backend/app/packs.py
// (how a pack becomes claims), so the hosted demo shows exactly what Postgres would. No number is typed here.
import { rankAiOpportunities } from "./engine.js";
import AU from "../../packs/autire.json";
import PS from "../../packs/parentsquare.json";
import CO from "../../packs/clearops.json";

const PACKS = [AU, CO, PS];
const bySlug = (slug) => PACKS.find((p) => (p.account.slug || p.account.name.toLowerCase()) === slug);

export const offline = {
  // Same order the API lists them: the synthetic HelioOps first, then researched packs alphabetically.
  companies: () => [{ slug: "helioops", name: "HelioOps", is_synthetic: true },
    ...PACKS.map((p) => ({ slug: p.account.slug, name: p.account.name, is_synthetic: false, has_primer: !!p.primer })).sort((a, b) => a.name.localeCompare(b.name))],

  hasPrimer: (slug) => { const p = bySlug(slug); return !!(p && p.primer); },

  profile: (slug) => {
    const pack = bySlug(slug);
    if (!pack) throw new Error(`No bundled pack for ${slug}`);
    const src = Object.fromEntries(pack.sources.map((s) => [s.id, s]));
    const claims = pack.claims.map((c) => {
      const s = src[c.source];
      return { id: c.id, name: c.name, value_text: c.value == null ? "—" : c.value, status: c.status,
        locator: s ? [s.publisher, s.published].filter(Boolean).join(" · ") : (c.note || "Not public"),
        is_critical: !!c.critical, note: c.note || null, source_title: s ? s.title : null, source_url: s ? s.url : null, retrieved_date: s ? s.retrieved : null };
    });
    // ORDER BY is_critical DESC, status = 'missing', id  (as in main.py)
    claims.sort((a, b) => (b.is_critical - a.is_critical) || ((a.status === "missing") - (b.status === "missing")) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const crit = claims.filter((c) => c.is_critical), ok = crit.filter((c) => c.status !== "missing" && c.status !== "disputed");
    const a = pack.account;
    return {
      account: { slug: a.slug, name: a.name, description: a.description, website: a.website, billing_city: a.billing_city, billing_country: a.billing_country,
        founded_year: a.founded_year, number_of_employees: a.number_of_employees, company_stage: a.company_stage, sub_segment: a.sub_segment },
      segments: [],
      contacts: (pack.contacts || []).map((c) => ({ name: c.name, title: c.title, domain_evidence: c.domain_evidence, evidence_status: c.evidence_status || "third" })),
      funding_rounds: (pack.funding_rounds || []).map((r) => ({ id: r.id, stage: r.stage, quarter: r.quarter || r.announced || "", amount_usd_m: r.amount_usd_m,
        source: (src[r.source] || {}).url, investors: (r.investors || []).map((i) => i.name).sort() })),
      claims, opportunity: pack.opportunity ? { id: pack.opportunity.id, stage_name: pack.opportunity.stage_name, round_label: pack.opportunity.round_label,
        flag: pack.opportunity.flag, owner_name: pack.opportunity.owner_name } : null,
      retention: null, coverage: { ok: ok.length, total: crit.length, pct: crit.length ? ok.length / crit.length : 0 },
    };
  },

  aiLandscape: (slug) => {
    const pack = bySlug(slug);
    const ai = (pack && pack.ai_landscape) || {};
    const src = Object.fromEntries(((pack && pack.sources) || []).map((s) => [s.id, s]));
    const ref = (id) => ({ title: (src[id] || {}).title, url: (src[id] || {}).url, published: (src[id] || {}).published, publisher: (src[id] || {}).publisher });
    const sig = (x) => ({ id: x.id, title: x.name, detail: x.detail, company: x.company || null, stage: x.stage, status: x.status, sources: src[x.source] ? [ref(x.source)] : [] });
    const in_use = (ai.in_use || []).map(sig);
    if (ai.guardrails) in_use.push({ id: "guardrails", title: "Guardrails to keep", detail: ai.guardrails, stage: "live", status: "inferred", sources: [] });
    return { account: pack ? pack.account.name : slug, in_use, competitors: (ai.competitors || []).map(sig),
      opportunities: rankAiOpportunities((ai.opportunities || []).map((x) => ({ id: x.id, title: x.title, detail: x.what, users: x.users, rationale: x.why,
        status: "inferred", impact: x.impact, effort: x.effort, sources: x.sources.map((s) => ({ ...ref(s), id: s })) }))) };
  },
};
