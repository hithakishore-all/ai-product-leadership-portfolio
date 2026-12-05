"""Company packs: one JSON file per company with every fact, its source and its status.

validate(pack)          -> list of human-readable problems (empty = OK)
import_pack(conn, pack) -> summary dict; safe to re-run (replaces that company's records)

The pack format is documented in packs/README.md.
"""
import re
from typing import List

STATUSES = {"verified", "calculated", "company", "third", "inferred", "assumption", "missing", "disputed"}
STAGES = {"Identified", "Initial Screen", "Qualified", "Diligence", "Partner Review", "IC", "Closed / Passed"}
RECORD_TYPES = {"Startup", "PE Target", "Investor"}
ADDON_CRITERIA = ("product_gap", "cross_sell", "availability", "integration", "size_fit")


def slugify(name: str) -> str:
    return "".join(ch for ch in name.lower() if ch.isalnum())


def validate(pack: dict, segment_ids=None) -> List[str]:
    p = []
    if not isinstance(pack, dict):
        return ["The pack must be a JSON object."]
    if pack.get("pack_version") != "1.0":
        p.append("pack_version must be \"1.0\".")
    sources = {s.get("id"): s for s in pack.get("sources", []) if isinstance(s, dict)}
    for s in pack.get("sources", []):
        for k in ("id", "publisher", "url", "retrieved"):
            if not s.get(k):
                p.append(f"Source {s.get('id', '?')} is missing '{k}'.")
        if s.get("url") and not re.match(r"^https?://", s["url"]):
            p.append(f"Source {s.get('id')} url must start with http:// or https://.")
    a = pack.get("account") or {}
    if not a.get("name"):
        p.append("account.name is required.")
    if a.get("record_type", "Startup") not in RECORD_TYPES:
        p.append(f"account.record_type must be one of {sorted(RECORD_TYPES)}.")
    segs = a.get("segments") or []
    if segs and sum(1 for s in segs if s.get("is_primary")) != 1:
        p.append("account.segments needs exactly one entry with is_primary: true (or leave segments empty "
                 "for a company outside the tracked segments).")
    if segment_ids is not None:
        for s in segs:
            if s.get("segment_id") not in segment_ids:
                p.append(f"Unknown segment_id '{s.get('segment_id')}'. Known: {sorted(segment_ids)}.")
    ids = set()
    for c in pack.get("claims", []):
        cid = c.get("id")
        if not cid:
            p.append("Every claim needs an id."); continue
        if cid in ids:
            p.append(f"Claim id '{cid}' is used twice.")
        ids.add(cid)
        if c.get("status") not in STATUSES:
            p.append(f"Claim {cid}: status must be one of {sorted(STATUSES)}.")
        if c.get("status") == "missing" and c.get("value") not in (None, "", "—"):
            p.append(f"Claim {cid}: a missing claim cannot have a value.")
        if c.get("status") not in ("missing", "assumption") and c.get("source") not in sources:
            p.append(f"Claim {cid}: every non-missing claim needs a source id from 'sources'.")
    for r in pack.get("funding_rounds", []):
        if not r.get("id") or not r.get("stage"):
            p.append(f"Funding round {r.get('id', '?')} needs id and stage.")
        if r.get("amount_usd_m") is None and not r.get("amount_local"):
            p.append(f"Funding round {r.get('id', '?')} needs amount_usd_m, or amount_local \"Undisclosed\" when the amount is not public.")
        if r.get("source") not in sources:
            p.append(f"Funding round {r.get('id', '?')} needs a source id from 'sources'.")
    for row in pack.get("customer_arr", []):
        if row.get("opening") is None or row.get("ending") is None:
            p.append("Every customer_arr row needs opening and ending (in $K).")
    for t in pack.get("addon_targets", []):
        tid = t.get("id", "?")
        for k in ("id", "name", "slug", "adds"):
            if not t.get(k):
                p.append(f"Add-on target {tid} needs '{k}'.")
        if t.get("available", True):
            sc = t.get("scores") or {}
            for k in ADDON_CRITERIA:
                if not isinstance(sc.get(k), int) or not 1 <= sc[k] <= 5:
                    p.append(f"Add-on target {tid}: scores.{k} must be a whole number from 1 to 5.")
        elif not t.get("unavailable_reason"):
            p.append(f"Add-on target {tid} is not available; say why in unavailable_reason.")
        for f in t.get("facts", []):
            if f.get("status") not in STATUSES - {"missing"}:
                p.append(f"Add-on target {tid}: fact '{f.get('name')}' needs a status other than missing (list gaps in 'unknowns').")
            if f.get("status") not in ("assumption",) and f.get("source") not in sources:
                p.append(f"Add-on target {tid}: fact '{f.get('name')}' needs a source id from 'sources'.")
    ai = pack.get("ai_landscape") or {}
    for kind in ("in_use", "competitors"):
        for x in ai.get(kind, []):
            if not x.get("id") or not x.get("name"):
                p.append(f"ai_landscape.{kind}: every entry needs id and name.")
            if x.get("status") not in STATUSES:
                p.append(f"ai_landscape {x.get('id', '?')}: status must be one of {sorted(STATUSES)}.")
            if x.get("status") not in ("missing", "assumption") and x.get("source") not in sources:
                p.append(f"ai_landscape {x.get('id', '?')}: needs a source id from 'sources'.")
    for x in ai.get("opportunities", []):
        oid = x.get("id", "?")
        for k in ("id", "title", "users", "why"):
            if not x.get(k):
                p.append(f"AI opportunity {oid} needs '{k}'.")
        for k in ("impact", "effort"):
            if not isinstance(x.get(k), int) or not 1 <= x[k] <= 5:
                p.append(f"AI opportunity {oid}: {k} must be a whole number from 1 to 5.")
        if not x.get("sources") or any(s not in sources for s in x["sources"]):
            p.append(f"AI opportunity {oid}: 'sources' must list source ids that back the reasoning.")
    if pack.get("primer") is not None:
        p.extend(validate_primer(pack["primer"], sources))
    o = pack.get("opportunity")
    if o and o.get("stage_name") not in STAGES:
        p.append(f"opportunity.stage_name must be one of {sorted(STAGES)}.")
    return p


