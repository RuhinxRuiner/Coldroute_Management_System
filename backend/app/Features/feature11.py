# FEATURE 11: Supplier restocking for finished or low warehouse stock.
from datetime import date

from flask import Blueprint, abort, request

from ..auth import require_permission
from ..db import get_connection, query
from .feature1 import IN_STORAGE, USED_SQL, add_free_space

feature11 = Blueprint("feature11", __name__)

# ---- Setting: an item with fewer usable boxes than this counts as "low" (0 boxes = "out of stock") ----
LOW_STOCK_BOXES = 50

# Every item ever used in inventory/restocking is available for repeat orders.
# Available boxes are calculated separately, so zero-stock items remain selectable.
ITEMS_SQL = """
SELECT names.item_name, COALESCE(stock.boxes, 0) AS boxes
FROM (
    SELECT item_name FROM Cargo_Batch
    UNION
    SELECT item_name FROM Supplier_Restock
    UNION
    SELECT item_name FROM Restock_Item_Catalogue
) AS names
LEFT JOIN (
    SELECT item_name, SUM(quantity) AS boxes
    FROM Cargo_Batch
    WHERE shipment_id IS NULL AND expiry_date >= CURDATE()
    GROUP BY item_name
) AS stock ON stock.item_name = names.item_name
ORDER BY boxes ASC, names.item_name ASC
"""


RESTOCKS_SQL = """
SELECT r.restock_id, r.item_name, r.boxes_ordered,
       r.unit_cost, r.`date`, r.restock_status,
       s.company_name, z.zone_name
FROM Supplier_Restock r
JOIN Supplier s ON r.supplier_id = s.supplier_id
JOIN Cold_Storage z ON r.storage_id = z.storage_id
ORDER BY (r.restock_status = 'PENDING') DESC, r.restock_id DESC
"""


# New products keep their temperature range in this small catalogue.
# Existing products continue to use the range recorded on their Cargo_Batch rows.
RANGE_SQL = """
SELECT names.item_name,
       COALESCE(batch_range.lowest, catalogue.min_temp) AS lowest,
       COALESCE(batch_range.highest, catalogue.max_temp) AS highest
FROM (SELECT %s AS item_name) AS names
LEFT JOIN (
    SELECT item_name, MAX(min_temp) AS lowest, MIN(max_temp) AS highest
    FROM Cargo_Batch
    WHERE item_name = %s
    GROUP BY item_name
) AS batch_range ON batch_range.item_name = names.item_name
LEFT JOIN Restock_Item_Catalogue catalogue ON catalogue.item_name = names.item_name
"""


def ensure_restock_catalogue():
    """Create storage for temperature ranges of products that have never had a batch."""
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("""
                CREATE TABLE IF NOT EXISTS Restock_Item_Catalogue (
                    item_name VARCHAR(150) NOT NULL PRIMARY KEY,
                    min_temp DECIMAL(6,2) NOT NULL,
                    max_temp DECIMAL(6,2) NOT NULL,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
            """)
        conn.commit()
    finally:
        conn.close()


def temperature_problem(zone, item):
    """Why this zone does not suit the item, or None if it does."""
    if item["lowest"] is None or item["highest"] is None:
        return "This item has no saved temperature range. Add it as a new item with its safe temperature range."
    if item["lowest"] > item["highest"]:
        return f"{item['item_name']} has batches with no safe temperature in common."
    if not item["lowest"] <= zone["set_temp"] <= item["highest"]:
        return (f"{zone['zone_name']} is at {zone['set_temp']} C, but {item['item_name']} "
                f"needs {item['lowest']} to {item['highest']} C.")
    return None


def low_items():
    """All historical products, including products with zero usable boxes."""
    return list(query(ITEMS_SQL))



