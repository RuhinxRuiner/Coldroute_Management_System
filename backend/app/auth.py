"""Password checking (bcrypt) and JWT session tokens."""
import os
import time
from functools import wraps

import bcrypt
import jwt
from flask import abort, g, request

from .db import get_db

JWT_SECRET = os.getenv("JWT_SECRET", "dev-secret-change-me")
JWT_ALGO = "HS256"
TOKEN_TTL = 60 * 60 * 8  # 8 hours


def hash_password(plain: str) -> str:
    return bcrypt.hashpw(plain.encode(), bcrypt.gensalt(12)).decode()


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode(), hashed.encode())
    except ValueError:
        return False


def create_token(user_id: int) -> str:
    now = int(time.time())
    return jwt.encode({"sub": str(user_id), "iat": now, "exp": now + TOKEN_TTL}, JWT_SECRET, JWT_ALGO)


def get_permissions(db, role_name: str) -> list[str]:
    with db.cursor() as cur:
        cur.execute(
            """SELECT p.`type`
               FROM Role r
               JOIN Role_Permission rp ON rp.role_id = r.role_id
               JOIN Permission p ON p.permission_id = rp.permission_id
               WHERE r.role_name = %s""",
            (role_name,),
        )
        return [row["type"] for row in cur.fetchall()]


def public_user(db, row: dict) -> dict:
    """Shape sent to the browser: never includes the password hash."""
    full = " ".join(p for p in (row["First_name"], row["Middle_name"], row["Last_name"]) if p)
    return {
        "user_id": row["user_id"],
        "email": row["email"],
        "name": full,
        "initials": (row["First_name"][:1] + row["Last_name"][:1]).upper(),
        "role": row["role_name"],
        "permissions": get_permissions(db, row["role_name"]),
    }


def current_user() -> dict:
    """The signed-in user from the "Authorization: Bearer <token>" header, or stop with 401."""
    scheme, _, token = request.headers.get("Authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token:
        abort(401, "Not signed in")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])
    except jwt.PyJWTError:
        abort(401, "Session expired, please sign in again")
    db = get_db()
    with db.cursor() as cur:
        cur.execute("SELECT * FROM `User` WHERE user_id = %s AND status = 'APPROVED'", (payload["sub"],))
        row = cur.fetchone()
    if not row:
        abort(401, "Account not available")
    return public_user(db, row)


def require(permission: str):
    """Route decorator: the route only runs if the user's role holds this permission.
    Put it below @app.get / @bp.get. The signed-in user is then available as g.user."""

    def decorator(view):
        @wraps(view)
        def wrapped(*args, **kwargs):
            g.user = current_user()
            if permission not in g.user["permissions"]:
                abort(403, "Your role is not allowed to do this")
            return view(*args, **kwargs)

        return wrapped

    return decorator


def require_permission(permission: str) -> dict:
    """Call inside a route: returns the signed-in user, or stops with 401/403."""
    user = current_user()
    if permission not in user["permissions"]:
        abort(403, "Your role is not allowed to do this")
    return user