PRIMER_INPUTS = ("audits_per_year", "fee_low", "fee_high", "software_price_per_plan", "plans_removed_by_rule", "hours_low", "hours_high")
PILLARS = {"product", "tech", "org"}


def validate_primer(pr: dict, sources: dict) -> List[str]:
    """The Private Company Primer rules: every number and claim cites a source the pack lists;
    estimates are never stored (the engine computes them from these inputs); unknowns stay Missing."""
    p = []
    ok = lambda sid: sid in sources
    many = lambda ids: bool(ids) and all(ok(s) for s in ids)
    if not pr.get("as_of"):
        p.append("primer.as_of is required.")
    for item in pr.get("overview", []):
        if item.get("status") == "missing":
            if item.get("value") not in (None, ""):
                p.append(f"Primer overview '{item.get('label')}': a missing item cannot have a value.")
        elif not ok(item.get("source")):
            p.append(f"Primer overview '{item.get('label')}' needs a source id from 'sources'.")
    for item in (pr.get("customers") or {}).get("persona", []):
        if item.get("status") not in STATUSES:
            p.append(f"Primer customer persona '{item.get('label')}': status must be one of {sorted(STATUSES)}.")
        elif item.get("status") != "missing" and not ok(item.get("source")):
            p.append(f"Primer customer persona '{item.get('label')}' needs a source id from 'sources' (inferences cite the evidence behind them).")
    inputs = (pr.get("market") or {}).get("inputs") or {}
    for k in PRIMER_INPUTS:
        x = inputs.get(k)
        if not x:
            p.append(f"primer.market.inputs.{k} is required (the market estimate is computed from it)."); continue
        if not isinstance(x.get("value"), (int, float)) or isinstance(x.get("value"), bool) or x["value"] < 0:
            p.append(f"primer.market.inputs.{k}.value must be a non-negative number.")
        if not ok(x.get("source")):
            p.append(f"primer.market.inputs.{k} needs a source id from 'sources'.")
    m = pr.get("market") or {}
    for kind in ("growth", "structure"):
        for x in m.get(kind, []):
            if not ok(x.get("source")):
                p.append(f"primer.market.{kind}: '{x.get('label') or x.get('year')}' needs a source id.")
    for kind in ("tailwinds", "headwinds"):
        for x in m.get(kind, []):
            if not many(x.get("sources")):
                p.append(f"primer.market.{kind}: '{x.get('title')}' needs sources from 'sources'.")
    for c in pr.get("competitors", []):
        if not c.get("id") or not c.get("name"):
            p.append("Every primer competitor needs id and name.")
        if not many(c.get("sources")):
            p.append(f"Primer competitor {c.get('id', '?')} needs sources from 'sources'.")
        if c.get("funding_usd_m") is not None and not isinstance(c["funding_usd_m"], (int, float)):
            p.append(f"Primer competitor {c.get('id', '?')}: funding_usd_m must be a number or null (undisclosed).")
    for c in pr.get("comps", []):
        if not isinstance(c.get("ev_rev"), (int, float)) or c["ev_rev"] <= 0:
            p.append(f"Comp {c.get('name', '?')}: ev_rev must be a positive number.")
        if not ok(c.get("source")) or not c.get("as_of"):
            p.append(f"Comp {c.get('name', '?')} needs a source id and an as_of date.")
    for t in pr.get("transactions", []):
        if not many(t.get("sources")):
            p.append(f"Transaction {t.get('id', '?')} needs sources from 'sources'.")
    rv = pr.get("reviews") or {}
    if not rv.get("target") or not ok(rv["target"].get("source")):
        p.append("primer.reviews.target needs a source id (a 'no reviews found' finding is still sourced).")
    for e in [rv.get("target") or {}] + rv.get("competitors", []):
        for site in ("g2", "capterra"):
            s = e.get(site)
            if s is None:
                continue
            if not isinstance(s.get("rating"), (int, float)) or not 0 <= s["rating"] <= 5 or not isinstance(s.get("count"), int):
                p.append(f"Reviews {e.get('name', '?')} {site}: rating must be 0-5 and count a whole number.")
            if not ok(s.get("source")):
                p.append(f"Reviews {e.get('name', '?')} {site} needs a source id.")
        for side in ("pros", "cons"):
            for x in e.get(side, []):
                if not ok(x.get("source")):
                    p.append(f"Reviews {e.get('name', '?')} {side}: '{x.get('text')}' needs a source id.")
    for x in (pr.get("ai_readiness") or {}).get("signals", []):
        sid = x.get("id", "?")
        if x.get("pillar") not in PILLARS:
            p.append(f"AI readiness signal {sid}: pillar must be one of {sorted(PILLARS)}.")
        if x.get("score") not in (0, 1, 2):
            p.append(f"AI readiness signal {sid}: score must be 0, 1 or 2.")
        if x.get("status") not in STATUSES:
            p.append(f"AI readiness signal {sid}: status must be one of {sorted(STATUSES)}.")
        if x.get("status") == "missing":
            if x.get("score") not in (0, None):
                p.append(f"AI readiness signal {sid}: missing evidence must score 0.")
        elif not ok(x.get("source")):
            p.append(f"AI readiness signal {sid} needs a source id.")
    for kind in ("bull", "bear"):
        for x in pr.get(kind, []):
            if not many(x.get("sources")):
                p.append(f"primer.{kind}: every point needs sources from 'sources'.")
    if not 3 <= len(pr.get("questions", [])) <= 5:
        p.append("primer.questions needs 3 to 5 questions for the deal team.")
    return p


