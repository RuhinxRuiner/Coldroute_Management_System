# FEATURE 8: Supplier and truck scorecard.
from flask import Blueprint

from ..auth import require_permission
from ..db import query

feature8 = Blueprint("feature8", __name__)

# Only DELIVERED shipments count, because boxes are inspected (and rejected) on delivery.
SCORECARD_SQL = """
WITH delivered_batches AS (
    SELECT
        cb.supplier_id,
        s.truck_id,
        s.shipment_id,
        cb.boxes_rejected,
        cb.quantity
    FROM Cargo_Batch cb
    JOIN Shipment s ON s.shipment_id = cb.shipment_id
    WHERE s.shipment_status = 'DELIVERED'
)
SELECT
    sp.company_name AS name,
    'Supplier' AS kind,
    COUNT(DISTINCT d.shipment_id) AS shipments,
    COALESCE(SUM(d.boxes_rejected), 0) AS rejected,
    COALESCE(SUM(d.quantity), 0) AS boxes
FROM delivered_batches d
JOIN Supplier sp ON sp.supplier_id = d.supplier_id
GROUP BY sp.supplier_id, sp.company_name

UNION ALL

SELECT
    CONCAT('Truck ', tr.license_plate) AS name,
    'Truck' AS kind,
    COUNT(DISTINCT d.shipment_id) AS shipments,
    COALESCE(SUM(d.boxes_rejected), 0) AS rejected,
    COALESCE(SUM(d.quantity), 0) AS boxes
FROM delivered_batches d
JOIN Truck tr ON tr.truck_id = d.truck_id
GROUP BY tr.truck_id, tr.license_plate
"""


def build_scorecard(records):
    """Work out each rejection rate, worst first, in the shape the page shows."""
    scores = [{**r, "rate": round(float(r["rejected"]) * 100 / float(r["boxes"]), 1) if r["boxes"] else 0.0}
              for r in records]
    scores.sort(key=lambda r: (-r["rate"], r["name"]))

    return {
        "columns": [{"key": "name", "label": "Name"}, {"key": "kind", "label": "Type"},
                    {"key": "ship", "label": "Shipments"}, {"key": "rate", "label": "Rejection rate"}],
        "rows": [{"name": r["name"], "kind": r["kind"], "ship": r["shipments"], "rate": f"{r['rate']}%"}
                 for r in scores],
        "chart": {"type": "bar", "title": "Rejection rate", "subtitle": "Lower is better", "unit": " %",
                  "series": [{"key": "v", "label": "Rate", "color": "#fb923c"}],
                  "data": [{"name": r["name"], "v": r["rate"]} for r in scores]},
    }


@feature8.route("/reports/scorecard")
def scorecard():
    require_permission("reports.scorecard")
    return build_scorecard(query(SCORECARD_SQL))