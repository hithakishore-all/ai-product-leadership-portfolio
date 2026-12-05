// Diligence → Company Primer (v2.0): the seven-section private company primer a VP reads the night before a
// CEO call, generated from a researched company pack. Every fact links to its source; every derived number
// (market sizing, comps statistics, review aggregates, AI readiness) comes from the deterministic engine:
// engine.py on the server (live) or the same math in engine.js (offline). Unknowns stay Missing.
import * as E from "./engine.js";
import { api } from "./api.js";
import { Tag, Bar } from "./ui.jsx";
import AU from "../../packs/autire.json";
const { useState, useEffect } = React;

const SLUG = "autire";
const SECTIONS = [
  ["p-overview", "1", "Company overview"], ["p-market", "2", "Market & customers"], ["p-competition", "3", "Competitive landscape"],
  ["p-comps", "4", "Comps & M&A"], ["p-reviews", "5", "Review sentiment"], ["p-ai", "6", "AI readiness"],
  ["p-bullbear", "7", "Bull, bear & diligence"], ["p-questions", "Q", "Questions for the deal team"], ["p-process", "↺", "How this was built"], ["p-sources", "§", "Sources"],
];
const PILLAR = { product: "Product", tech: "Tech stack", org: "Organization" };

// ---------- formatting ----------
const money = (x) => (x == null ? "—" : x >= 1e9 ? `$${(x / 1e9).toFixed(2)}B` : x >= 1e6 ? `$${(x / 1e6).toFixed(x % 1e6 === 0 ? 0 : 1)}M` : `$${Math.round(x).toLocaleString("en-US")}`);
const int = (x) => (x == null ? "—" : Math.round(x).toLocaleString("en-US"));
const mx = (x, d = 1) => (x == null ? "—" : `${x.toFixed(d)}x`);
const fmtDate = (iso) => { if (!iso) return ""; const [y, m, d] = iso.split("-"); const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]; return m ? `${d ? +d + " " : ""}${M[+m - 1]} ${y}` : y; };

// ---------- offline: the bundled pack, shaped exactly like GET /api/accounts/autire/primer ----------
function offlinePrimer() {
  const evidence = {};
  AU.claims.forEach((c) => { evidence[c.status] = (evidence[c.status] || 0) + 1; });
  return { account: AU.account.name, slug: SLUG, website: AU.account.website, as_of: AU.primer.as_of, primer: AU.primer, sources: AU.sources,
    computed: E.primerComputed(AU.primer, AU.account.founded_year), evidence };
}

// ---------- source references: [n] links, numbered by source id ----------
function makeSources(list) {
  const map = Object.fromEntries(list.map((s) => [s.id, s]));
  const n = (id) => (id ? Number(String(id).replace(/\D/g, "")) : null);
  const Ref = ({ id }) => { const s = map[id]; if (!s) return null;
    return <a className="p-ref" href={s.url} target="_blank" rel="noopener noreferrer" title={`${s.publisher}: ${s.title}${s.published ? ` (${s.published})` : ""}`}>[{n(id)}]</a>; };
  const Refs = ({ ids }) => <>{(ids || []).filter(Boolean).map((id) => <Ref key={id} id={id} />)}</>;
  return { map, Ref, Refs };
}

function Section({ id, num, title, lede, children }) {
  return (
    <section id={id} className="p-section">
      <div className="p-sec-head"><span className="p-num">{num}</span><div><h2 className="p-h2">{title}</h2>{lede && <p className="small muted">{lede}</p>}</div></div>
      {children}
    </section>
  );
}

function Kpi({ label, value, sub, status, refs }) {
  return (
    <div className="kpi">
      <span className="l">{label}</span>
      <span className="v" style={status === "missing" ? { color: "var(--faint)" } : null}>{value}</span>
      <span className="row small" style={{ gap: 6 }}>{status && <Tag s={status} />}{sub && <span className="muted">{sub}</span>}{refs}</span>
    </div>
  );
}

