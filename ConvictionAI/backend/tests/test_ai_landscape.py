"""AI landscape: what the company uses, what competitors ship, and ranked AI growth options.
Expected order matches web/tests/engine.test.mjs."""
import copy
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import engine
from app.main import app
from app.packs import validate

client = TestClient(app)
PS = json.loads((Path(__file__).resolve().parents[2] / "packs" / "parentsquare.json").read_text())
SEGS = {"po", "me", "as", "ha", "ir", "dc"}
ORDER = [("ps-opp-absence", 7, "big_bet"), ("ps-opp-appassistant", 6, "quick_win"), ("ps-opp-postcopilot", 6, "quick_win"),
         ("ps-opp-safety", 4, "fill_in"), ("ps-opp-supercopilot", 4, "fill_in"), ("ps-opp-payments", 3, "later")]


def test_ranking_and_quadrants():
    r = engine.rank_ai_opportunities(PS["ai_landscape"]["opportunities"])
    assert [(o["id"], o["priority"], o["quadrant"]) for o in r] == ORDER
    assert [engine.ai_quadrant(i, e) for i, e in [(5, 1), (4, 3), (3, 2), (2, 5)]] == ["quick_win", "big_bet", "fill_in", "later"]


def test_pack_rules_for_ai_landscape():
    assert validate(PS, SEGS) == []
    bad = copy.deepcopy(PS)
    bad["ai_landscape"]["in_use"][0]["source"] = "nope"            # unsourced AI feature
    bad["ai_landscape"]["opportunities"][0]["impact"] = 9           # out of range
    bad["ai_landscape"]["opportunities"][1]["sources"] = []         # recommendation with no evidence behind it
    msgs = " ".join(validate(bad, SEGS))
    assert "ps-ai-assistant" in msgs and "ps-opp-absence" in msgs and "ps-opp-appassistant" in msgs


@pytest.fixture
def db():
    if client.get("/api/health").json()["status"] != "ok":
        pytest.skip("Postgres not reachable")
    client.post("/api/demo/reset")


def test_endpoint(db):
    r = client.get("/api/accounts/parentsquare/ai-landscape").json()
    assert [(o["id"], o["priority"], o["quadrant"]) for o in r["opportunities"]] == ORDER
    assert all(o["status"] == "inferred" and o["sources"] and o["sources"][0]["url"] for o in r["opportunities"])
    live = [x for x in r["in_use"] if x["stage"] == "live" and x["status"] != "inferred"]
    assert any(x["title"] == "AI Assistant for Smart Sites" for x in live) and all(x["sources"] for x in live)
    assert any(x["company"] == "SchoolStatus" for x in r["competitors"])
    co = client.get("/api/accounts/clearops/ai-landscape").json()
    assert co["opportunities"][0]["id"] == "co-opp-forecast"
    assert client.get("/api/accounts/helioops/ai-landscape").json()["opportunities"] == []
