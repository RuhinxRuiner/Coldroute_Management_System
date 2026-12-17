"""Database connection helper (MariaDB via PyMySQL)."""
import os

import pymysql
from dotenv import load_dotenv
from flask import g

load_dotenv()


def _connect():
    return pymysql.connect(
        host=os.getenv("DB_HOST", "127.0.0.1"),
        port=int(os.getenv("DB_PORT", "3306")),
        user=os.getenv("DB_USER", "root"),
        password=os.getenv("DB_PASSWORD", ""),
        database=os.getenv("DB_NAME", "coldroute"),
        cursorclass=pymysql.cursors.DictCursor,
        autocommit=True,
        charset="utf8mb4",
        # match the database collation (utf8mb4_unicode_ci) so views/literals compare cleanly
        init_command="SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci",
    )


def get_db():
    """One connection per request, opened on first use."""
    if "db" not in g:
        g.db = _connect()
    return g.db


def close_db(exc=None):
    """Runs after every request (registered in main.py)."""
    conn = g.pop("db", None)
    if conn is not None:
        conn.close()


def get_connection():
    """A separate connection for a transaction: nothing is saved until commit()."""
    conn = _connect()
    conn.autocommit(False)
    return conn


def query(sql, args=None):
    """Run a SELECT on this request's connection and return all rows."""
    with get_db().cursor() as cur:
        cur.execute(sql, args)
        return cur.fetchall()