def build_restock(items, restocks):
    """Turn the SQL rows into what the page shows: three summary cards and the table of restock orders."""
    out = [i["item_name"] for i in items if i["boxes"] == 0]
    low = [f"{i['item_name']} ({int(i['boxes'])})" for i in items if i["boxes"] > 0]
    pending = [r for r in restocks if r["restock_status"] == "PENDING"]

    rows = []
    for r in restocks:
        row = {"item": r["item_name"], "boxes": r["boxes_ordered"], "cost": f"৳{float(r['unit_cost']):g}",
               "supplier": r["company_name"], "zone": r["zone_name"], "date": r["date"].strftime("%d %b %Y") if r["date"] else "",
               "status": r["restock_status"], "actions": []}
        if r["restock_status"] == "PENDING":
            row["actions"] = [
                {"label": "Receive", "tone": "ok", "open": "receive", "id": r["restock_id"],
                 "item": r["item_name"], "boxes": r["boxes_ordered"], "zone": r["zone_name"]},
                {"label": "Cancel", "tone": "danger", "path": f"/restock/{r['restock_id']}/cancel",
                 "confirm": f"Cancel restock of {r['boxes_ordered']} boxes of {r['item_name']}?"}]
        rows.append(row)

    columns = [("item", "Item"), ("boxes", "Boxes"), ("cost", "Unit cost"), ("supplier", "Supplier"),
               ("zone", "Zone"), ("date", "Ordered"), ("status", "Status"), ("actions", "")]
    return {
        "summary": [
            {"icon": "boxes", "tone": "red", "label": "Out of stock", "value": str(len(out)),
             "note": ", ".join(out) or "Nothing is finished"},
            {"icon": "boxes", "tone": "orange", "label": f"Low stock (under {LOW_STOCK_BOXES} boxes)",
             "value": str(len(low)), "note": ", ".join(low) or "Nothing is low"},
            {"icon": "supplier", "tone": "blue", "label": "Boxes on order",
             "value": str(sum(r["boxes_ordered"] for r in pending)), "note": f"{len(pending)} PENDING orders"},
        ],
        "columns": [{"key": key, "label": label,
                     **({"type": "badge"} if key == "status" else {"type": "actions"} if key == "actions" else {})}
                    for key, label in columns],
        "rows": rows,
    }


@feature11.route("/restock", methods=["GET", "POST"])
def restock_page():
    user = require_permission("restock.manage")
    ensure_restock_catalogue()

    if request.method == "POST":
        form = request.get_json(silent=True) or {}
        try:
            supplier_id, storage_id = int(form["supplier_id"]), int(form["storage_id"])
            boxes, unit_cost = int(form["boxes_ordered"]), float(form["unit_cost"])
            item_name = form["item_name"].strip()
            is_new_item = form.get("is_new_item") is True
            min_temp = float(form["min_temp"]) if is_new_item else None
            max_temp = float(form["max_temp"]) if is_new_item else None
        except (KeyError, TypeError, ValueError, AttributeError):
            abort(400, "Choose or enter an item, a supplier and a zone, and enter the boxes and cost per box.")
        if not 0 < boxes <= 100_000 or not 0 <= unit_cost < 100_000_000:
            abort(400, "Enter a positive number of boxes and a cost of 0 or more.")

        zone = query("SELECT zone_name, set_temp FROM Cold_Storage WHERE storage_id = %s", (storage_id,))
        if not zone:
            abort(400, "Choose a valid storage zone.")
        zone = zone[0]
        if not query("SELECT 1 FROM Supplier WHERE supplier_id = %s", (supplier_id,)):
            abort(400, "Choose a valid supplier.")
        if not item_name or len(item_name) > 150:
            abort(400, "Enter an item name (up to 150 characters).")

        if is_new_item:
            if min_temp is None or max_temp is None or min_temp > max_temp:
                abort(400, "Enter a valid minimum and maximum safe temperature.")
            conn = get_connection()
            try:
                with conn.cursor() as cur:
                    cur.execute(
                        "INSERT INTO Restock_Item_Catalogue (item_name, min_temp, max_temp) "
                        "VALUES (%s, %s, %s) ON DUPLICATE KEY UPDATE "
                        "min_temp = VALUES(min_temp), max_temp = VALUES(max_temp)",
                        (item_name, min_temp, max_temp))
                conn.commit()
            finally:
                conn.close()

        item_rows = query(RANGE_SQL, (item_name, item_name))
        item = item_rows[0] if item_rows else None
        if not item or not item["item_name"]:
            abort(400, "Choose an existing item or add it as a new item.")

        problem = temperature_problem(zone, item)
        if problem:
            abort(400, problem)

        conn = get_connection()
        try:
            with conn.cursor() as cur:
                cur.execute("INSERT INTO Supplier_Restock (supplier_id, storage_id, item_name, boxes_ordered, "
                            "unit_cost, `date`, restock_status, WM_user_id) "
                            "VALUES (%s, %s, %s, %s, %s, NOW(), 'PENDING', %s)",
                            (supplier_id, storage_id, item["item_name"], boxes, unit_cost, user["user_id"]))
                restock_id = cur.lastrowid
            conn.commit()
        finally:
            conn.close()
        return {"message": f"Restock #{restock_id} ordered. Mark it received when the boxes arrive."}, 201

    items = low_items()
    page = build_restock(items, query(RESTOCKS_SQL))
    page["items"] = items                            # the finished or low items, for the order form
    page["suppliers"] = query("SELECT supplier_id, company_name FROM Supplier ORDER BY company_name")
    page["zones"] = add_free_space(query("SELECT * FROM Cold_Storage ORDER BY storage_id"), query(USED_SQL))
    return page


