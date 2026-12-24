# FEATURE 9: Expiring stock and markdown suggestions.
from flask import Blueprint

from ..auth import require_permission
from ..db import query

feature9 = Blueprint("feature9", __name__)


SHOW_WITHIN_DAYS = 7                # show stock that expires within 7 days or already expired
CRITICAL_IF_DAYS_LEFT_AT_MOST = 0   # 0 days left or fewer (today / expired)  -> CRITICAL markdown
MINOR_IF_DAYS_LEFT_AT_MOST = 3      # 1 to 3 days left                        -> MINOR markdown
                                      # more than 3 days left                   -> NONE

EXPIRING_SQL = f"""
SELECT
    batch_id,
    item_name,
    quantity - boxes_rejected AS boxes,
    expiry_date,
    TO_DAYS(expiry_date) - TO_DAYS(CURRENT_DATE) AS days_left
FROM Cargo_Batch
WHERE quantity > boxes_rejected
  AND expiry_date <= DATE_ADD(CURRENT_DATE, INTERVAL {SHOW_WITHIN_DAYS} DAY)
ORDER BY expiry_date ASC, batch_id
"""


def markdown_for(days_left):
    if days_left <= CRITICAL_IF_DAYS_LEFT_AT_MOST:
        return "CRITICAL"
    if days_left <= MINOR_IF_DAYS_LEFT_AT_MOST:
        return "MINOR"
    return "NONE"


def expiry_text(days_left):
    if days_left == 0:
        return "today"
    if days_left == 1:
        return "tomorrow"
    if days_left == -1:
        return "yesterday"
    return f"in {days_left} days" if days_left > 0 else f"{-days_left} days ago"


def build_expiring(records):
    """Turn the SQL rows into what the page shows: table and chart."""
    return {
        "columns": [{"key": "item", "label": "Item"}, {"key": "qty", "label": "Boxes"},
                    {"key": "expiry", "label": "Expires"},
                    {"key": "mark", "label": "Suggested markdown", "type": "badge"}],
        "rows": [{"item": r["item_name"], "qty": int(r["boxes"]), "expiry": expiry_text(r["days_left"]),
                  "mark": markdown_for(r["days_left"])} for r in records],
        "chart": {"type": "bar", "title": "Days until expiry", "subtitle": "Negative = already expired",
                  "unit": " days", "series": [{"key": "v", "label": "Days left", "color": "#fb923c"}],
                  "data": [{"name": r["item_name"], "v": r["days_left"]} for r in records]},
    }


@feature9.route("/reports/expiring")
def expiring():
    require_permission("reports.expiring")
    return build_expiring(query(EXPIRING_SQL))