# FEATURE 6: Store delivery inspection and partial rejection (Member 2).
#
#   GET  /api/deliveries                    shipments going to (or delivered at) the stores I manage
#   POST /api/deliveries/<id>/inspect       record boxes_rejected per batch and close the delivery
#
# Rules
#   - only a role holding deliveries.inspect (Store Manager), and only for a store they manage
#   - the shipment must be IN_TRANSIT
#   - for every batch on it: 0 <= boxes_rejected <= quantity, and a spoilage_reason is required
#     when boxes_rejected is more than zero (accepted boxes = quantity - boxes_rejected, not stored)
#   - closing sets shipment_status = DELIVERED and actual_arrival_time = now; the truck is then free,
#     because a truck counts as busy only while it has an IN_TRANSIT shipment
from flask import Blueprint, abort, request

from ..auth import require_permission
from ..db import get_connection, query
from .feature5 import SHIPMENT_SQL

feature6 = Blueprint("feature6", __name__)


def read_inspection(form):
    """Turn the posted list into {batch_id: (boxes_rejected, reason)} or raise ValueError."""
    items = form.get("batches")
    if not isinstance(items, list):
        raise ValueError("Send the inspection result for each batch.")
    result = {}
    for item in items:
        try:
            batch_id = int(item["batch_id"])
            rejected = int(item.get("boxes_rejected") or 0)
        except (KeyError, TypeError, ValueError):
            raise ValueError("Boxes rejected must be a whole number.")
        reason = str(item.get("spoilage_reason") or "").strip()
        if rejected < 0:
            raise ValueError(f"Batch #{batch_id}: boxes rejected cannot be negative.")
        if rejected > 0 and not reason:
            raise ValueError(f"Batch #{batch_id}: give a spoilage reason for the rejected boxes.")
        if len(reason) > 255:
            raise ValueError(f"Batch #{batch_id}: the reason is too long (255 characters at most).")
        result[batch_id] = (rejected, reason if rejected > 0 else None)
    return result


def close_delivery(shipment_id, form, user_id):
    decisions = read_inspection(form)
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT s.shipment_status, rs.SM_user_id, rs.store_name FROM Shipment s "
                "JOIN Retail_Store rs ON rs.store_id = s.store_id "
                "WHERE s.shipment_id = %s FOR UPDATE", (shipment_id,))
            ship = cur.fetchone()
            if not ship:
                raise LookupError("Shipment not found.")
            if ship["SM_user_id"] != user_id:
                raise PermissionError("This shipment is not going to a store you manage.")
            if ship["shipment_status"] != "IN_TRANSIT":
                raise ValueError(f"Shipment #{shipment_id} is {ship['shipment_status']}, so it cannot be inspected.")

            cur.execute("SELECT batch_id, item_name, quantity FROM Cargo_Batch WHERE shipment_id = %s FOR UPDATE",
                        (shipment_id,))
            batches = cur.fetchall()
            on_board = {b["batch_id"]: b for b in batches}
            stray = set(decisions) - set(on_board)
            if stray:
                raise ValueError(f"Batch #{min(stray)} is not on this shipment.")

            rejected_total = 0
            for b in batches:
                rejected, reason = decisions.get(b["batch_id"], (0, None))
                if rejected > b["quantity"]:
                    raise ValueError(f"Batch #{b['batch_id']} ({b['item_name']}) has only {b['quantity']} boxes, "
                                     f"so {rejected} cannot be rejected.")
                cur.execute("UPDATE Cargo_Batch SET boxes_rejected = %s, spoilage_reason = %s WHERE batch_id = %s",
                            (rejected, reason, b["batch_id"]))
                rejected_total += rejected

            cur.execute("UPDATE Shipment SET shipment_status = 'DELIVERED', actual_arrival_time = NOW() "
                        "WHERE shipment_id = %s", (shipment_id,))
        conn.commit()
    finally:
        conn.close()
    boxes = sum(b["quantity"] for b in batches)
    return (f"Shipment #{shipment_id} delivered to {ship['store_name']}: "
            f"{boxes - rejected_total} boxes accepted, {rejected_total} rejected.")


@feature6.get("/deliveries")
def deliveries():
    user = require_permission("deliveries.inspect")
    rows = query(
        SHIPMENT_SQL
        + " WHERE rs.SM_user_id = %s AND s.shipment_status IN ('IN_TRANSIT', 'DELIVERED')"
          " ORDER BY FIELD(s.shipment_status, 'IN_TRANSIT', 'DELIVERED'),"
          " COALESCE(s.actual_arrival_time, s.expected_arrival_time) DESC",
        (user["user_id"],))
    rejected = query(
        "SELECT COALESCE(SUM(b.boxes_rejected), 0) AS rejected, COALESCE(SUM(b.quantity), 0) AS boxes "
        "FROM Cargo_Batch b JOIN Shipment s ON s.shipment_id = b.shipment_id "
        "JOIN Retail_Store rs ON rs.store_id = s.store_id "
        "WHERE rs.SM_user_id = %s AND s.shipment_status = 'DELIVERED'", (user["user_id"],))[0]
    return {
        "shipments": rows,
        "stats": {
            "awaiting": sum(1 for r in rows if r["shipment_status"] == "IN_TRANSIT"),
            "delivered": sum(1 for r in rows if r["shipment_status"] == "DELIVERED"),
            "boxes_received": int(rejected["boxes"]),
            "boxes_rejected": int(rejected["rejected"]),
        },
    }


@feature6.post("/deliveries/<int:shipment_id>/inspect")
def inspect(shipment_id: int):
    user = require_permission("deliveries.inspect")
    try:
        message = close_delivery(shipment_id, request.get_json(silent=True) or {}, user["user_id"])
    except LookupError as error:
        abort(404, str(error))
    except PermissionError as error:
        abort(403, str(error))
    except ValueError as error:
        abort(400, str(error))
    return {"message": message}
