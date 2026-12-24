# FEATURE 8: Supplier and truck scorecard.
from flask import Blueprint

from ..auth import require_permission
from ..db import query

feature8 = Blueprint("feature8", __name__)

SCORECARD_SQL = """
SELECT sp.company_name AS name, 'SUPPLIER' AS kind,
       COUNT(DISTINCT s.shipment_id) AS shipments,
       SUM(cb.boxes_rejected) AS rejected, SUM(cb.quantity) AS boxes
FROM Cargo_Batch cb
JOIN Shipment s  ON s.shipment_id = cb.shipment_id
JOIN Supplier sp ON sp.supplier_id = cb.supplier_id
WHERE s.shipment_status = 'DELIVERED'
GROUP BY sp.supplier_id, sp.company_name

UNION ALL

SELECT tr.license_plate, 'CARRIER',
       COUNT(DISTINCT s.shipment_id),
       SUM(cb.boxes_rejected), SUM(cb.quantity)
FROM Cargo_Batch cb
JOIN Shipment s ON s.shipment_id = cb.shipment_id
JOIN Truck tr   ON tr.truck_id = s.truck_id
WHERE s.shipment_status = 'DELIVERED'
GROUP BY tr.truck_id, tr.license_plate
"""


def build_scorecard(records):
    """Work out each rejection rate. Suppliers come first (left side), then trucks (right side)."""
    scores = [{**r, "rate": round(float(r["rejected"]) * 100 / float(r["boxes"]), 1) if r["boxes"] else 0.0}
              for r in records]
    suppliers = sorted((r for r in scores if r["kind"] == "SUPPLIER"), key=lambda r: (-r["rate"], r["name"]))
    trucks = sorted((r for r in scores if r["kind"] == "CARRIER"), key=lambda r: (-r["rate"], r["name"]))
    ordered = suppliers + trucks   # the table and the chart use this same order

    chart_data = [{"name": r["name"], "supplier": r["rate"], "carrier": None} for r in suppliers]
    divider = None
    if suppliers and trucks:
        # Give both halves the same number of slots, so the line between them is in the exact middle.
        size = max(len(suppliers), len(trucks))
        gaps = 0                                  # empty slots made so far (each needs its own name)

        def empty_slot():
            nonlocal gaps
            gaps += 1
            return {"name": " " * gaps, "supplier": None, "carrier": None}

        for _ in range(size - len(suppliers)):    # empty slots on the left, if there are fewer suppliers
            chart_data.append(empty_slot())
        middle = empty_slot()                     # the slot in the middle: the dashed line is drawn here
        divider = middle["name"]
        chart_data.append(middle)
        chart_data += [{"name": r["name"], "supplier": None, "carrier": r["rate"]} for r in trucks]
        for _ in range(size - len(trucks)):       # empty slots on the right, if there are fewer trucks
            chart_data.append(empty_slot())
    else:
        chart_data += [{"name": r["name"], "supplier": None, "carrier": r["rate"]} for r in trucks]

    return {
        "columns": [{"key": "name", "label": "Name"}, {"key": "kind", "label": "Type", "type": "badge"},
                    {"key": "ship", "label": "Shipments"}, {"key": "rate", "label": "Rejection rate"}],
        "rows": [{"name": r["name"], "kind": r["kind"], "ship": r["shipments"], "rate": f"{r['rate']}%"}
                 for r in ordered],
        "chart": {
            "type": "bar", "title": "Rejection rate", "subtitle": "Suppliers on the left, trucks on the right. Lower is better",
            "unit": " %",
            "series": [{"key": "supplier", "label": "Supplier", "color": "#fbbf24"},
                       {"key": "carrier", "label": "Carrier (truck)", "color": "#f87171"}],
            "data": chart_data,
            "divider": divider,   # the dashed line is drawn at this name
        },
    }


@feature8.route("/reports/scorecard")
def scorecard():
    require_permission("reports.scorecard")
    return build_scorecard(query(SCORECARD_SQL))