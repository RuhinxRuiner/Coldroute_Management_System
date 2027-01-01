# FEATURE 2: FEFO (First-Expired, First-Out) shipment builder.
from datetime import datetime

from flask import Blueprint, abort, request

from ..auth import require_permission
from ..db import get_connection, query

feature2 = Blueprint("feature2", __name__)


def create_shipment(form, user_id):
    # Step 0: read the form (the page sends JSON; batch_ids is a list of the ticked batches)
    try:
        store_id = int(form["store_id"])
        truck_id = int(form["truck_id"])
        arrival = datetime.fromisoformat(form["arrival"])
        batch_ids = list(dict.fromkeys(int(b) for b in form["batch_ids"]))   # ticked batches, no repeats
    except (KeyError, TypeError, ValueError):
        raise ValueError("Choose a store, a truck, an arrival time and at least one batch.")

    if not batch_ids:
        raise ValueError("Tick at least one batch.")
    if arrival <= datetime.now():
        raise ValueError("Expected arrival must be in the future.")

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT 1 FROM Retail_Store WHERE store_id = %s", (store_id,))
            if not cur.fetchone():
                raise ValueError("Choose a valid store.")
            cur.execute("SELECT capacity_boxes FROM Truck WHERE truck_id = %s", (truck_id,))
            truck = cur.fetchone()
            if not truck:
                raise ValueError("Choose a valid truck.")

            # Step 1: create the shipment
            cur.execute(
                "INSERT INTO Shipment (shipment_status, expected_arrival_time, "
                "WM_user_id, truck_id, store_id) VALUES ('PLANNED', %s, %s, %s, %s)",
                (arrival, user_id, truck_id, store_id))
            shipment_id = cur.lastrowid             # the new shipment's id

            # Step 2: put each ticked batch on it, and add up the boxes
            boxes = 0
            for batch_id in batch_ids:
                changed = cur.execute(
                    "UPDATE Cargo_Batch SET shipment_id = %s "
                    "WHERE batch_id = %s AND shipment_id IS NULL AND expiry_date >= CURDATE()",
                    (shipment_id, batch_id))        # returns how many rows changed
                if changed != 1:
                    raise ValueError(f"Batch {batch_id} is expired or already loaded.")
                cur.execute("SELECT quantity FROM Cargo_Batch WHERE batch_id = %s", (batch_id,))
                boxes += cur.fetchone()["quantity"]

            # Step 3: the boxes must fit on the truck
            if boxes > truck["capacity_boxes"]:
                raise ValueError(f"{boxes} boxes will not fit: this truck carries "
                                 f"{truck['capacity_boxes']} boxes.")
        conn.commit()                               # shipment and batches are saved together
        return shipment_id
    finally:
        conn.close()                                # closing without commit undoes everything


@feature2.route("/shipments/new", methods=["GET", "POST"])
def new_shipment():
    user = require_permission("shipments.manage")
    if request.method == "POST":
        try:
            shipment_id = create_shipment(request.get_json(silent=True) or {}, user["user_id"])
        except ValueError as error:
            abort(400, str(error))
        return {"message": f"Shipment #{shipment_id} created. You can now dispatch it.",
                "shipment_id": shipment_id}, 201

    stores = query("SELECT store_id, store_name, city FROM Retail_Store ORDER BY store_name")
    trucks = query("SELECT * FROM Truck")
    # THE FEFO QUERY: not loaded, not expired, earliest expiry first
    batches = query("SELECT batch_id, item_name, quantity, expiry_date, "
                    "TO_DAYS(expiry_date) - TO_DAYS(CURRENT_DATE) AS days_left FROM Cargo_Batch "
                    "WHERE shipment_id IS NULL AND expiry_date >= CURDATE() "
                    "ORDER BY expiry_date, batch_id")
    shipments = query("SELECT s.shipment_id, r.store_name, t.license_plate, s.expected_arrival_time, "
                      "s.shipment_status FROM Shipment s "
                      "JOIN Retail_Store r ON r.store_id = s.store_id "
                      "JOIN Truck t ON t.truck_id = s.truck_id ORDER BY s.shipment_id DESC")

    columns = [("id", "Shipment"), ("store", "Store"), ("truck", "Truck"),
               ("eta", "Expected"), ("status", "Status")]
    return {
        "columns": [{"key": key, "label": label, **({"type": "badge"} if key == "status" else {})}
                    for key, label in columns],
        "rows": [{"id": f"#{s['shipment_id']}", "store": s["store_name"], "truck": s["license_plate"],
                  "eta": s["expected_arrival_time"].strftime("%d %b %Y, %H:%M"),
                  "status": s["shipment_status"]} for s in shipments],
        "stores": stores,
        "trucks": trucks,
        "batches": batches,
    }