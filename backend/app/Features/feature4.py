# FEATURE 4: Transit temperature tracking and delay check (Member 2).
#
<<<<<<< HEAD
#   GET  /api/temperature   shipments now IN_TRANSIT (with the DELAYED check) and every reading
#   POST /api/temperature   record one checkpoint reading for an IN_TRANSIT shipment
#
# Rules
#   - only a role holding temperature.record (Warehouse Manager) may record readings
#   - readings can only be added to a shipment that is IN_TRANSIT
#   - a reading cannot be dated in the future
#   - a shipment is DELAYED when its latest reading is later than its expected_arrival_time
#     (the CASE WHEN lives in SHIPMENT_SQL in feature5.py so every screen uses the same rule)
=======

>>>>>>> 4909dfb506ef5a589ec7765f316f4cd99b8933c1
from datetime import datetime, timedelta
from decimal import Decimal, InvalidOperation

from flask import Blueprint, abort, request

from ..auth import require_permission
from ..db import get_connection, query
from .feature5 import SHIPMENT_SQL

feature4 = Blueprint("feature4", __name__)

ALL_READINGS_SQL = """
    SELECT a.temperature_id, a.shipment_id, a.`date`, a.recorded_temp, a.checkpoint_location, a.alert_level,
           rs.store_name, s.shipment_status
    FROM Temperature_With_Alert a
    JOIN Shipment s      ON s.shipment_id = a.shipment_id
    JOIN Retail_Store rs ON rs.store_id = s.store_id
    ORDER BY a.`date` DESC, a.temperature_id DESC
"""


def read_reading(form):
    """Check the form. Returns (shipment_id, checkpoint, temp, when) or raises ValueError."""
    try:
        shipment_id = int(form["shipment_id"])
        checkpoint = str(form["checkpoint_location"]).strip()
        temp = Decimal(str(form["recorded_temp"]))
        raw_date = form.get("date")
        when = datetime.fromisoformat(raw_date) if raw_date else datetime.now()
    except (KeyError, TypeError, ValueError, InvalidOperation):
        raise ValueError("Fill in the shipment, checkpoint, temperature and time.")
    if when.tzinfo is not None:  # a browser may send "...Z"; store local time like the rest of the database
        when = when.astimezone().replace(tzinfo=None)
    if not temp.is_finite() or not -100 <= temp <= 100:
        raise ValueError("Enter a temperature between -100 and 100 °C.")
    if not 0 < len(checkpoint) <= 150:
        raise ValueError("Enter a checkpoint location (up to 150 characters).")
    if when > datetime.now() + timedelta(minutes=5):
        raise ValueError("A reading cannot be dated in the future.")
    return shipment_id, checkpoint, temp.quantize(Decimal("0.01")), when.replace(microsecond=0)


def save_reading(form, user_id):
    shipment_id, checkpoint, temp, when = read_reading(form)
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            # lock the shipment so it cannot be closed while we add the reading
            cur.execute("SELECT shipment_status FROM Shipment WHERE shipment_id = %s FOR UPDATE", (shipment_id,))
            row = cur.fetchone()
            if not row:
                raise ValueError("Shipment not found.")
            if row["shipment_status"] != "IN_TRANSIT":
                raise ValueError(f"Shipment #{shipment_id} is {row['shipment_status']}. "
                                 "Readings can only be added while it is in transit.")
            cur.execute(
                "INSERT INTO Temperature (`date`, recorded_temp, checkpoint_location, WM_user_id, shipment_id) "
                "VALUES (%s, %s, %s, %s, %s)",
                (when, temp, checkpoint, user_id, shipment_id))
            new_id = cur.lastrowid
            # the alert level is not stored: read it back from the view
            cur.execute("SELECT alert_level FROM Temperature_With_Alert WHERE temperature_id = %s", (new_id,))
            level = cur.fetchone()["alert_level"]
        conn.commit()
    finally:
        conn.close()
    message = f"Reading saved for shipment #{shipment_id}."
    if level != "NONE":
        message += f" Alert: {level}."
    return {"message": message, "alert_level": level}


@feature4.route("/temperature", methods=["GET", "POST"])
def temperature():
    user = require_permission("temperature.record")
    if request.method == "POST":
        try:
            result = save_reading(request.get_json(silent=True) or {}, user["user_id"])
        except ValueError as error:
            abort(400, str(error))
        return result, 201

    shipments = query(SHIPMENT_SQL + " WHERE s.shipment_status = 'IN_TRANSIT' ORDER BY s.expected_arrival_time")
    readings = query(ALL_READINGS_SQL)
    return {
        "shipments": shipments,
        "readings": readings,
        "stats": {
            "in_transit": len(shipments),
            "delayed": sum(1 for s in shipments if s["delay_status"] == "DELAYED"),
            "alerts": sum(1 for s in shipments if s["worst_alert"] != "NONE"),
            "readings": len(readings),
        },
    }
