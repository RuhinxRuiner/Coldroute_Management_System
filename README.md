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

Seed logins (password `abcd1234`): tahmid@coldroute.com (Auditor), shahriar@coldroute.com (Warehouse Manager), jamil@coldroute.com (Administrator).
