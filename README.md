# Personal Trade Journal

A simple, single-user trade journal built with **React (Vite)**, **Django + Django REST Framework**, and **PostgreSQL**.

- One `Trade` model: `date`, `stock`, `entry_price`, `exit_price`, and `profit_loss` (all `DecimalField` for money).
- `profit_loss` is always entered manually (negative values allowed) and never calculated from entry/exit prices.
- Spreadsheet-style table with inline add row (`Enter` saves), inline edit, delete confirmation modal, newest-first ordering, green/red P/L styling, month filter, summary totals (Total P/L, Total profit, Total loss, Win rate — calculated from `profit_loss` only), and CSV export.
- Responsive layout that works cleanly on phone screens.
- Single shared password (`APP_PASSWORD`) sent via the `X-App-Password` header; all API requests are refused if `APP_PASSWORD` is not set.

## Project Structure

```text
.
├── backend/            # Django project ("config") + trades app
│   ├── config/
│   ├── trades/
│   ├── .env.example
│   ├── Procfile
│   └── requirements.txt
└── frontend/           # React + Vite SPA
    ├── src/
    ├── .env.example
    ├── package.json
    └── vercel.json
```

## Prerequisites

- **Python 3.12+** (required by Django 6.x)
- **Node.js 20+** and npm
- **PostgreSQL 14+** (local install or a free **Neon** database)

---

## 1. Run Locally

### A. Create a PostgreSQL database (or use Neon)

If using local PostgreSQL, create a database named `trade_journal`:

```sql
CREATE DATABASE trade_journal;
```

Or copy the connection string from a Neon project (it looks like `postgresql://USER:PASSWORD@ep-xxx.region.aws.neon.tech/neondb?sslmode=require`).

### B. Backend (`/backend`)

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:

- **Windows (PowerShell):** `.venv\Scripts\Activate.ps1`
- **macOS / Linux:** `source .venv/bin/activate`

Install dependencies, configure `.env`, run migrations, and start the server:

```bash
pip install -r requirements.txt
cp .env.example .env
# Edit backend/.env with your DATABASE_URL, SECRET_KEY, and APP_PASSWORD
python manage.py migrate
python manage.py runserver
```

The API runs at `http://localhost:8000/api/trades/`.

### C. Frontend (`/frontend`)

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env
# Verify frontend/.env has VITE_API_URL=http://localhost:8000
npm run dev
```

Open `http://localhost:5173`, enter the same `APP_PASSWORD` you set in `backend/.env`, and start logging trades.

### D. Run Backend Tests

From `/backend` (with your virtualenv active and `.env` configured, or pass an explicit `DATABASE_URL`):

```bash
python manage.py test trades -v 2
```

For a quick isolated test run without a running Postgres server:

```powershell
# Windows PowerShell
$env:DEBUG="True"; $env:DATABASE_URL="sqlite:///:memory:"; $env:APP_PASSWORD="test-password"; python manage.py test trades -v 2
```

```bash
# macOS / Linux
DEBUG=True DATABASE_URL=sqlite:///:memory: APP_PASSWORD=test-password python manage.py test trades -v 2
```

---

## 2. Connect with pgAdmin

### Local PostgreSQL

1. Open **pgAdmin 4**.
2. Right-click **Servers** → **Register** → **Server…**
3. **General** tab → Name: `Local Trade Journal`.
4. **Connection** tab:
   - Host name/address: `localhost`
   - Port: `5432`
   - Maintenance database: `trade_journal`
   - Username / Password: your local Postgres credentials (matching `DATABASE_URL`).
5. Click **Save**, then expand **Databases → trade_journal → Schemas → public → Tables → trades_trade** to view your rows.

### Neon (Cloud PostgreSQL)

1. From your Neon dashboard, copy the **Host**, **Database**, **Role (Username)**, and **Password** from your connection string.
2. In pgAdmin: **Servers** → **Register** → **Server…**
3. **General** tab → Name: `Neon Trade Journal`.
4. **Connection** tab:
   - Host name/address: `ep-xxx.region.aws.neon.tech`
   - Port: `5432`
   - Maintenance database: `neondb` (or your DB name)
   - Username: your Neon role
   - Password: your Neon password
5. **Parameters** tab → set **SSL mode** to `Require`.
6. Click **Save**.

---

## 3. Deploy to Production (Neon + Render + Vercel)

### A. Database — Neon

1. Create a new project in [Neon](https://neon.tech).
2. Copy the PostgreSQL connection string (`DATABASE_URL`). Keep `?sslmode=require` at the end.

### B. Backend — Render

1. Push this repo to GitHub.
2. In [Render](https://render.com), click **New** → **Web Service** and connect the repository.
3. Configure the service:
   - **Root Directory:** `backend`
   - **Runtime:** Python 3
   - **Build Command:** `pip install -r requirements.txt && python manage.py migrate`
   - **Start Command:** `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT`
4. Add these **Environment Variables**:

| Variable | Example / Value |
| --- | --- |
| `DATABASE_URL` | Neon `postgresql://...?sslmode=require` URL |
| `SECRET_KEY` | Long random string (`python -c "import secrets; print(secrets.token_urlsafe(50))"`) |
| `DEBUG` | `False` (also the default) |
| `ALLOWED_HOSTS` | `your-service.onrender.com` |
| `CORS_ORIGINS` | `https://your-app.vercel.app` |
| `APP_PASSWORD` | Your strong private journal password |

5. Deploy. Render serves the backend over **HTTPS**, and Django enforces HTTPS redirects (`SECURE_SSL_REDIRECT`), proxy SSL header detection (`HTTP_X_FORWARDED_PROTO`), and HSTS when `DEBUG=False`.

### C. Frontend — Vercel

1. In [Vercel](https://vercel.com), click **Add New** → **Project** and import the same repository.
2. Configure the project:
   - **Root Directory:** `frontend`
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add this **Environment Variable**:

| Variable | Value |
| --- | --- |
| `VITE_API_URL` | `https://your-service.onrender.com` (HTTPS, no trailing slash) |

4. Deploy. Update `CORS_ORIGINS` on Render if your Vercel URL changes (no trailing slash).

---

## API Reference

All endpoints require the `X-App-Password` header matching `APP_PASSWORD`.

- If `APP_PASSWORD` is unset or blank on the server → **503 Service Unavailable**
- If the header is missing or incorrect → **401 Unauthorized**

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/trades/` | List all trades, newest first (`-date`, `-id`). Optional `?month=YYYY-MM`. |
| `POST` | `/api/trades/` | Create a trade (`date`, `stock`, `entry_price`, `exit_price`, `profit_loss`). |
| `GET` | `/api/trades/<id>/` | Retrieve a single trade. |
| `PUT` / `PATCH` | `/api/trades/<id>/` | Update a trade. |
| `DELETE` | `/api/trades/<id>/` | Delete a trade. |
