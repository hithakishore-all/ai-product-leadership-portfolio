"""Private Company Primer (v2.0): sourced inputs in, engine-computed numbers out.
The expected numbers are worked by hand in the docstrings and match web/tests/engine.test.mjs."""
import copy
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import engine
from app.main import app
from app.packs import validate

client = TestClient(app)
AU = json.loads((Path(__file__).resolve().parents[2] / "packs" / "autire.json").read_text())
SEGS = {"po", "me", "as", "ha", "ir", "dc"}


def test_autire_pack_is_valid():
    assert validate(AU, SEGS) == []


def test_market_sizing():
    """86,863 plans × $8,000–$20,000 fees; × $750 per plan; (86,863 − 19,500) × $750; × 40–80 hours."""
    m = engine.primer_market(AU["primer"]["market"]["inputs"])
    assert (m["fee_pool_low"], m["fee_pool_high"]) == (694_904_000, 1_737_260_000)
    assert m["software_tam"] == 65_147_250
    assert (m["audits_after_rule"], m["software_tam_after_rule"]) == (67_363, 50_522_250)
    assert (m["hours_low"], m["hours_high"]) == (3_474_520, 6_949_040)


def test_comps_and_transactions():
    """EV/Revenue 2.3, 3.4, 3.6, 3.6, 5.5, 6.5 → median 3.6, mean 4.15. SafeSend 600/60 = 10x; AuditBoard 3,000+/200+ ≈ 15x."""
    c = engine.primer_comps(AU["primer"]["comps"])
    assert (c["n"], c["median"], c["low"], c["high"]) == (6, 3.6, 2.3, 6.5)
    assert c["mean"] == pytest.approx(4.15)
    t = {x["id"]: x for x in engine.primer_transactions(AU["primer"]["transactions"])}
    assert t["t-safesend"]["multiple"] == 10 and not t["t-safesend"]["approximate"]
    assert t["t-auditboard"]["multiple"] == 15 and t["t-auditboard"]["approximate"]
    assert t["t-autire"]["multiple"] is None          # undisclosed stays undisclosed
    assert engine.primer_comps([])["median"] is None
    assert engine.primer_comps([{"ev_rev": 2}, {"ev_rev": 4}])["median"] == 3


def test_funding_and_founded():
    """Since 4 Dec 2023: DataSnipper $100M + Fieldguide $75M = $175M; AuditMiner's round counted as undisclosed."""
    f = engine.primer_funding(AU["primer"]["competitors"], AU["primer"]["funding_window_start"], 2017)
    assert f["disclosed_usd_m"] == 175
    assert [r["name"] for r in f["undisclosed_rounds"]] == ["AuditMiner"]
    assert f["founded_years"] == [2017, 2017, 2019, 2020] and f["founded_in_window"] == 0   # none founded since 2023
    assert (f["direct_competitors"], f["competitors"]) == (3, 7)


def test_reviews_weighted_and_missing_stays_missing():
    """DataSnipper (4.8×219 + 4.7×131)/350; Autire has no profile → None, ranked last, never 0."""
    r = engine.primer_reviews([AU["primer"]["reviews"]["target"]] + AU["primer"]["reviews"]["competitors"])
    assert [x["name"] for x in r] == ["DataSnipper", "Fieldguide", "Caseware", "Autire"]
    assert r[0]["weighted_rating"] == pytest.approx(4.7626, abs=1e-4)
    assert r[1]["weighted_rating"] == pytest.approx(4.6423, abs=1e-4)
    assert r[2]["weighted_rating"] == pytest.approx(4.1698, abs=1e-4)
    assert r[3]["weighted_rating"] is None and r[3]["reviews"] == 0


def test_ai_readiness_classification():
    """12 of 20 points = 60% → Developing; 9 of 10 signals have evidence."""
    a = engine.ai_readiness(AU["primer"]["ai_readiness"]["signals"])
    assert (a["score"], a["max"], a["label"]) == (12, 20, "Developing")
    assert a["coverage"] == pytest.approx(0.9)
    assert {p: (v["score"], v["max"]) for p, v in a["pillars"].items()} == {"product": (4, 6), "tech": (4, 6), "org": (4, 8)}
    sig = lambda s: [{"pillar": "product", "score": s, "status": "company"}]
    assert [engine.ai_readiness(sig(s))["label"] for s in (2, 1, 0)] == ["Leading", "Developing", "Lagging"]


def test_validator_rejects_unsourced_numbers_and_bad_scores():
    bad = copy.deepcopy(AU)
    pr = bad["primer"]
    pr["market"]["inputs"]["fee_low"]["source"] = "nope"                 # number with no source
    pr["comps"][0]["ev_rev"] = -1                                         # impossible multiple
    pr["ai_readiness"]["signals"][7]["score"] = 2                         # missing evidence can't score
    pr["reviews"]["competitors"][0]["g2"]["rating"] = 7                   # out of range
    pr["bear"][0]["sources"] = []                                         # judgment with nothing behind it
    pr["questions"] = pr["questions"][:2]                                 # 3–5 questions required
    del pr["market"]["inputs"]["hours_high"]                              # estimate input missing
    msgs = " ".join(validate(bad, SEGS))
    for needle in ("fee_low", "ev_rev", "r-o2", "rating must be 0-5", "primer.bear", "3 to 5", "hours_high"):
        assert needle in msgs, needle


@pytest.fixture
def db():
    if client.get("/api/health").json()["status"] != "ok":
        pytest.skip("Postgres not reachable")


def test_primer_endpoint(db):
    r = client.get("/api/accounts/autire/primer")
    assert r.status_code == 200
    d = r.json()
    assert d["account"] == "Autire" and len(d["sources"]) == len(AU["sources"])
    assert d["computed"]["market"]["software_tam"] == 65_147_250
    assert d["computed"]["readiness"]["label"] == "Developing"
    assert d["evidence"]["missing"] == sum(c["status"] == "missing" for c in AU["claims"])
    assert client.get("/api/accounts/parentsquare/primer").status_code == 404