@feature11.route("/restock/<int:restock_id>/receive", methods=["POST"])
def receive_restock(restock_id):
    user = require_permission("restock.manage")
    ensure_restock_catalogue()
    try:
        expiry_date = date.fromisoformat((request.get_json(silent=True) or {})["expiry_date"])
    except (KeyError, TypeError, ValueError):
        abort(400, "Enter the expiry date printed on the boxes.")
    if expiry_date < date.today():
        abort(400, "These boxes have already expired.")

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM Supplier_Restock WHERE restock_id = %s FOR UPDATE", (restock_id,))
            restock = cur.fetchone()
            if not restock or restock["restock_status"] != "PENDING":
                abort(400, "Only a PENDING restock can be received.")
            cur.execute("SELECT * FROM Cold_Storage WHERE storage_id = %s FOR UPDATE", (restock["storage_id"],))
            zone = cur.fetchone()

            # Check the zone against the saved item temperature range.
            cur.execute(RANGE_SQL, (restock["item_name"], restock["item_name"]))
            item = cur.fetchone()
            problem = temperature_problem(zone, item)
            if problem:
                abort(400, problem)

            # rule: a new batch is created only if the zone has enough free space
            cur.execute(f"SELECT COALESCE(SUM(b.quantity), 0) AS used FROM Cargo_Batch b {IN_STORAGE} "
                        "AND b.storage_id = %s", (zone["storage_id"],))
            free = zone["max_capacity"] - int(cur.fetchone()["used"])
            if restock["boxes_ordered"] > free:
                abort(400, f"{zone['zone_name']} has only {max(free, 0)} free boxes, "
                           f"so {restock['boxes_ordered']} boxes cannot be received yet.")

            # the boxes become a new batch in the zone, and the order is marked RECEIVED
            cur.execute("INSERT INTO Cargo_Batch (item_name, quantity, unit_cost, min_temp, max_temp, "
                        "expiry_date, supplier_id, storage_id, WM_user_id) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)",
                        (restock["item_name"], restock["boxes_ordered"], restock["unit_cost"], item["lowest"],
                         item["highest"], expiry_date, restock["supplier_id"], zone["storage_id"], user["user_id"]))
            cur.execute("UPDATE Supplier_Restock SET restock_status = 'RECEIVED' WHERE restock_id = %s", (restock_id,))
        conn.commit()
    finally:
        conn.close()                                # closing without commit undoes everything
    return {"message": f"Restock #{restock_id} received: {restock['boxes_ordered']} boxes of "
                       f"{restock['item_name']} are now in {zone['zone_name']}."}


@feature11.route("/restock/<int:restock_id>/cancel", methods=["POST"])
def cancel_restock(restock_id):
    require_permission("restock.manage")
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            changed = cur.execute("UPDATE Supplier_Restock SET restock_status = 'CANCELLED' "
                                  "WHERE restock_id = %s AND restock_status = 'PENDING'", (restock_id,))
        conn.commit()
    finally:
        conn.close()
    if changed != 1:
        abort(400, "Only a PENDING restock can be cancelled.")
    return {"message": f"Restock #{restock_id} cancelled."}