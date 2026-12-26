"""ColdRoute API.

Endpoints
  POST  /api/auth/login        email + password -> token + user (with permissions)
  POST  /api/auth/register     creates a PENDING account
  GET   /api/auth/me           who am I + what may I see
  GET   /api/roles             roles offered on the register form
  GET   /api/dashboard         read-only numbers for the dashboard screen
  GET   /api/users             (users.manage) list users + available roles
  PATCH /api/users/{id}/role   (users.manage) assign a role
  POST  /api/users/{id}/approve | /reject   (users.manage)
The business features (batches, shipments, ...) are NOT built yet.
"""
import logging
import os
from datetime import date
from decimal import Decimal

from dotenv import load_dotenv

load_dotenv()

import pymysql  # noqa: E402
from flask import Flask, abort, g, jsonify, request  # noqa: E402
from flask.json.provider import DefaultJSONProvider  # noqa: E402
from flask_cors import CORS  # noqa: E402
from pydantic import BaseModel, EmailStr, Field, ValidationError  # noqa: E402
from werkzeug.exceptions import HTTPException  # noqa: E402

from .Features.feature1 import feature1  # noqa: E402
from .Features.feature2 import feature2  # noqa: E402
from .Features.feature3 import feature3 
from .Features.feature4 import feature4  # noqa: E402
from .Features.feature5 import feature5  # noqa: E402
from .Features.feature6 import feature6  # noqa: E402
from .Features.feature7 import feature7  # noqa: E402
from .Features.feature8 import feature8  # noqa: E402
from .Features.feature9 import feature9
from .Features.feature10 import feature10
from .Features.feature11 import feature11
from .auth import create_token, current_user, hash_password, public_user, require, verify_password  # noqa: E402
from .db import close_db, get_db  # noqa: E402


log = logging.getLogger("coldroute")


class ApiJSON(DefaultJSONProvider):
    """The format the React app expects: ISO dates and DECIMAL columns as numbers.
    (Flask's defaults would send "Wed, 16 Dec 2026 ... GMT" and strings.)"""

    sort_keys = False

    @staticmethod
    def default(o):
        if isinstance(o, date):  # also covers datetime
            return o.isoformat()
        if isinstance(o, Decimal):
            return int(o) if o.as_tuple().exponent >= 0 else float(o)
        return DefaultJSONProvider.default(o)


app = Flask(__name__)
app.json = ApiJSON(app)
app.teardown_appcontext(close_db)
app.register_blueprint(feature1, url_prefix="/api")  # feature 1
app.register_blueprint(feature2, url_prefix="/api") # feature 2
app.register_blueprint(feature3, url_prefix="/api")
app.register_blueprint(feature4, url_prefix="/api")  # feature 4 (Member 2)
app.register_blueprint(feature5, url_prefix="/api")  # feature 5 (Member 2)
app.register_blueprint(feature6, url_prefix="/api")  # feature 6 (Member 2)
app.register_blueprint(feature7,url_prefix="/api/reports")  # features 7 (Member 3)
app.register_blueprint(feature8, url_prefix="/api")  # feature 8
app.register_blueprint(feature9, url_prefix="/api")  # feature 9
app.register_blueprint(feature10, url_prefix="/api")  # feature 10
app.register_blueprint(feature11, url_prefix="/api")
CORS(app, origins=os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(","))


# ---------- errors: always JSON with a "detail" field, which the React app reads ----------
@app.errorhandler(HTTPException)
def http_error(exc):
    # our own abort(...) message if there is one, otherwise the short name ("Not Found")
    detail = exc.description if exc.description != type(exc).description else exc.name
    return jsonify(detail=detail), exc.code


@app.errorhandler(ValidationError)
def invalid_body(exc):
    return jsonify(detail=exc.errors(include_url=False, include_context=False, include_input=False)), 422


@app.errorhandler(Exception)
def unhandled(exc):
    """Any crash becomes readable JSON (and a traceback in the terminal) instead of a blank 500."""
    log.exception("Unhandled error on %s", request.path)
    return jsonify(detail=f"Server error - {type(exc).__name__}: {exc}"), 500


def read_body(model):
    """Check the JSON request body against a pydantic model (bad input -> 422)."""
    return model.model_validate(request.get_json(force=True, silent=True))


# ---------- auth ----------
class LoginIn(BaseModel):
    email: EmailStr
    password: str


