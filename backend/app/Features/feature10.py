# FEATURE 10: Store ordering and order tracking.
from flask import Blueprint, abort, request

from ..auth import require_permission
from ..db import get_connection, query

feature10 = Blueprint("feature10", __name__)

# One row for every item on every order (an order with 2 items comes back as 2 rows).
ORDERS_SQL = """
SELECT
    so.order_id,
    so.order_date,
    so.order_status,
    rs.store_name,
    u.first_name,
    u.last_name,
    o.item_name,
    o.quantity_boxes

FROM Store_Order so

JOIN Retail_Store rs
    ON so.store_id = rs.store_id

JOIN `User` u
    ON so.SM_user_id = u.user_id

LEFT JOIN `Order` o
    ON so.order_id = o.order_id

{where}

ORDER BY so.order_date DESC
"""

# In stock = not loaded on any shipment and not expired.
STOCK_SQL = """
SELECT
    item_name,
    SUM(quantity) AS boxes

FROM Cargo_Batch

WHERE shipment_id IS NULL
AND expiry_date >= CURDATE()

GROUP BY item_name

ORDER BY item_name
"""


def build_orders(records, own):
    """Turn the SQL rows into what the page shows. A store manager's own PENDING orders get a Cancel button."""
    orders = {}                                     # order_id -> the order with all of its items together
    for r in records:
        order = orders.setdefault(r["order_id"], {**r, "items": []})
        if r["item_name"]:
            order["items"].append(f"{r['item_name']} ×{r['quantity_boxes']}")

    # pending orders first (the sort keeps newest first inside each group)
    ordered = sorted(orders.values(), key=lambda o: o["order_status"] != "PENDING")

    rows = []
    for o in ordered:
        row = {"id": f"#{o['order_id']}", "store": o["store_name"], "items": ", ".join(sorted(o["items"])) or "No items",
               "by": f"{o['first_name']} {o['last_name']}", "date": o["order_date"].strftime("%d %b %Y, %H:%M"),
               "status": o["order_status"], "actions": []}
        if own and o["order_status"] == "PENDING":
            row["actions"] = [{"label": "Cancel", "tone": "danger", "path": f"/my-orders/{o['order_id']}/cancel",
                               "confirm": f"Cancel order #{o['order_id']}?"}]
        rows.append(row)

    columns = [{"key": "id", "label": "Order"}, {"key": "store", "label": "Store"},
               {"key": "items", "label": "Items"}]
    columns += [{"key": "date", "label": "Placed"}, {"key": "status", "label": "Status", "type": "badge"}]
    columns += [{"key": "actions", "label": "", "type": "actions"}] if own else []
    if not own:
        columns.insert(3, {"key": "by", "label": "Placed by"})
    return {"columns": columns, "rows": rows}


@feature10.route("/orders")
def all_orders():
    require_permission("orders.view_all")
    return build_orders(query(ORDERS_SQL.format(where="")), own=False)


@feature10.route("/my-orders", methods=["GET", "POST"])
def my_orders():
    user = require_permission("orders.place")
    user_id = int(user["user_id"])

    if request.method == "POST":
        form = request.get_json(silent=True) or {}
        try:
            store_id, boxes = int(form["store_id"]), int(form["boxes"])
            item_name = form["item_name"].strip()
        except (KeyError, TypeError, ValueError, AttributeError):
            abort(400, "Choose a store, an item and a number of boxes.")
        if boxes <= 0 or not item_name:
            abort(400, "Order at least 1 box of an item.")

        # rule: only a store this manager manages
        if not query("SELECT 1 FROM Retail_Store WHERE store_id = %s AND SM_user_id = %s", (store_id, user_id)):
            abort(400, "You can only order for a store you manage.")
        # rule: only items in stock, and no more boxes than are in stock
        stock = next((i for i in query(STOCK_SQL) if i["item_name"].lower() == item_name.lower()), None)
        if not stock:
            abort(400, f"{item_name} is not in stock.")
        if boxes > stock["boxes"]:
            abort(400, f"Only {int(stock['boxes'])} boxes of {stock['item_name']} are in stock.")

        # save the order and its item together (stock is not reserved or taken off)
        conn = get_connection()
        try:
            with conn.cursor() as cur:
                cur.execute("INSERT INTO Store_Order (order_date, order_status, store_id, SM_user_id) "
                            "VALUES (NOW(), 'PENDING', %s, %s)", (store_id, user_id))
                order_id = cur.lastrowid
                cur.execute("INSERT INTO `Order` (order_id, item_name, quantity_boxes) VALUES (%s, %s, %s)",
                            (order_id, stock["item_name"], boxes))
            conn.commit()
        finally:
            conn.close()
        return {"message": f"Order #{order_id} placed. The warehouse will see it as PENDING."}, 201

    page = build_orders(query(ORDERS_SQL.format(where=f"WHERE so.SM_user_id = {user_id}")), own=True)
    page["stores"] = query(f"SELECT store_id, store_name, city FROM Retail_Store WHERE SM_user_id = {user_id} "
                           "ORDER BY store_name")
    page["stock"] = query(STOCK_SQL)
    return page


@feature10.route("/my-orders/<int:order_id>/cancel", methods=["POST"])
def cancel_order(order_id):
    user = require_permission("orders.place")
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            # one statement checks both rules: it is this manager's order, and it is still PENDING
            changed = cur.execute("UPDATE Store_Order SET order_status = 'CANCELLED' "
                                  "WHERE order_id = %s AND SM_user_id = %s AND order_status = 'PENDING'",
                                  (order_id, user["user_id"]))
        conn.commit()
    finally:
        conn.close()
    if changed != 1:
        abort(400, "You can cancel only your own PENDING orders.")
    return {"message": f"Order #{order_id} cancelled."}