def import_pack(conn, pack: dict, file_name: str = "pack.json") -> dict:
    seg_ids = {r["id"] for r in conn.execute("SELECT id FROM segment__c").fetchall()}
    problems = validate(pack, seg_ids)
    if problems:
        raise ValueError("Pack is not valid:\n- " + "\n- ".join(problems))
    a = pack["account"]
    slug = a.get("slug") or slugify(a["name"])
    sources = {s["id"]: s for s in pack.get("sources", [])}

    # Replace this company's records if it was imported before (opportunity first: no cascade there).
    old = conn.execute("SELECT id FROM account WHERE slug = %s", (slug,)).fetchone()
    if old:
        conn.execute("DELETE FROM opportunity WHERE account_id = %s", (old["id"],))
        conn.execute("DELETE FROM account WHERE id = %s", (old["id"],))

    acct = conn.execute(
        """INSERT INTO account (slug, name, record_type, description, billing_city, billing_country, number_of_employees,
           company_stage, sub_segment, website, founded_year, is_synthetic)
           VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) RETURNING id""",
        (slug, a["name"], a.get("record_type", "Startup"), a.get("description"), a.get("billing_city"), a.get("billing_country"),
         a.get("number_of_employees"), a.get("company_stage"), a.get("sub_segment"), a.get("website"), a.get("founded_year"),
         bool(pack.get("is_synthetic", False)))).fetchone()["id"]
    for s in a.get("segments") or []:
        conn.execute("INSERT INTO account_segment__c VALUES (%s, %s, %s)", (acct, s["segment_id"], bool(s.get("is_primary"))))

    doc = conn.execute("INSERT INTO content_document (account_id, title, file_type) VALUES (%s, %s, 'Company pack') RETURNING id",
                       (acct, file_name)).fetchone()["id"]

    for c in pack.get("contacts", []):
        conn.execute("INSERT INTO contact (account_id, name, title, domain_evidence, evidence_status) VALUES (%s,%s,%s,%s,%s)",
                     (acct, c["name"], c.get("title"), c.get("domain_evidence"), c.get("evidence_status", "third")))

    primary = next((s["segment_id"] for s in a.get("segments") or [] if s.get("is_primary")), None)
    for r in pack.get("funding_rounds", []):
        conn.execute("DELETE FROM funding_round__c WHERE id = %s", (r["id"],))
        conn.execute("INSERT INTO funding_round__c (id, account_id, segment_id, stage, quarter, amount_usd_m, source) VALUES (%s,%s,%s,%s,%s,%s,%s)",
                     (r["id"], acct, r.get("segment_id", primary), r["stage"], r.get("quarter", r.get("announced", "")),
                      r["amount_usd_m"], sources[r["source"]]["url"]))
        for inv in r.get("investors", []):
            row = conn.execute("SELECT id FROM account WHERE name = %s", (inv["name"],)).fetchone()
            inv_id = row["id"] if row else conn.execute(
                "INSERT INTO account (slug, name, record_type, is_synthetic) VALUES (%s, %s, 'Investor', FALSE) RETURNING id",
                (slugify(inv["name"]), inv["name"])).fetchone()["id"]
            conn.execute("INSERT INTO round_participant__c VALUES (%s, %s) ON CONFLICT DO NOTHING", (r["id"], inv_id))

    for c in pack.get("claims", []):
        src = sources.get(c.get("source")) or {}
        locator = f"{src['publisher']} · {src.get('published', '')}".strip(" ·") if src else (c.get("note") or "Not public")
        conn.execute(
            """INSERT INTO evidence_claim__c (id, account_id, name, value_text, status, locator, is_critical, note,
               source_title, source_url, retrieved_date) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
               ON CONFLICT (id) DO UPDATE SET account_id = EXCLUDED.account_id""",
            (c["id"], acct, c["name"], c.get("value") if c.get("value") is not None else "—", c["status"], locator,
             bool(c.get("critical")), c.get("note"), src.get("title"), src.get("url"), src.get("retrieved")))

    for i, row in enumerate(pack.get("customer_arr", []), start=2):
        conn.execute("INSERT INTO customer_arr__c (account_id, content_document_id, row_number, customer, opening_arr_k, ending_arr_k) "
                     "VALUES (%s,%s,%s,%s,%s,%s)", (acct, doc, i, row.get("customer", f"Row {i}"), row["opening"], row["ending"]))

    o = pack.get("opportunity")
    if o:
        oid = o.get("id", slug)
        conn.execute("DELETE FROM opportunity WHERE id = %s", (oid,))
        conn.execute("""INSERT INTO opportunity (id, account_id, fund_id, name, round_label, amount_usd_m, stage_name, owner_name, flag)
                        VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                     (oid, acct, o.get("fund_id", "f2"), f"{a['name']} · {o.get('round_label', '')}".strip(" ·"), o.get("round_label"),
                      o.get("amount_usd_m"), o["stage_name"], o.get("owner_name"), o.get("flag")))
        conn.execute("INSERT INTO opportunity_field_history (opportunity_id, old_value, new_value, created_by) VALUES (%s, NULL, %s, 'pack import')",
                     (oid, o["stage_name"]))

    for t in pack.get("addon_targets", []):
        import_addon(conn, acct, t, sources)

    import_ai_landscape(conn, acct, pack.get("ai_landscape") or {}, sources)

    if pack.get("primer"):
        import json
        conn.execute("INSERT INTO primer__c (account_id, as_of, data, sources) VALUES (%s, %s, %s, %s)",
                     (acct, pack["primer"]["as_of"], json.dumps(pack["primer"]), json.dumps(pack.get("sources", []))))

    claims = pack.get("claims", [])
    return {"addon_targets": len(pack.get("addon_targets", [])), "primer": bool(pack.get("primer")),
            "account": slug, "claims": len(claims), "sources": len(sources),
            "missing": sum(1 for c in claims if c["status"] == "missing"),
            "disputed": sum(1 for c in claims if c["status"] == "disputed"),
            "funding_rounds": len(pack.get("funding_rounds", [])), "opportunity": bool(o)}


def import_addon(conn, platform_id: int, t: dict, sources: dict) -> None:
    """One add-on candidate: the target becomes a 'PE Target' account with its sourced facts as evidence claims."""
    import json
    old = conn.execute("SELECT id, is_synthetic FROM account WHERE slug = %s", (t["slug"],)).fetchone()
    if old and old["is_synthetic"]:
        raise ValueError(f"Add-on target slug '{t['slug']}' is a fictional demo company.")
    if old:
        conn.execute("DELETE FROM account WHERE id = %s", (old["id"],))
    city, _, region = (t.get("hq") or "").partition(", ")
    acct = conn.execute(
        """INSERT INTO account (slug, name, record_type, description, website, billing_city, billing_country, is_synthetic)
           VALUES (%s,%s,'PE Target',%s,%s,%s,%s,FALSE) RETURNING id""",
        (t["slug"], t["name"], t.get("description"), t.get("website"), city or None, region or None)).fetchone()["id"]
    for i, f in enumerate(t.get("facts", []), start=1):
        src = sources.get(f.get("source")) or {}
        conn.execute(
            """INSERT INTO evidence_claim__c (id, account_id, name, value_text, status, locator, note, source_title, source_url, retrieved_date)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
            (f"{t['slug']}-f{i}", acct, f["name"], f.get("value"), f["status"],
             f"{src.get('publisher', '')} · {src.get('published', '')}".strip(" ·") or None, f.get("note"),
             src.get("title"), src.get("url"), src.get("retrieved")))
    for i, u in enumerate(t.get("unknowns", []), start=1):
        conn.execute("INSERT INTO evidence_claim__c (id, account_id, name, value_text, status, note) VALUES (%s,%s,%s,'—','missing','Not public')",
                     (f"{t['slug']}-u{i}", acct, u))
    sc = t.get("scores") or {}
    conn.execute(
        """INSERT INTO addon_target__c (id, platform_account_id, target_account_id, adds, ownership, is_available, unavailable_reason,
           product_gap, cross_sell, availability, integration, size_fit, rationale)
           VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
        (t["id"], platform_id, acct, t["adds"], t.get("ownership"), bool(t.get("available", True)), t.get("unavailable_reason"),
         *[sc.get(k) for k in ADDON_CRITERIA], json.dumps(t.get("rationale") or {})))


def import_ai_landscape(conn, acct: int, ai: dict, sources: dict) -> None:
    """AI in use, competitors' AI (both sourced) and recommended AI opportunities (always 'inferred')."""
    import json
    ref = lambda sid: {k: (sources.get(sid) or {}).get(k) for k in ("title", "url", "published", "publisher")}
    order = 0
    for kind, key in (("in_use", "in_use"), ("competitor", "competitors")):
        for x in ai.get(key, []):
            order += 1
            conn.execute(
                """INSERT INTO ai_signal__c (id, account_id, kind, title, detail, company, stage, status, sources, sort_order)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                (x["id"], acct, kind, x["name"], x.get("detail"), x.get("company"), x.get("stage"), x["status"],
                 json.dumps([ref(x["source"])] if x.get("source") in sources else []), order))
    for x in ai.get("opportunities", []):
        order += 1
        conn.execute(
            """INSERT INTO ai_signal__c (id, account_id, kind, title, detail, users, rationale, status, impact, effort, sources, sort_order)
               VALUES (%s,%s,'opportunity',%s,%s,%s,%s,'inferred',%s,%s,%s,%s)""",
            (x["id"], acct, x["title"], x.get("what"), x["users"], x["why"], x["impact"], x["effort"],
             json.dumps([dict(ref(s), id=s) for s in x.get("sources", [])]), order))
    if ai.get("guardrails"):
        conn.execute("""INSERT INTO ai_signal__c (id, account_id, kind, title, detail, stage, status, sort_order)
                        VALUES (%s,%s,'in_use','Guardrails to keep',%s,'live','inferred',%s)""",
                     (f"{acct}-ai-guardrails", acct, ai["guardrails"], order + 1))
