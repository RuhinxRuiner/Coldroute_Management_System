# ColdRoute

Cold-chain perishable logistics. Python (Flask) backend, MariaDB database, React frontend (display only).

## Run it (Windows / XAMPP)
1. Start MariaDB in XAMPP, open phpMyAdmin, **Import** `database/schema.sql` (it drops and recreates `coldroute`).
2. Backend, in terminal 1:
   ```
   cd backend
   python -m venv .venv
   .venv\Scripts\activate
   pip install -r requirements.txt
   copy .env.example .env      (then open .env: set DB_PASSWORD and a long random JWT_SECRET)
   python run.py
   ```
   The API runs on http://127.0.0.1:8000
3. Frontend, in terminal 2:
   ```
   cd frontend
   npm install
   npm run dev
   ```
   Open http://localhost:5173

Seed logins (password `abcd1234`): tahmid@coldroute.com (Warehouse Manager), shahriar@coldroute.com (Store Manager), jamil@coldroute.com (Finance Auditor).

## Tests (Python)
```
cd backend
pip install -r requirements-dev.txt
python -m pytest -q
```

## Where each feature lives
| Feature | Python file |
|---|---|
| 1 Batch intake and cold-storage assignment | `backend/app/Features/feature1.py` |
| 7 Spoilage loss and liability split | `backend/app/reports.py` (+ `backend/tests/test_loss_report.py`) |

Rule of the project: all logic and SQL are written in Python. The React folder only displays what the API sends.

## Team workflow
- One branch per feature: `feature-7-loss`, `feature-8-scorecard`, ...
- Never commit `.env` (it is in `.gitignore`). Share secrets privately.
- Open a Pull Request into `main`; a teammate reviews and merges.
