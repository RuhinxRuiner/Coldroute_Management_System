"""Tests for feature 7. Run from the backend folder:  python -m pytest -q"""
import sys
from decimal import Decimal
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from backend.app.Features import feature7
import pytest
import sqlglot

from app import auth
from app.main import app

# rows exactly as the SQL returns them for the seed data in database/schema.sql
SEED_ROWS = [
    {"batch_id": 1, "item_name": "Fresh Milk", "shipment_id": 1, "supplier": "Brac Fisheries",
     "truck": "DHAKA-METRO-11-1001", "store": "FreshMart Dhanmondi", "boxes_rejected": 30,
     "unit_cost": Decimal("20.00"), "loss": Decimal("600.00"),
     "spoilage_reason": "Temperature spike during transit", "liable_party": "CARRIER"},
    {"batch_id": 5, "item_name": "Lettuce", "shipment_id": 4, "supplier": "Aarong Dairy",
     "truck": "DHAKA-METRO-11-1001", "store": "FreshMart Gulshan", "boxes_rejected": 12,
     "unit_cost": Decimal("10.00"), "loss": Decimal("120.00"),
     "spoilage_reason": "Wilted leaves on arrival", "liable_party": "SUPPLIER"},
]


def test_totals_split_between_carrier_and_supplier():
    rep = feature7.build_loss_report(SEED_ROWS)
    cards = {c["icon"]: c["value"] for c in rep["summary"]}
    assert cards["loss"] == "\u09f3720.00"
    assert cards["carrier"] == "\u09f3600.00"
    assert cards["supplier"] == "\u09f3120.00"


def test_table_rows_and_basis():
    rows = feature7.build_loss_report(SEED_ROWS)["rows"]
    assert rows[0]["party"] == "CARRIER" and rows[0]["basis"] == "Temperature alert in transit"
    assert rows[1]["party"] == "SUPPLIER" and rows[1]["basis"] == "Quality claim"
    assert rows[0]["loss"] == "\u09f3600.00"


def test_chart_groups_by_item():
    data = feature7.build_loss_report(SEED_ROWS)["chart"]["data"]
    assert data[0] == {"name": "Fresh Milk", "carrier": 600.0, "supplier": 0.0}
    assert data[1] == {"name": "Lettuce", "carrier": 0.0, "supplier": 120.0}


def test_empty_report():
    rep = feature7.build_loss_report([])
    assert rep["rows"] == [] and rep["summary"][0]["value"] == "\u09f30.00"


def test_sql_is_valid_mysql_and_uses_case_when():
    tree = sqlglot.parse_one(feature7.LOSS_SQL, read="mysql")
    assert tree.find(sqlglot.exp.Case) is not None


# ---- route test with a fake database (no MariaDB needed) ----
class FakeCursor:
    def __enter__(self): return self
    def __exit__(self, *a): return False
    def execute(self, sql, args=None): self.sql = sql
    def fetchall(self): return SEED_ROWS


class FakeDB:
    def cursor(self): return FakeCursor()


@pytest.fixture
def client_for(monkeypatch):
    """A test client signed in with the given permissions (monkeypatch undoes it afterwards)."""

    def make(permissions):
        monkeypatch.setattr(feature7, "get_db", lambda: FakeDB())
        monkeypatch.setattr(auth, "current_user", lambda: {"user_id": 3, "permissions": permissions})
        return app.test_client()

    return make


def test_finance_auditor_can_open_report(client_for):
    r = client_for(["dashboard.view", "reports.loss"]).get("/api/reports/loss")
    assert r.status_code == 200 and len(r.get_json()["rows"]) == 2


def test_other_roles_are_blocked(client_for):
    r = client_for(["dashboard.view", "batches.manage"]).get("/api/reports/loss")
    assert r.status_code == 403
