// Company 360 → AI landscape tab (researched companies, live mode).
// What AI the company already uses, what competitors ship (both sourced), and recommended AI growth
// options, which are analyst inferences ranked by engine.rank_ai_opportunities (server) / rankAiOpportunities.
import { api } from "./api.js";
import { Tag } from "./ui.jsx";
import { offline } from "./offline.js";
const { useState, useEffect } = React;

const QUAD = { quick_win: "Quick win", big_bet: "Big bet", fill_in: "Fill-in", later: "Later" };
const QUAD_COLOR = { quick_win: "var(--ok)", big_bet: "var(--accent)", fill_in: "var(--muted)", later: "var(--faint)" };
// Pack text cites source ids like "(s19)"; the links are shown separately, so drop the ids from the prose.
const clean = (t) => (t || "").replace(/\s*\((?:s\d+)(?:,\s*s\d+)*\)/g, "");
const Src = ({ s }) => s && s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer" title={s.title || ""} style={{ color: "var(--accent)" }}>{s.publisher || "source"}</a> : null;

// Impact × effort matrix: numbered dots (rank), side by side when two share a cell.
function Matrix({ opps, sel, onPick }) {
  const W = 420, H = 300, L = 40, R = 12, T = 12, B = 34;
  const sx = (e) => L + ((e - 0.5) / 5) * (W - L - R);
  const sy = (i) => H - B - ((i - 0.5) / 5) * (H - T - B);
  const cells = {};
  opps.forEach((o) => { const k = `${o.effort},${o.impact}`; (cells[k] = cells[k] || []).push(o); });
  const midX = sx(2.5), midY = sy(3.5);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Recommended AI options by impact and effort" style={{ display: "block", maxWidth: 520 }}>
      <rect x={L} y={T} width={midX - L} height={midY - T} style={{ fill: "var(--oksoft)" }} />
      <rect x={midX} y={T} width={W - R - midX} height={midY - T} style={{ fill: "var(--accentsoft)" }} />
      <rect x={L} y={midY} width={W - R - L} height={H - B - midY} style={{ fill: "var(--panel2)" }} />
      <text x={L + 6} y={T + 14} style={{ fontSize: 11, fontWeight: 650, fill: "var(--ok)" }}>Quick wins</text>
      <text x={W - R - 6} y={T + 14} textAnchor="end" style={{ fontSize: 11, fontWeight: 650, fill: "var(--accent)" }}>Big bets</text>
      <text x={L + 6} y={H - B - 6} style={{ fontSize: 11, fill: "var(--muted)" }}>Fill-ins</text>
      <text x={W - R - 6} y={H - B - 6} textAnchor="end" style={{ fontSize: 11, fill: "var(--muted)" }}>Later</text>
      {[1, 2, 3, 4, 5].map((v) => <g key={v}>
        <text x={sx(v)} y={H - B + 14} textAnchor="middle" style={{ fontSize: 10.5, fill: "var(--muted)" }}>{v}</text>
        <text x={L - 8} y={sy(v) + 4} textAnchor="end" style={{ fontSize: 10.5, fill: "var(--muted)" }}>{v}</text></g>)}
      <text x={(L + W - R) / 2} y={H - 4} textAnchor="middle" style={{ fontSize: 11, fill: "var(--ink)" }}>Effort (1 = days, 5 = a major build)</text>
      <text transform={`translate(11 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" style={{ fontSize: 11, fill: "var(--ink)" }}>Impact on users and growth</text>
      {Object.values(cells).flatMap((group) => group.map((o, j) => {
        const x = sx(o.effort) + (j - (group.length - 1) / 2) * 26, y = sy(o.impact), on = sel === o.id;
        return (
          <g key={o.id} onClick={() => onPick(o.id)} style={{ cursor: "pointer" }} role="button" aria-label={`${o.rank}. ${o.title}`}>
            <circle cx={x} cy={y} r={on ? 12 : 10.5} style={{ fill: QUAD_COLOR[o.quadrant], stroke: "var(--panel)", strokeWidth: 2 }} />
            <text x={x} y={y + 4} textAnchor="middle" style={{ fontSize: 11, fontWeight: 700, fill: "var(--panel)" }}>{o.rank}</text>
          </g>);
      }))}
    </svg>
  );
}

export function AiLandscape({ slug, name, live: online = true }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  const [sel, setSel] = useState(null);
  useEffect(() => { (online ? api.aiLandscape(slug) : Promise.resolve().then(() => offline.aiLandscape(slug))).then(setD).catch((x) => setErr(x.message)); }, [slug, online]);
  if (err) return <div className="callout warn small">Could not load the AI landscape: {err}</div>;
  if (!d) return <p className="small muted">Loading AI landscape…</p>;
  if (!d.in_use.length && !d.opportunities.length) return <div className="callout info small">No AI landscape researched for {name} yet. Add an <code>ai_landscape</code> section to its pack (see packs/README.md).</div>;
  const features = d.in_use.filter((x) => x.title !== "Guardrails to keep");
  const guard = d.in_use.find((x) => x.title === "Guardrails to keep");
  const live = features.filter((x) => x.stage === "live").length, planned = features.filter((x) => x.stage === "planned").length;
  const top = d.opportunities[0];
  const nComp = d.competitors.filter((c) => c.stage === "live").length;
  const pick = (id) => { setSel(id); const el = document.getElementById(`ai-${id}`); if (el) el.scrollIntoView({ behavior: "smooth", block: "nearest" }); };
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="callout info">
        <div className="stack" style={{ gap: 4, flex: "1 1 360px" }}>
          <span className="eyebrow" style={{ color: "var(--accent)" }}>AI landscape · facts sourced, recommendations inferred</span>
          <span>{name} has {live} AI capabilit{live === 1 ? "y" : "ies"} live{planned ? ` and ${planned} announced as coming` : ""}. {nComp} competitor{nComp === 1 ? " already ships" : "s already ship"} AI in this space.{top ? ` Top recommendation: ${top.title.toLowerCase()} (${QUAD[top.quadrant].toLowerCase()}).` : ""}</span>
        </div>
      </div>

      <div className="grid g2">
        <div className="stack">
          <span className="eyebrow">AI in use today</span>
          <div className="table-wrap"><table>
            <thead><tr><th>Capability</th><th>Stage</th><th>Status</th><th>Source</th></tr></thead>
            <tbody>{features.map((x) => (
              <tr key={x.id}><td><b>{x.title}</b><br /><span className="small muted">{x.detail}</span></td>
                <td>{x.stage === "planned" ? <Tag s="assumption">Planned</Tag> : <Tag s="verified">Live</Tag>}</td>
                <td><Tag s={x.status} /></td><td className="small">{x.sources.map((s, i) => <Src key={i} s={s} />)}</td></tr>))}</tbody>
          </table></div>
        </div>
        <div className="stack">
          <span className="eyebrow">What competitors ship</span>
          <div className="table-wrap"><table>
            <thead><tr><th>Competitor</th><th>AI capability</th><th>Status</th><th>Source</th></tr></thead>
            <tbody>{d.competitors.map((x) => (
              <tr key={x.id}><td><b>{x.company}</b></td><td><b>{x.title}</b><br /><span className="small muted">{x.detail}</span></td>
                <td><Tag s={x.status} /></td><td className="small">{x.sources.length ? x.sources.map((s, i) => <Src key={i} s={s} />) : <span className="muted">—</span>}</td></tr>))}</tbody>
          </table></div>
          {guard && <div className="callout warn small"><div className="stack" style={{ gap: 2 }}><b>Guardrails to keep</b><span>{clean(guard.detail)}</span></div></div>}
        </div>
      </div>

      <div className="panel-head"><h3 style={{ margin: 0 }}>Recommended AI growth options</h3><span className="small muted">Inferred from the facts above · priority = 2 × impact − effort</span></div>
      <div className="grid g-main" style={{ alignItems: "start" }}>
        <div className="stack">
          {d.opportunities.map((o) => (
            <div key={o.id} id={`ai-${o.id}`} className="card" onClick={() => setSel(o.id)} style={{ cursor: "pointer", borderColor: sel === o.id ? "var(--accent)" : undefined }}>
              <div className="row between" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
                <b>{o.rank}. {o.title}</b>
                <span className="row" style={{ gap: 6, flexWrap: "nowrap" }}><span className="tag" style={{ background: "var(--panel2)", color: QUAD_COLOR[o.quadrant], borderColor: "var(--line)" }}>{QUAD[o.quadrant]}</span><Tag s="inferred" /></span>
              </div>
              <span className="small"><b>For:</b> {o.users}. {o.detail}</span>
              <span className="small muted"><b style={{ color: "var(--ink)" }}>Why:</b> {clean(o.rationale)}</span>
              <span className="small row" style={{ gap: 10 }}><span className="num">Impact {o.impact}/5 · Effort {o.effort}/5</span><span>Evidence: {o.sources.map((s, i) => <React.Fragment key={i}>{i ? " · " : ""}<Src s={s} /></React.Fragment>)}</span></span>
            </div>))}
        </div>
        <div className="panel" style={{ position: "sticky", top: 12 }}>
          <span className="eyebrow">Impact × effort</span>
          <Matrix opps={d.opportunities} sel={sel} onPick={pick} />
          <span className="small muted">Numbers match the list. Scores are analyst judgments; the reasoning and the evidence behind each one are on its card.</span>
        </div>
      </div>
    </div>
  );
}
