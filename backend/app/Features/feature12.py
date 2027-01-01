# FEATURE 12: User approval and role-based access.
from flask import Blueprint, abort, request

from ..auth import require_permission
from ..db import get_connection, query

feature12 = Blueprint("feature12", __name__)

USERS_SQL = """
SELECT u.user_id, u.email, u.First_name, u.Middle_name, u.Last_name, u.role_name, u.status, u.approved_at,
       CONCAT(a.First_name, ' ', a.Last_name) AS decided_by
FROM `User` u
LEFT JOIN `User` a ON a.user_id = u.approved_by
ORDER BY FIELD(u.status, 'PENDING', 'APPROVED', 'REJECTED'), u.user_id
"""

# Every permission with every role: granted is 1 when that role holds the permission.
ACCESS_SQL = """
SELECT p.permission_id, p.`type`, p.`role` AS group_name, p.label, r.role_name,
       rp.role_id IS NOT NULL AS granted
FROM Permission p
JOIN Role r ON 1=1
LEFT JOIN Role_Permission rp
    ON rp.permission_id = p.permission_id
    AND rp.role_id = r.role_id
ORDER BY p.permission_id, r.role_id
"""


def change(sql, args):
    """Run one INSERT, UPDATE or DELETE and save it. Returns how many rows it changed."""
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            changed = cur.execute(sql, args)
        conn.commit()
        return changed
    finally:
        conn.close()


def body():
    """The JSON the page sent, always as a dictionary."""
    form = request.get_json(silent=True)
    return form if isinstance(form, dict) else {}


def decide(user_id, status):
    """Set a user to APPROVED or REJECTED, and record who decided and when."""
    admin = require_permission("users.manage")
    if user_id == admin["user_id"]:
        abort(400, "You cannot change your own account")
    if not query("SELECT 1 FROM `User` WHERE user_id = %s", (user_id,)):
        abort(404, "User not found")
    changed = change("UPDATE `User` SET status = %s, approved_by = %s, approved_at = NOW() "
                     "WHERE user_id = %s AND status <> %s", (status, admin["user_id"], user_id, status))
    if changed != 1:
        abort(400, f"Already {status.lower()}")
    return {"ok": True}


@feature12.route("/users")
def list_users():
    me = require_permission("users.manage")
    users = [{"user_id": r["user_id"], "email": r["email"],
              "name": " ".join(p for p in (r["First_name"], r["Middle_name"], r["Last_name"]) if p),
              "initials": (r["First_name"][:1] + r["Last_name"][:1]).upper(), "role": r["role_name"],
              "status": r["status"], "approved_by": r["decided_by"], "approved_at": r["approved_at"],
              "is_me": r["user_id"] == me["user_id"]} for r in query(USERS_SQL)]
    return {"users": users, "roles": [r["role_name"] for r in query("SELECT role_name FROM Role ORDER BY role_id")]}


@feature12.route("/users/<int:user_id>/approve", methods=["POST"])
def approve_user(user_id):
    return decide(user_id, "APPROVED")


@feature12.route("/users/<int:user_id>/reject", methods=["POST"])
def reject_user(user_id):
    return decide(user_id, "REJECTED")


@feature12.route("/users/<int:user_id>/role", methods=["PATCH"])
def assign_role(user_id):
    admin = require_permission("users.manage")
    if user_id == admin["user_id"]:
        abort(400, "You cannot change your own account")
    role_name = body().get("role_name")
    if not query("SELECT 1 FROM Role WHERE role_name = %s", (role_name,)):
        abort(400, "Unknown role")
    if not query("SELECT 1 FROM `User` WHERE user_id = %s", (user_id,)):
        abort(404, "User not found")
    change("UPDATE `User` SET role_name = %s WHERE user_id = %s", (role_name, user_id))
    return {"ok": True}


@feature12.route("/access")
def access_matrix():
    require_permission("users.manage")
    roles, permissions = [], {}
    for r in query(ACCESS_SQL):
        if r["role_name"] not in roles:
            roles.append(r["role_name"])
        p = permissions.setdefault(r["permission_id"], {"permission_id": r["permission_id"], "type": r["type"],
                                                        "group": r["group_name"], "label": r["label"], "granted": {}})
        p["granted"][r["role_name"]] = bool(r["granted"])
    return {"roles": roles, "permissions": list(permissions.values())}


@feature12.route("/access", methods=["PUT"])
def set_access():
    admin = require_permission("users.manage")
    form = body()
    role_name, granted = form.get("role_name"), form.get("granted")
    try:
        permission_id = int(form.get("permission_id"))
    except (TypeError, ValueError):
        abort(400, "Choose a permission")
    if not isinstance(granted, bool):
        abort(400, "Say whether the role should hold this permission")
    permission = query("SELECT `type` FROM Permission WHERE permission_id = %s", (permission_id,))
    if not query("SELECT 1 FROM Role WHERE role_name = %s", (role_name,)) or not permission:
        abort(400, "Unknown role or permission")
    # rule: the Administrator always keeps users.manage, or nobody could approve users or manage access
    if role_name == "Administrator" and permission[0]["type"] == "users.manage" and not granted:
        abort(400, "The Administrator must always keep the right to manage users and access.")

    if granted:
        change("INSERT IGNORE INTO Role_Permission (role_id, permission_id) "
               "SELECT role_id, %s FROM Role WHERE role_name = %s", (permission_id, role_name))
        change("UPDATE Permission SET approved_by = %s WHERE permission_id = %s", (admin["user_id"], permission_id))
    else:
        change("DELETE rp FROM Role_Permission rp JOIN Role r ON r.role_id = rp.role_id "
               "WHERE r.role_name = %s AND rp.permission_id = %s", (role_name, permission_id))
    return {"ok": True}