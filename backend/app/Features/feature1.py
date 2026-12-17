# FEATURE 1: Batch intake and cold-storage assignment.
from datetime import date
from decimal import Decimal, InvalidOperation

from flask import Blueprint, abort, request

from ..auth import require_permission
from ..db import get_connection, query

feature1 = Blueprint("feature1", __name__)

# A batch is still in storage until its shipment leaves, or if that shipment was cancelled.
IN_STORAGE = ("LEFT JOIN Shipment s ON s.shipment_id = b.shipment_id "
              "WHERE (b.shipment_id IS NULL OR s.shipment_status IN ('PLANNED', 'CANCELLED'))")
USED_SQL = ("SELECT b.storage_id, SUM(b.quantity) AS used FROM Cargo_Batch b "
            f"{IN_STORAGE} GROUP BY b.storage_id")


def add_free_space(zones, used_rows):
    used = {row["storage_id"]: int(row["used"]) for row in used_rows}
    for zone in zones:
        zone["free"] = zone["max_capacity"] - used.get(zone["storage_id"], 0)
    return zones


def save_batch(form, user_id):
    # Step 1: read the form (everything arrives as text)
    try:
        item_name = form["item_name"].strip()
        quantity = int(form["quantity"])
        unit_cost = Decimal(form["unit_cost"])
        min_temp = Decimal(form["min_temp"])
        max_temp = Decimal(form["max_temp"])
        expiry_date = date.fromisoformat(form["expiry_date"])
        supplier_id = int(form["supplier_id"])
        storage_id = int(form["storage_id"]) if form.get("storage_id") else None  # None = automatic
    except (KeyError, TypeError, ValueError, InvalidOperation):
        raise ValueError("Fill in every field with a valid number or date.")

    # Step 2: checks that need no database
    if not all(n.is_finite() for n in (unit_cost, min_temp, max_temp)):
        raise ValueError("Enter valid numbers.")
    if not 0 < len(item_name) <= 150 or not 0 < quantity <= 100_000 or not 0 <= unit_cost < 100_000_000:
        raise ValueError("Enter an item name, a positive box count and a cost of 0 or more.")
    if not -10_000 < min_temp < max_temp < 10_000:
        raise ValueError("Min temperature must be less than max temperature.")
    if expiry_date < date.today():
        raise ValueError("This batch has already expired.")

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            # FOR UPDATE locks the zones until we finish. It must be the first query.
            cur.execute("SELECT * FROM Cold_Storage ORDER BY storage_id FOR UPDATE")
            zones = cur.fetchall()
            cur.execute(USED_SQL)
            add_free_space(zones, cur.fetchall())
            cur.execute("SELECT 1 FROM Supplier WHERE supplier_id = %s", (supplier_id,))
            if not cur.fetchone():
                raise ValueError("Choose a valid supplier.")

            # Step 3: pick the zone, or check the one the user picked
            if storage_id is None:
                fits = [z for z in zones
                        if min_temp <= z["set_temp"] <= max_temp and quantity <= z["free"]]
                if not fits:
                    raise ValueError("No zone has both a suitable temperature and enough free space.")
                middle = (min_temp + max_temp) / 2
                zone = min(fits, key=lambda z: (abs(z["set_temp"] - middle), -z["free"]))
            else:
                zone = next((z for z in zones if z["storage_id"] == storage_id), None)
                if zone is None:
                    raise ValueError("Choose a valid storage zone.")
                if not min_temp <= zone["set_temp"] <= max_temp:
                    raise ValueError(f"{zone['zone_name']} is at {zone['set_temp']} C, "
                                     "which is outside this batch's range.")
                # Step 4: the zone must have enough free space
                if quantity > zone["free"]:
                    raise ValueError(f"{zone['zone_name']} has only {max(zone['free'], 0)} free boxes.")

            # Step 5: save the batch
            cur.execute(
                "INSERT INTO Cargo_Batch (item_name, quantity, unit_cost, min_temp, max_temp, "
                "expiry_date, supplier_id, storage_id, WM_user_id) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)",
                (item_name, quantity, unit_cost, min_temp, max_temp, expiry_date,
                 supplier_id, zone["storage_id"], user_id))
        conn.commit()
    finally:
        conn.close()                                # closing without commit undoes everything
    return f"Batch saved to {zone['zone_name']}."


@feature1.route("/intake", methods=["GET", "POST"])
def intake():
    user = require_permission("batches.manage")
    if request.method == "POST":
        try:
            message = save_batch(request.get_json(silent=True) or {}, user["user_id"])
        except ValueError as error:
            abort(400, str(error))
        return {"message": message}, 201

    suppliers = query("SELECT * FROM Supplier ORDER BY company_name")
    zones = add_free_space(query("SELECT * FROM Cold_Storage ORDER BY storage_id"), query(USED_SQL))
    stock = query("SELECT b.*, c.zone_name FROM Cargo_Batch b "
                  "JOIN Cold_Storage c ON c.storage_id = b.storage_id "
                  f"{IN_STORAGE} ORDER BY b.batch_id DESC")

    totals = {}
    for b in stock:
        totals[b["item_name"]] = totals.get(b["item_name"], 0) + b["quantity"]

    columns = [("id", "Batch"), ("item", "Item"), ("qty", "Boxes"), ("temp", "Safe range"),
               ("expiry", "Expires"), ("zone", "Zone")]
    return {
        "columns": [{"key": key, "label": label} for key, label in columns],
        "rows": [{"id": f"#{b['batch_id']}", "item": b["item_name"], "qty": b["quantity"],
                  "temp": f"{float(b['min_temp']):g} to {float(b['max_temp']):g} °C",
                  "expiry": b["expiry_date"], "zone": b["zone_name"]} for b in stock],
        "chart": {"type": "bar", "title": "Boxes by item", "subtitle": "Currently in cold storage",
                  "unit": " boxes", "series": [{"key": "v", "label": "Boxes", "color": "#60a5fa"}],
                  "data": [{"name": name, "v": v} for name, v in totals.items()]},
        "zones": zones,
        "suppliers": suppliers,
    }