class RegisterIn(BaseModel):
    first_name: str = Field(min_length=1, max_length=100)
    middle_name: str | None = Field(default=None, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)  # bcrypt ignores bytes past 72
    role_name: str


@app.post("/api/auth/login")
def login():
    body = read_body(LoginIn)
    db = get_db()
    with db.cursor() as cur:
        cur.execute("SELECT * FROM `User` WHERE email = %s", (body.email,))
        row = cur.fetchone()
    # same message for unknown email / wrong password so accounts can't be probed
    if not row or not verify_password(body.password, row["password"]):
        abort(401, "Incorrect email or password")
    if row["status"] == "PENDING":
        abort(403, "Your account is waiting for approval by a Warehouse Manager")
    if row["status"] == "REJECTED":
        abort(403, "Your registration was rejected")
    return {"token": create_token(row["user_id"]), "user": public_user(db, row)}


@app.get("/api/roles")
def roles():
    with get_db().cursor() as cur:
        cur.execute("SELECT role_name FROM Role WHERE role_name <> 'Administrator' ORDER BY role_id")
        return [r["role_name"] for r in cur.fetchall()]


@app.post("/api/auth/register")
def register():
    body = read_body(RegisterIn)
    with get_db().cursor() as cur:
        cur.execute("SELECT 1 FROM Role WHERE role_name = %s AND role_name <> 'Administrator'", (body.role_name,))
        if not cur.fetchone():
            abort(400, "Choose a valid role")
        try:
            cur.execute(
                """INSERT INTO `User` (email, First_name, Middle_name, Last_name, `password`, role_name, status)
                   VALUES (%s, %s, %s, %s, %s, %s, 'PENDING')""",
                (
                    body.email,
                    body.first_name.strip(),
                    (body.middle_name or "").strip() or None,
                    body.last_name.strip(),
                    hash_password(body.password),
                    body.role_name,
                ),
            )
        except pymysql.err.IntegrityError:
            abort(409, "That email is already registered")
    return {"message": "Registration received. A Warehouse Manager must approve your account."}, 201


@app.get("/api/auth/me")
def me():
    return current_user()


# ---------- users & roles (Warehouse Manager) ----------
class RoleIn(BaseModel):
    role_name: str


def _target(db, user_id: int, me_id: int) -> dict:
    if user_id == me_id:
        abort(400, "You cannot change your own account")
    with db.cursor() as cur:
        cur.execute("SELECT user_id, status FROM `User` WHERE user_id = %s", (user_id,))
        row = cur.fetchone()
    if not row:
        abort(404, "User not found")
    return row


@app.get("/api/users")
@require("users.manage")
def list_users():
    user, db = g.user, get_db()
    with db.cursor() as cur:
        cur.execute(
            """SELECT u.user_id, u.email, u.First_name, u.Middle_name, u.Last_name,
                      u.role_name, u.status, u.approved_at,
                      CONCAT(a.First_name, ' ', a.Last_name) AS approved_by_name
               FROM `User` u
               LEFT JOIN `User` a ON a.user_id = u.approved_by
               ORDER BY FIELD(u.status, 'PENDING', 'APPROVED', 'REJECTED'), u.user_id"""
        )
        rows = cur.fetchall()
        cur.execute("SELECT role_name FROM Role ORDER BY role_id")
        role_names = [r["role_name"] for r in cur.fetchall()]
    users = [
        {
            "user_id": r["user_id"],
            "email": r["email"],
            "name": " ".join(p for p in (r["First_name"], r["Middle_name"], r["Last_name"]) if p),
            "initials": (r["First_name"][:1] + r["Last_name"][:1]).upper(),
            "role": r["role_name"],
            "status": r["status"],
            "approved_by": r["approved_by_name"],
            "approved_at": r["approved_at"],
            "is_me": r["user_id"] == user["user_id"],
        }
        for r in rows
    ]
    return {"users": users, "roles": role_names}


@app.patch("/api/users/<int:user_id>/role")
@require("users.manage")
def assign_role(user_id: int):
    body = read_body(RoleIn)
    user, db = g.user, get_db()
    _target(db, user_id, user["user_id"])
    with db.cursor() as cur:
        cur.execute("SELECT 1 FROM Role WHERE role_name = %s", (body.role_name,))
        if not cur.fetchone():
            abort(400, "Unknown role")
        cur.execute("UPDATE `User` SET role_name = %s WHERE user_id = %s", (body.role_name, user_id))
    return {"ok": True}


