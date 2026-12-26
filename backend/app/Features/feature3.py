# FEATURE 3: Safe dispatch check.
from flask import Blueprint, abort, request

from ..auth import require_permission
from ..db import get_connection, query

feature3 = Blueprint("feature3", __name__)


def dispatch(shipment_id):
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM Shipment WHERE shipment_id = %s FOR UPDATE", (shipment_id,))
            shipment = cur.fetchone()
            if not shipment or shipment["shipment_status"] != "PLANNED":
                raise ValueError("Only a PLANNED shipment can be dispatched.")

            # lock the truck, so two shipments cannot take it at the same moment
            cur.execute("SELECT * FROM Truck WHERE truck_id = %s FOR UPDATE",
                        (shipment["truck_id"],))
            truck = cur.fetchone()

            # CHECK 1: the truck is not already on another trip
            cur.execute("SELECT shipment_id FROM Shipment "
                        "WHERE truck_id = %s AND shipment_status = 'IN_TRANSIT'",
                        (truck["truck_id"],))
            trip = cur.fetchone()
            if trip:
                raise ValueError(f"Truck is already on shipment #{trip['shipment_id']}.")

            # one query gives the numbers for checks 2 and 3
            cur.execute("SELECT SUM(quantity) AS boxes, MAX(min_temp) AS highest_min, "
                        "MIN(max_temp) AS lowest_max FROM Cargo_Batch WHERE shipment_id = %s",
                        (shipment_id,))
            load = cur.fetchone()
            if load["boxes"] is None:
                raise ValueError("This shipment has no batches.")

            # CHECK 2: the boxes fit in the truck
            if load["boxes"] > truck["capacity_boxes"]:
                raise ValueError(f"{load['boxes']} boxes do not fit: the truck holds "
                                 f"{truck['capacity_boxes']}.")

            # CHECK 3: all batches can share one temperature
            if load["highest_min"] > load["lowest_max"]:
                raise ValueError("These batches cannot share a temperature.")

            cur.execute("UPDATE Shipment SET shipment_status = 'IN_TRANSIT' "
                        "WHERE shipment_id = %s", (shipment_id,))
        conn.commit()
    finally:
        conn.close()


@feature3.route("/dispatch", methods=["GET", "POST"])
def dispatch_page():
    require_permission("shipments.manage")
    if request.method == "POST":
        try:
            shipment_id = int((request.get_json(silent=True) or {})["shipment_id"])
        except (KeyError, TypeError, ValueError):
            abort(400, "Choose a shipment to dispatch.")
        try:
            dispatch(shipment_id)
        except ValueError as error:
            abort(400, str(error))
        return {"message": "Shipment dispatched. It is now IN_TRANSIT."}

    shipments = query(
        "SELECT s.shipment_id, r.store_name, t.license_plate, t.capacity_boxes, "
        "       s.expected_arrival_time, "
        "       COALESCE(SUM(b.quantity), 0) AS boxes, "
        "       GROUP_CONCAT(b.item_name SEPARATOR ', ') AS items "
        "FROM Shipment s "
        "JOIN Retail_Store r ON r.store_id = s.store_id "
        "JOIN Truck t ON t.truck_id = s.truck_id "
        "LEFT JOIN Cargo_Batch b ON b.shipment_id = s.shipment_id "
        "WHERE s.shipment_status = 'PLANNED' "
        "GROUP BY s.shipment_id, r.store_name, t.license_plate, t.capacity_boxes, s.expected_arrival_time "
        "ORDER BY s.expected_arrival_time, s.shipment_id")
    return {"shipments": shipments}