// ---------- the screen ----------
export function Primer({ conn, go, toast, set }) {
  const live = conn && conn.mode === "api";
  const [d, setD] = useState(null);
  const [note, setNote] = useState(null);
  useEffect(() => {
    if (!live) { setD(offlinePrimer()); return; }
    api.primer(SLUG).then(setD).catch((x) => { setNote(`Live primer unavailable (${x.message}); showing the bundled pack.`); setD(offlinePrimer()); });
  }, [live]);
  if (!d) return <div className="page"><p className="muted">Building the primer…</p></div>;

  const P = d.primer, C = d.computed;
  const { map, Ref, Refs } = makeSources(d.sources);
  const inp = P.market.inputs;
  const nMissing = d.evidence.missing || 0, nFacts = Object.values(d.evidence).reduce((a, b) => a + b, 0);
  const jump = (id) => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const aiOpps = E.rankAiOpportunities((AU.ai_landscape || {}).opportunities || []);
  const aiComp = (AU.ai_landscape || {}).competitors || [];
  const compsMax = Math.max(...P.comps.map((c) => c.ev_rev));

  return (
    <div className="page primer">
      <div className="page-head">
        <div>
          <div className="crumbs"><span>Diligence</span> / <span>{d.account}</span> / <span>Private Company Primer</span></div>
          <h1>{d.account}: private company primer</h1>
          <p>For: {P.reader}. As of {fmtDate(d.as_of)}. Public sources only: {d.sources.length} sources, every number linked. Estimates show their inputs and formula; anything not public is marked Missing.</p>
        </div>
        <div className="row no-print">
          <button className="btn" onClick={() => { set({ company: SLUG, mode: "vc" }); go("company"); }}>Open Autire in Company 360</button>
          <button className="btn primary" onClick={() => { toast && toast("Opening print dialog: choose “Save as PDF”"); setTimeout(() => window.print(), 300); }}>Print / Save as PDF</button>
        </div>
      </div>
      {note && <div className="callout warn small no-print">{note}</div>}

      <nav className="p-nav no-print" aria-label="Primer sections">
        {SECTIONS.map(([id, n, l]) => <button key={id} className="btn sm ghost" onClick={() => jump(id)}><b className="num">{n}</b> {l}</button>)}
      </nav>

      <div className="callout info p-verdict">
        <div className="stack" style={{ gap: 6, flex: "1 1 420px" }}>
          <span className="eyebrow" style={{ color: "var(--accent)" }}>The short version · analyst view <Tag s="inferred" /></span>
          <span style={{ fontSize: 15 }}>{P.verdict}</span>
        </div>
      </div>

      <div className="strip p-strip">
        <div><Kpi label="Public sources opened" value={d.sources.length} sub="press, filings, databases, review sites" /></div>
        <div><Kpi label="Facts on the company" value={nFacts} sub={`${d.evidence.company || 0} company-stated · ${d.evidence.third || 0} third-party · ${d.evidence.disputed || 0} disputed`} /></div>
        <div><Kpi label="Engine-computed estimates" value="4" status="calculated" sub="fee pool, software TAM, downside, hours" /></div>
        <div><Kpi label="Gaps for the CEO call" value={nMissing} status="missing" sub="ARR, NRR, GRR, margin, burn, customers…" /></div>
      </div>

      {/* 1 ---------------------------------------------------------------- */}
      <Section id="p-overview" num="1" title="Company overview" lede="What Autire is, who runs it, who owns it.">
        <div className="grid g-main">
          <div className="panel">
            <div className="table-wrap"><table>
              <tbody>{P.overview.map((o) => (
                <tr key={o.label}><td className="small muted" style={{ width: 150 }}>{o.label}</td>
                  <td>{o.value == null ? <span className="muted">{o.note || "Not public"}</span> : o.value}</td>
                  <td style={{ whiteSpace: "nowrap" }}><Tag s={o.status} /> <Ref id={o.source} /></td></tr>))}</tbody>
            </table></div>
          </div>
          <div className="panel">
            <span className="eyebrow">Timeline</span>
            <ol className="p-timeline">{P.timeline.map((t) => <li key={t.date + t.event}><span className="num small">{t.date}</span><span>{t.event} <Ref id={t.source} /></span></li>)}</ol>
            <div className="callout warn small">
              <span><b>Disputed:</b> the founder's prior firm is described as co-founded in 1995 <Ref id="s3" /> and as "37 years of leadership" (c. 1988) <Ref id="s4" />. Both are kept until confirmed.</span>
            </div>
          </div>
        </div>
      </Section>

      {/* 2 ---------------------------------------------------------------- */}
      <Section id="p-market" num="2" title="Market & customers" lede="Who buys, then the market sized bottom-up from sourced inputs. Estimates show their formula.">
        {P.customers && <div className="panel">
          <div className="panel-head"><h3>Customers: the buyer</h3><span className="small muted">Facts sourced; who-decides and budget are inferences, tagged as such</span></div>
          <span className="small">{P.customers.summary}</span>
          <div className="table-wrap"><table><tbody>{P.customers.persona.map((x) => (
            <tr key={x.label}><td className="small muted" style={{ width: 170 }}>{x.label}</td><td className="small">{x.value}{x.note && <><br /><span className="muted">{x.note}</span></>}</td><td style={{ whiteSpace: "nowrap" }}><Tag s={x.status} /> <Ref id={x.source} /></td></tr>))}</tbody></table></div>
        </div>}
        <div className="grid g4">
          <div className="panel"><Kpi label="Plans audited per year" value={int(inp.audits_per_year.value)} status={inp.audits_per_year.status} refs={<Ref id={inp.audits_per_year.source} />} /></div>
          <div className="panel"><Kpi label="Audit fee pool (services)" value={`${money(C.market.fee_pool_low)}–${money(C.market.fee_pool_high)}`} status="calculated" sub="estimate" /></div>
          <div className="panel"><Kpi label="Software TAM" value={`≈ ${money(C.market.software_tam)}`} status="calculated" sub="estimate, per year" /></div>
          <div className="panel"><Kpi label="Downside if count predates DOL rule" value={`≈ ${money(C.market.software_tam_after_rule)}`} status="calculated" sub={`${int(C.market.audits_after_rule)} plans`} /></div>
        </div>
        <div className="grid g-main">
          <div className="panel">
            <div className="panel-head"><h3>How the market was sized</h3><span className="small muted">Inputs are sourced; outputs come from the engine</span></div>
            <div className="table-wrap"><table>
              <thead><tr><th>Input</th><th className="r">Value</th><th>Source</th></tr></thead>
              <tbody>
                {Object.entries(inp).map(([k, x]) => (
                  <tr key={k}><td className="small">{x.label}{x.note && <><br /><span className="muted">{x.note}</span></>}</td>
                    <td className="r num">{k.startsWith("fee") || k.startsWith("software") ? money(x.value) : int(x.value)}</td>
                    <td style={{ whiteSpace: "nowrap" }}><Tag s={x.status} /> <Ref id={x.source} /></td></tr>))}
              </tbody>
            </table></div>
            <div className="table-wrap"><table>
              <thead><tr><th>Estimate</th><th>Formula</th><th className="r">Result</th></tr></thead>
              <tbody>
                <tr><td className="small"><b>Audit fee pool</b></td><td className="small formula-cell">{int(inp.audits_per_year.value)} × {money(inp.fee_low.value)}–{money(inp.fee_high.value)}</td><td className="r num">{money(C.market.fee_pool_low)}–{money(C.market.fee_pool_high)}</td></tr>
                <tr><td className="small"><b>Software TAM</b></td><td className="small formula-cell">{int(inp.audits_per_year.value)} × {money(inp.software_price_per_plan.value)} per plan</td><td className="r num">{money(C.market.software_tam)}</td></tr>
                <tr><td className="small"><b>Downside case</b></td><td className="small formula-cell">({int(inp.audits_per_year.value)} − {int(inp.plans_removed_by_rule.value)}) × {money(inp.software_price_per_plan.value)}</td><td className="r num">{money(C.market.software_tam_after_rule)}</td></tr>
                <tr><td className="small"><b>Auditor hours</b></td><td className="small formula-cell">{int(inp.audits_per_year.value)} × {inp.hours_low.value}–{inp.hours_high.value} hours</td><td className="r num">{(C.market.hours_low / 1e6).toFixed(1)}M–{(C.market.hours_high / 1e6).toFixed(1)}M hrs</td></tr>
                <tr><td className="small"><b>SAM</b> (Autire's plan types)</td><td className="small muted" colSpan={2}><Tag s="missing" /> {P.market.sam_note}</td></tr>
              </tbody>
            </table></div>
          </div>
          <div className="stack" style={{ gap: 16 }}>
            <div className="panel">
              <h3>Growth</h3>
              {P.market.growth.map((g, i) => <div key={i} className="row between small" style={{ gap: 8 }}><span>{g.label}<br /><b className="num">{g.value}</b></span><span style={{ whiteSpace: "nowrap" }}><Tag s={g.status} /> <Ref id={g.source} /></span></div>)}
              <div className="row small" style={{ gap: 6 }}><Tag s="missing" /><span><b>EBP-audit-specific CAGR: not found.</b></span></div>
              <span className="small muted">{P.market.growth_note}</span>
            </div>
            <div className="panel">
              <h3>Who does the audits</h3>
              {P.market.structure.map((r) => {
                const maxA = Math.max(...P.market.structure.map((x) => x.audits)), maxF = Math.max(...P.market.structure.map((x) => x.firms));
                return (<div key={r.year} className="stack" style={{ gap: 4 }}>
                  <div className="row between small"><b>{r.year}</b><span><Tag s={r.status} /> <Ref id={r.source} /></span></div>
                  <div className="row small" style={{ gap: 8, flexWrap: "nowrap" }}><span style={{ width: 70 }} className="muted">Audits</span><div style={{ flex: 1 }}><Bar v={r.audits} max={maxA} color="var(--c2)" /></div><span className="num" style={{ width: 60, textAlign: "right" }}>{int(r.audits)}</span></div>
                  <div className="row small" style={{ gap: 8, flexWrap: "nowrap" }}><span style={{ width: 70 }} className="muted">CPA firms</span><div style={{ flex: 1 }}><Bar v={r.firms} max={maxF} color="var(--c5)" /></div><span className="num" style={{ width: 60, textAlign: "right" }}>{int(r.firms)}</span></div>
                </div>);
              })}
              <span className="small muted">Audits per firm rose from about {Math.round(P.market.structure[0].audits / P.market.structure[0].firms)} to about {Math.round(P.market.structure[1].audits / P.market.structure[1].firms)} (calculated; the later figures are rounded "close to" and "more than" values).</span>
            </div>
          </div>
        </div>
        <div className="grid g2">
          {[["Tailwinds", P.market.tailwinds, "var(--ok)"], ["Headwinds", P.market.headwinds, "var(--risk)"]].map(([h, list, col]) => (
            <div key={h} className="panel">
              <h3 style={{ color: col }}>{h}</h3>
              {list.map((x) => <div key={x.title} className="stack" style={{ gap: 2 }}><span className="small"><b>{x.title}</b> <Tag s={x.status} /> <Refs ids={x.sources} /></span><span className="small muted">{x.detail}</span></div>)}
            </div>))}
        </div>
      </Section>

      {/* 3 ---------------------------------------------------------------- */}
      <Section id="p-competition" num="3" title="Competitive landscape" lede="EBP specialists, horizontal AI audit platforms, incumbent suites and firm-built tools.">
        <div className="grid g4 p-g5">
          <div className="panel"><Kpi label={`VC raised since ${fmtDate(C.funding.since)} (disclosed)`} value={money(C.funding.disclosed_usd_m * 1e6)} status="calculated" sub={C.funding.disclosed_rounds.map((r) => `${r.name} $${r.usd_m}M`).join(" · ")} /></div>
          <div className="panel"><Kpi label="Rounds with undisclosed amounts" value={C.funding.undisclosed_rounds.length} status="missing" sub={C.funding.undisclosed_rounds.map((r) => r.name).join(", ") + " · plus Autire's own"} /></div>
          <div className="panel"><Kpi label={`Founded since ${C.funding.since.slice(0, 4)} (last 3 years)`} value={C.funding.founded_in_window} status="calculated" sub={`in this set; founding years ${C.funding.founded_years.join(", ")}`} /></div>
          <div className="panel"><Kpi label="Direct competitors (EBP-specific)" value={C.funding.direct_competitors} status="calculated" sub={`OnPoint EBP, AuditMiner, BDO EBP Bot · ${C.funding.competitors - C.funding.direct_competitors} adjacent`} /></div>
          <div className="panel"><Kpi label="Competitors shipping audit agents" value={aiComp.filter((c) => /agent/i.test(c.name + c.detail)).length} status="company" sub="DataSnipper, Fieldguide, Wolters Kluwer" /></div>
        </div>
        <div className="panel">
          <div className="table-wrap"><table>
            <thead><tr><th>Company</th><th>Type</th><th>Founded</th><th>Funding / ownership</th><th>Latest AI release</th><th>Sources</th></tr></thead>
            <tbody>
              <tr className="sel"><td><b>Autire</b><br /><span className="small muted">target</span></td><td className="small">EBP-specific, PE-backed</td><td className="num">2017</td><td className="small">Serent Capital, Mar 2026, terms undisclosed</td><td className="small">AI exception grouping; automated risk assessment (Dec 2024)</td><td><Refs ids={["s11", "s1", "s12", "s8"]} /></td></tr>
              {P.competitors.map((c) => (
                <tr key={c.id}><td><b>{c.name}</b>{c.hq && <><br /><span className="small muted">{c.hq}</span></>}</td><td className="small">{c.type}</td><td className="num">{c.founded || "—"}</td>
                  <td className="small">{c.funding_usd_m != null ? <b>${c.funding_usd_m}M · {fmtDate(c.funding_date)}</b> : null}{c.funding_usd_m != null && <br />}{c.funding_note}</td>
                  <td className="small">{c.ai}{c.ai_date && <span className="muted"> ({fmtDate(c.ai_date)})</span>}</td><td style={{ whiteSpace: "nowrap" }}><Refs ids={c.sources} /></td></tr>))}
            </tbody>
          </table></div>
          <span className="small muted">Funding window: the last 3 years. Undisclosed amounts are counted, never estimated. No company in this hand-picked set was founded in the last 3 years; that is a sample, not a census, and the category-wide count (not found in public sources) is a Pitchbook pull for v2.</span>
        </div>
      </Section>

      {/* 4 ---------------------------------------------------------------- */}
      <Section id="p-comps" num="4" title="Comparable public companies & M&A" lede="LTM EV/Revenue from multiples.vc (FactSet/Morningstar data), dated per company.">
        <div className="grid g-main">
          <div className="panel">
            <div className="table-wrap"><table>
              <thead><tr><th>Company</th><th>Why comparable</th><th className="r">EV</th><th className="r">LTM revenue</th><th style={{ minWidth: 150 }}>EV / Revenue</th><th>As of</th></tr></thead>
              <tbody>{[...P.comps].sort((a, b) => b.ev_rev - a.ev_rev).map((c) => (
                <tr key={c.name}><td><b>{c.name}</b> <span className="small muted">{c.ticker}</span></td><td className="small">{c.why}</td>
                  <td className="r num">${c.ev_b}B</td><td className="r num">{c.revenue_b >= 1 ? `$${c.revenue_b}B` : `$${Math.round(c.revenue_b * 1000)}M`}</td>
                  <td><div className="row" style={{ gap: 8, flexWrap: "nowrap" }}><div style={{ flex: 1 }}><Bar v={c.ev_rev} max={compsMax} color={c.ev_rev >= C.comps.median ? "var(--accent)" : "var(--c2)"} /></div><b className="num">{mx(c.ev_rev)}</b></div></td>
                  <td className="small" style={{ whiteSpace: "nowrap" }}>{fmtDate(c.as_of)} <Ref id={c.source} /></td></tr>))}</tbody>
            </table></div>
          </div>
          <div className="stack" style={{ gap: 16 }}>
            <div className="panel">
              <div className="grid g2">
                <Kpi label="Median EV / Revenue" value={mx(C.comps.median)} status="calculated" sub={`${C.comps.n} comps`} />
                <Kpi label="Mean · range" value={mx(C.comps.mean, 2)} status="calculated" sub={`${mx(C.comps.low)}–${mx(C.comps.high)}`} />
              </div>
              <span className="small muted">Applying a multiple to Autire needs its revenue, which is not public <Tag s="missing" />. These are large, diversified public companies; a sub-scale vertical SaaS asset would usually be priced off private deals and growth, not these medians.</span>
            </div>
            <div className="panel">
              <h3>Precedent transactions</h3>
              {C.transactions.map((t) => (
                <div key={t.id} className="stack" style={{ gap: 2, paddingBottom: 8, borderBottom: "1px solid var(--line)" }}>
                  <div className="row between small"><b>{t.acquirer} → {t.target}</b><span className="muted">{fmtDate(t.date)}</span></div>
                  <span className="small muted">{t.what}</span>
                  <span className="small">{t.multiple != null ? <><b className="num">{t.approximate ? "≈ " : ""}{mx(t.multiple)}</b> revenue · {money(t.ev_m * 1e6)}{t.approximate ? "+" : ""} / {money(t.revenue_m * 1e6)}{t.approximate ? "+" : ""} ({t.revenue_basis}) <Tag s="calculated" /></> : <Tag s="missing">Terms undisclosed</Tag>} <Refs ids={t.sources} /></span>
                  {t.note && t.multiple != null && <span className="small muted">{t.note}</span>}
                </div>))}
            </div>
          </div>
        </div>
      </Section>

      {/* 5 ---------------------------------------------------------------- */}
      <Section id="p-reviews" num="5" title="Review site sentiment" lede="G2 and Capterra for Autire and its three closest reviewed competitors.">
        <div className="callout warn">
          <div className="stack" style={{ gap: 4, flex: "1 1 400px" }}>
            <span className="row" style={{ gap: 8 }}><b>Autire: no reviews found</b><Tag s="missing" /><Ref id={P.reviews.target.source} /></span>
            <span className="small">{P.reviews.target.finding}</span>
          </div>
        </div>
        <div className="grid g3">
          {P.reviews.competitors.map((r) => {
            const agg = C.reviews.find((x) => x.name === r.name);
            return (
              <div key={r.name} className="panel">
                <div className="panel-head"><h3>{r.name}</h3><span className="num" style={{ fontSize: 20 }}>{agg.weighted_rating.toFixed(2)}<span className="small muted"> / 5</span></span></div>
                <span className="small muted">Weighted by review count across both sites ({agg.reviews} reviews) <Tag s="calculated" /></span>
                {[["G2", r.g2], ["Capterra", r.capterra]].map(([site, s]) => (
                  <div key={site} className="row small" style={{ gap: 8, flexWrap: "nowrap" }}><span style={{ width: 62 }}>{site}</span><div style={{ flex: 1 }}><Bar v={s.rating} max={5} /></div><span className="num" style={{ width: 92, textAlign: "right" }}>{s.rating.toFixed(1)} ({s.count})</span><Ref id={s.source} /></div>))}
                <div className="stack" style={{ gap: 2 }}><span className="eyebrow" style={{ color: "var(--ok)" }}>What users like</span>{r.pros.map((x) => <span key={x.text} className="small">+ {x.text} <Ref id={x.source} /></span>)}</div>
                <div className="stack" style={{ gap: 2 }}><span className="eyebrow" style={{ color: "var(--risk)" }}>What users dislike</span>{r.cons.map((x) => <span key={x.text} className="small">− {x.text} <Ref id={x.source} /></span>)}</div>
              </div>);
          })}
        </div>
        <span className="small muted">Read-across for Autire: buyers reward time savings and responsive support (Fieldguide's 5.0 support score) and punish clunky interfaces and reduced support (Caseware). Autire's claim that 100% of its support team are former EBP auditors <Ref id="s12" /> is the thing to test in reference calls.</span>
      </Section>

      {/* 6 ---------------------------------------------------------------- */}
      <Section id="p-ai" num="6" title="AI readiness" lede={P.ai_readiness.rubric}>
        <div className="grid g-main">
          <div className="panel">
            <div className="table-wrap"><table>
              <thead><tr><th>Pillar</th><th>Signal</th><th>Evidence</th><th className="r">Score</th><th>Source</th></tr></thead>
              <tbody>{P.ai_readiness.signals.map((x) => (
                <tr key={x.id}><td className="small muted">{PILLAR[x.pillar]}</td><td className="small"><b>{x.title}</b></td><td className="small">{x.evidence}</td>
                  <td className="r"><span className="p-dots" aria-label={`${x.score} of 2`}>{[0, 1].map((i) => <i key={i} className={i < x.score ? "on" : ""} />)}</span></td>
                  <td style={{ whiteSpace: "nowrap" }}><Tag s={x.status} /> <Ref id={x.source} /></td></tr>))}</tbody>
            </table></div>
          </div>
          <div className="stack" style={{ gap: 16 }}>
            <div className="panel p-ready">
              <span className="eyebrow">Classification <Tag s="calculated" /></span>
              <span className="p-ready-label">{C.readiness.label}</span>
              <span className="num">{C.readiness.score} / {C.readiness.max} points · {Math.round(C.readiness.pct * 100)}% · evidence coverage {Math.round(C.readiness.coverage * 100)}%</span>
              {E.READINESS_PILLARS.map((p) => <div key={p} className="row small" style={{ gap: 8, flexWrap: "nowrap", width: "100%" }}><span style={{ width: 92 }}>{PILLAR[p]}</span><div style={{ flex: 1 }}><Bar v={C.readiness.pillars[p].score} max={C.readiness.pillars[p].max} /></div><span className="num">{C.readiness.pillars[p].score}/{C.readiness.pillars[p].max}</span></div>)}
              <span className="small muted">Strong where AI sits inside the audit workflow; behind on generative and agentic features, and no visible AI hiring.</span>
            </div>
            <div className="panel">
              <h3>Where to take it (ranked: 2 × impact − effort)</h3>
              {aiOpps.slice(0, 3).map((o) => <div key={o.id} className="stack" style={{ gap: 2 }}><span className="small"><b className="num">{o.rank}.</b> <b>{o.title}</b> <Tag s="inferred" /></span><span className="small muted">Impact {o.impact} · effort {o.effort}. {o.why} <Refs ids={o.sources} /></span></div>)}
              <span className="small muted">All five options with an impact × effort matrix: Company 360 → AI landscape.</span>
            </div>
          </div>
        </div>
      </Section>

      {/* 7 ---------------------------------------------------------------- */}
      <Section id="p-bullbear" num="7" title="Bull case, bear case & diligence areas" lede="Each point is an analyst judgment; the facts underneath are linked.">
        <div className="grid g2">
          {[["Bull case", P.bull, "var(--ok)"], ["Bear case", P.bear, "var(--risk)"]].map(([h, list, col]) => (
            <div key={h} className="panel" style={{ borderTop: `3px solid ${col}` }}>
              <h3 style={{ color: col }}>{h} <Tag s="inferred" /></h3>
              <ol className="p-list">{list.map((x, i) => <li key={i} className="small">{x.text} <Refs ids={x.sources} /></li>)}</ol>
            </div>))}
        </div>
        <div className="panel">
          <h3>Diligence areas</h3>
          <div className="table-wrap"><table>
            <thead><tr><th>Area</th><th>What to ask for</th><th>Why it matters</th></tr></thead>
            <tbody>{P.diligence.map((x) => <tr key={x.area}><td className="small"><b>{x.area}</b></td><td className="small">{x.ask}</td><td className="small muted">{x.why}</td></tr>)}</tbody>
          </table></div>
        </div>
      </Section>

      <Section id="p-questions" num="Q" title="Questions for the deal team before v2" lede="Answers change scope, so they come before the next version.">
        <div className="panel"><ol className="p-list p-q">{P.questions.map((q) => <li key={q}>{q}</li>)}</ol></div>
      </Section>

      <Section id="p-process" num="↺" title="How this primer was built" lede="The same pipeline runs for any company: research to a pack, validate, store, compute, render.">
        <div className="p-flow">
          {[["Research", `${d.sources.length} public sources opened; each fact keeps its URL, date and status`],
            ["Company pack", "packs/autire.json: claims, competitors, comps, reviews, AI signals, bull/bear"],
            ["Validator", "Rejects any number without a source, any Missing with a value, scores out of range"],
            ["Postgres", "primer__c, plus account, contact, evidence_claim__c, ai_signal__c (Salesforce-shaped)"],
            ["Engine", "engine.py / engine.js compute every estimate; an LLM never does the arithmetic"],
            ["This screen", live ? "Live: GET /api/accounts/autire/primer" : "Offline: same pack, same math in the browser"]].map(([h, t], i) => (
            <div key={h} className="p-step"><span className="p-step-n num">{i + 1}</span><b>{h}</b><span className="small muted">{t}</span></div>))}
        </div>
      </Section>

      <Section id="p-sources" num="§" title="Sources" lede={`All ${d.sources.length} retrieved ${fmtDate(d.sources[0].retrieved)}. Company and vendor pages are tagged as such in the text; they state the company's own view.`}>
        <div className="panel">
          <ol className="p-sources">{d.sources.map((s) => (
            <li key={s.id} value={Number(s.id.slice(1))} className="small"><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a> <span className="muted">· {s.publisher}{s.published ? ` · ${s.published}` : ""}</span></li>))}</ol>
        </div>
      </Section>
    </div>
  );
}