@app.post("/api/users/<int:user_id>/approve")
@require("users.manage")
def approve_user(user_id: int):
    user, db = g.user, get_db()
    row = _target(db, user_id, user["user_id"])
    if row["status"] == "APPROVED":
        abort(400, "Already approved")
    with db.cursor() as cur:
        cur.execute(
            "UPDATE `User` SET status = 'APPROVED', approved_by = %s, approved_at = NOW() WHERE user_id = %s",
            (user["user_id"], user_id),
        )
    return {"ok": True}


@app.post("/api/users/<int:user_id>/reject")
@require("users.manage")
def reject_user(user_id: int):
    user, db = g.user, get_db()
    row = _target(db, user_id, user["user_id"])
    if row["status"] == "REJECTED":
        abort(400, "Already rejected")
    with db.cursor() as cur:
        cur.execute(
            "UPDATE `User` SET status = 'REJECTED', approved_by = NULL, approved_at = NULL WHERE user_id = %s",
            (user_id,),
        )
    return {"ok": True}


# ---------- dashboard (read-only) ----------
@app.get("/api/dashboard")
@require("dashboard.view")
def dashboard():
    db = get_db()
    warnings: list[str] = []

    def run(label, sql, default, fetch="one"):
        """Run one query. If it fails, keep the rest of the dashboard and report which part broke."""
        try:
            with db.cursor() as cur:
                cur.execute(sql)
                return cur.fetchone() if fetch == "one" else cur.fetchall()
        except Exception as e:  # noqa: BLE001
            log.exception("Dashboard query failed: %s", label)
            warnings.append(f"{label}: {type(e).__name__}: {e}")
            return default

    ship = run("shipments", """SELECT COALESCE(SUM(shipment_status IN ('PLANNED','IN_TRANSIT')),0) AS active,
                                      COALESCE(SUM(shipment_status = 'IN_TRANSIT'),0) AS in_transit
                               FROM Shipment""", {"active": 0, "in_transit": 0})
    stock = run("stock", """SELECT COALESCE(SUM(quantity - boxes_rejected), 0) AS boxes, COUNT(*) AS batches
                            FROM Cargo_Batch""", {"boxes": 0, "batches": 0})
    orders = run("orders", """SELECT COALESCE(SUM(order_status = 'PENDING'),0) AS pending, COUNT(*) AS total
                              FROM Store_Order""", {"pending": 0, "total": 0})
    expiring = run("expiring", "SELECT COUNT(*) AS n FROM Cargo_Batch WHERE expiry_date <= CURDATE() + INTERVAL 3 DAY",
                   {"n": 0})
    critical = run("alerts", "SELECT COUNT(*) AS n FROM Temperature_With_Alert WHERE alert_level = 'CRITICAL'",
                   {"n": 0})
    temps = run("temperatures", """SELECT `date`, recorded_temp, checkpoint_location, alert_level
                                   FROM Temperature_With_Alert ORDER BY `date`""", [], "all")
    recent = run("recent shipments", """SELECT s.shipment_id, s.shipment_status, s.expected_arrival_time,
                                               rs.store_name, t.license_plate
                                        FROM Shipment s
                                        JOIN Retail_Store rs ON rs.store_id = s.store_id
                                        JOIN Truck t ON t.truck_id = s.truck_id
                                        ORDER BY s.expected_arrival_time DESC LIMIT 5""", [], "all")
    zones = run("zones", """SELECT cs.zone_name, cs.set_temp, cs.max_capacity,
                                   COALESCE(SUM(cb.quantity - cb.boxes_rejected), 0) AS used
                            FROM Cold_Storage cs
                            LEFT JOIN Cargo_Batch cb ON cb.storage_id = cs.storage_id
                            GROUP BY cs.storage_id, cs.zone_name, cs.set_temp, cs.max_capacity
                            ORDER BY cs.storage_id""", [], "all")

    def n(row, key):
        return int((row or {}).get(key) or 0)

    return {
        "stats": {
            "active_shipments": n(ship, "active"),
            "in_transit": n(ship, "in_transit"),
            "boxes_in_stock": n(stock, "boxes"),
            "batches": n(stock, "batches"),
            "pending_orders": n(orders, "pending"),
            "total_orders": n(orders, "total"),
            "expiring_soon": n(expiring, "n"),
            "critical_alerts": n(critical, "n"),
        },
        "temperatures": temps,
        "recent_shipments": recent,
        "zones": zones,
        "warnings": warnings,
    }
