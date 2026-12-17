"""Report features (Member 3): 7 Spoilage loss and liability split.


"""
from decimal import Decimal

from flask import Blueprint

from ..auth import require
from ..db import get_db

bp = Blueprint("reports", __name__, url_prefix="/api/reports")

CARRIER, SUPPLIER = "CARRIER", "SUPPLIER"
TAKA = "\u09f3"  # the taka sign


LOSS_SQL = """
SELECT
    b.batch_id,
    b.item_name,
    b.shipment_id,
    sup.company_name AS supplier,
    tr.license_plate AS truck,
    st.store_name AS store,
    b.boxes_rejected,
    b.unit_cost,
    b.boxes_rejected * b.unit_cost AS loss,
    b.spoilage_reason,
    CASE
        WHEN MAX(CASE WHEN al.alert_level <> 'NONE' THEN 1 ELSE 0 END) = 1
        THEN 'CARRIER'
        ELSE 'SUPPLIER'
    END AS liable_party
FROM Cargo_Batch b
JOIN Shipment sh       ON sh.shipment_id = b.shipment_id
JOIN Supplier sup      ON sup.supplier_id = b.supplier_id
JOIN Truck tr          ON tr.truck_id = sh.truck_id
JOIN Retail_Store st   ON st.store_id = sh.store_id
LEFT JOIN Temperature_With_Alert al
    ON al.shipment_id = b.shipment_id
WHERE b.boxes_rejected > 0
  AND sh.shipment_status = 'DELIVERED'
GROUP BY
    b.batch_id,
    b.item_name,
    b.shipment_id,
    sup.company_name,
    tr.license_plate,
    st.store_name,
    b.boxes_rejected,
    b.unit_cost,
    b.spoilage_reason
ORDER BY loss DESC, b.batch_id;
"""

COLUMNS = [
    {"key": "batch", "label": "Batch"},
    {"key": "item", "label": "Item"},
    {"key": "shipment", "label": "Shipment"},
    {"key": "supplier", "label": "Supplier"},
    {"key": "truck", "label": "Truck"},
    {"key": "rejected", "label": "Boxes rejected"},
    {"key": "loss", "label": "Loss"},
    {"key": "party", "label": "Charged to", "type": "badge"},
    {"key": "basis", "label": "Basis"},
]


def money(value) -> str:
    return f"{TAKA}{Decimal(value):,.2f}"


def build_loss_report(records: list[dict]) -> dict:
    """Turn the SQL rows into what the page shows: summary cards, table, chart."""
    total = carrier = supplier = Decimal(0)
    boxes = 0
    rows = []
    by_item: dict[str, dict] = {}

    for r in records:
        loss = Decimal(r["loss"])
        party = r["liable_party"]
        total += loss
        boxes += r["boxes_rejected"]
        if party == CARRIER:
            carrier += loss
        else:
            supplier += loss

        rows.append({
            "batch": f"#{r['batch_id']}",
            "item": r["item_name"],
            "shipment": f"#{r['shipment_id']}",
            "supplier": r["supplier"],
            "truck": r["truck"],
            "rejected": r["boxes_rejected"],
            "loss": money(loss),
            "party": party,
            "basis": "Temperature alert in transit" if party == CARRIER else "Quality claim",
        })

        slot = by_item.setdefault(r["item_name"], {"name": r["item_name"], "carrier": 0.0, "supplier": 0.0})
        slot["carrier" if party == CARRIER else "supplier"] += float(loss)

    return {
        "summary": [
            {"icon": "loss", "tone": "red", "label": "Total spoilage loss", "value": money(total),
             "note": f"{boxes} boxes rejected"},
            {"icon": "carrier", "tone": "orange", "label": "Charged to carrier", "value": money(carrier),
             "note": "shipments with a temperature alert"},
            {"icon": "supplier", "tone": "blue", "label": "Charged to supplier", "value": money(supplier),
             "note": "quality claims"},
        ],
        "columns": COLUMNS,
        "rows": rows,
        "chart": {
            "type": "bar",
            "title": "Loss by item",
            "subtitle": f"Who is charged ({TAKA})",
            "unit": f" {TAKA}",
            "series": [
                {"key": "carrier", "label": "Carrier", "color": "#f87171"},
                {"key": "supplier", "label": "Supplier", "color": "#fbbf24"},
            ],
            "data": sorted(by_item.values(), key=lambda d: -(d["carrier"] + d["supplier"])),
        },
    }


@bp.get("/loss")
@require("reports.loss")
def spoilage_loss():
    with get_db().cursor() as cur:
        cur.execute(LOSS_SQL)
        records = cur.fetchall()
    return build_loss_report(records)
