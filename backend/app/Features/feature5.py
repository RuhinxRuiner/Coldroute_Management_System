# FEATURE 5: Temperature alert levels (Member 2).
<<<<<<< HEAD
#
# alert_level is never stored. The Temperature_With_Alert view (database/schema.sql) works it out
# for every reading by comparing recorded_temp with the min/max range of every batch on the shipment
# and keeping the worst result: NONE (inside), MINOR (2 C or less outside), CRITICAL (more than 2 C).
#
# This file adds the per-batch side: a batch is AT_RISK when any reading on its shipment was outside
# that batch's own range. The shipment page (Temperature screen and Inspect Deliveries screen)
# calls GET /api/shipments/<id>/alerts.
=======
>>>>>>> 4909dfb506ef5a589ec7765f316f4cd99b8933c1
from flask import Blueprint, abort

from ..auth import current_user
from ..db import query

feature5 = Blueprint("feature5", __name__)

# Worst alert of a whole shipment, read from the view. FIELD() turns the level into 1, 2 or 3.
WORST_ALERT_SQL = """
    SELECT CASE MAX(FIELD(a.alert_level, 'NONE', 'MINOR', 'CRITICAL'))
               WHEN 3 THEN 'CRITICAL' WHEN 2 THEN 'MINOR' ELSE 'NONE' END
    FROM Temperature_With_Alert a WHERE a.shipment_id = s.shipment_id
"""

READINGS_SQL = """
    SELECT a.temperature_id, a.`date`, a.recorded_temp, a.checkpoint_location, a.alert_level,
           CONCAT(u.First_name, ' ', u.Last_name) AS recorded_by
    FROM Temperature_With_Alert a
    JOIN Temperature t ON t.temperature_id = a.temperature_id
    JOIN `User` u      ON u.user_id = t.WM_user_id
    WHERE a.shipment_id = %s
    ORDER BY a.`date`, a.temperature_id
"""

# For each batch on the shipment: how far the worst reading was outside the batch's own range.
BATCH_RISK_SQL = """
    SELECT b.batch_id, b.item_name, b.quantity, b.unit_cost, b.min_temp, b.max_temp, b.expiry_date,
           b.boxes_rejected, b.spoilage_reason, sup.company_name AS supplier,
           COALESCE(MAX(GREATEST(0, b.min_temp - t.recorded_temp, t.recorded_temp - b.max_temp)), 0) AS worst_gap,
           CASE
               WHEN MAX(GREATEST(0, b.min_temp - t.recorded_temp, t.recorded_temp - b.max_temp)) > 2 THEN 'CRITICAL'
               WHEN MAX(GREATEST(0, b.min_temp - t.recorded_temp, t.recorded_temp - b.max_temp)) > 0 THEN 'MINOR'
               ELSE 'NONE'
           END AS alert_level,
           CASE
               WHEN MAX(GREATEST(0, b.min_temp - t.recorded_temp, t.recorded_temp - b.max_temp)) > 0 THEN 'AT_RISK'
               ELSE 'SAFE'
           END AS risk
    FROM Cargo_Batch b
    JOIN Supplier sup         ON sup.supplier_id = b.supplier_id
    LEFT JOIN Temperature t   ON t.shipment_id = b.shipment_id
    WHERE b.shipment_id = %s
    GROUP BY b.batch_id, b.item_name, b.quantity, b.unit_cost, b.min_temp, b.max_temp, b.expiry_date,
             b.boxes_rejected, b.spoilage_reason, sup.company_name
    ORDER BY b.batch_id
"""

# Feature 4's delay rule, reused by every shipment list:
# DELAYED when the latest reading is later than expected_arrival_time.
SHIPMENT_SQL = f"""
    SELECT s.shipment_id, s.shipment_status, s.expected_arrival_time, s.actual_arrival_time,
           rs.store_id, rs.store_name, rs.city, rs.SM_user_id, tr.license_plate,
           (SELECT MAX(t.`date`) FROM Temperature t WHERE t.shipment_id = s.shipment_id) AS last_reading_at,
           (SELECT t.recorded_temp FROM Temperature t WHERE t.shipment_id = s.shipment_id
             ORDER BY t.`date` DESC, t.temperature_id DESC LIMIT 1) AS last_temp,
           (SELECT t.checkpoint_location FROM Temperature t WHERE t.shipment_id = s.shipment_id
             ORDER BY t.`date` DESC, t.temperature_id DESC LIMIT 1) AS last_checkpoint,
           (SELECT COUNT(*) FROM Cargo_Batch b WHERE b.shipment_id = s.shipment_id) AS batches,
           (SELECT COALESCE(SUM(b.quantity), 0) FROM Cargo_Batch b WHERE b.shipment_id = s.shipment_id) AS boxes,
           ({WORST_ALERT_SQL}) AS worst_alert,
           CASE WHEN (SELECT MAX(t.`date`) FROM Temperature t WHERE t.shipment_id = s.shipment_id)
                     > s.expected_arrival_time
                THEN 'DELAYED' ELSE 'ON_TIME' END AS delay_status
    FROM Shipment s
    JOIN Retail_Store rs ON rs.store_id = s.store_id
    JOIN Truck tr        ON tr.truck_id = s.truck_id
"""


def shipment_alerts(shipment_id: int) -> dict:
    """Everything the shipment page shows: header, readings with alert level, batches with AT RISK."""
    found = query(SHIPMENT_SQL + " WHERE s.shipment_id = %s", (shipment_id,))
    if not found:
        abort(404, "Shipment not found")
    shipment = found[0]
    batches = query(BATCH_RISK_SQL, (shipment_id,))
    return {
        "shipment": shipment,
        "readings": query(READINGS_SQL, (shipment_id,)),
        "batches": batches,
        "at_risk": sum(1 for b in batches if b["risk"] == "AT_RISK"),
    }


@feature5.get("/shipments/<int:shipment_id>/alerts")
def alerts(shipment_id: int):
    """Warehouse staff may open any shipment; a store manager only shipments to a store they manage."""
    user = current_user()
    perms = set(user["permissions"])
    data = shipment_alerts(shipment_id)
    if perms & {"temperature.record", "shipments.manage"}:
        return data
    if "deliveries.inspect" in perms and data["shipment"]["SM_user_id"] == user["user_id"]:
        return data
    abort(403, "Your role is not allowed to do this")
