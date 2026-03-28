## HRMS Lite

A lightweight HRMS-style web app that lets an admin manage employees and track daily attendance.

### Stack

- **Backend**: Node.js, Express, `nedb-promises` (file-based NoSQL DB)
- **Frontend**: React + TypeScript (Vite)

### Running the app locally

1. **Install dependencies**

```bash
cd "/Users/atuldahiya/HRMS Project"
npm install
cd frontend
npm install
```

2. **Start the backend**

```bash
cd "/Users/atuldahiya/HRMS Project"
npm run backend
```

The API will run on `http://localhost:5050`.

3. **Start the frontend**

```bash
cd "/Users/atuldahiya/HRMS Project/frontend"
npm run dev
```

The UI will start on the port Vite prints (typically `http://localhost:5173`).

### API overview

- **GET** `/api/employees` – list employees
- **POST** `/api/employees` – create employee  
  Body: `{ employeeId, fullName, email, department }`
- **DELETE** `/api/employees/:id` – delete employee (also removes attendance)
- **POST** `/api/attendance` – mark attendance  
  Body: `{ employeeId: <employee _id>, date: "YYYY-MM-DD", status: "Present" | "Absent" }`
- **GET** `/api/employees/:id/attendance` – attendance history for an employee

All endpoints return meaningful error messages and HTTP status codes for invalid input, duplicate employees, invalid status, etc.

### Production (single URL — recommended)

The backend can serve the built Vite app from `frontend/dist` when `NODE_ENV=production`. The browser then calls `/api/*` on the **same origin** (no CORS issues).

1. **Build the frontend**

```bash
cd "/path/to/hrms-project"
npm install
npm run build
```

2. **Run the server**

```bash
NODE_ENV=production node backend/server.js
```

Open the site on `http://localhost:5050` (or whatever `PORT` is). `GET /api/health` should return `{"status":"ok"}`.

### Environment variables

| Variable | Purpose |
|----------|---------|
| `PORT` | HTTP port (default `5050`) |
| `NODE_ENV` | Set to `production` to serve `frontend/dist` |
| `DATA_DIR` | Directory for NeDB files (`employees.db`, `attendance.db`). Default: `<project>/backend`. Use a mounted volume in Docker/cloud (e.g. `/data`) so data survives restarts |
| `FRONTEND_ORIGIN` | If the UI is hosted on a **different** domain than the API, set this to that origin (e.g. `https://my-app.vercel.app`) so CORS allows the browser |
| `VITE_API_BASE_URL` | Only when **building** the frontend: set to your API base URL (e.g. `https://api.example.com`) if the API is not same-origin |

### Deploy with Docker

```bash
docker compose up --build
```

The app listens on port **5050**. NeDB data is stored in the `hrms-data` Docker volume at `DATA_DIR=/data`.

### Deploy on Render

- **Build command:** `npm install && npm run build`
- **Start command:** `node backend/server.js`
- **Environment:** `NODE_ENV=production` (Render often sets this automatically)
- Optional: add a **persistent disk**, mount it (e.g. `/data`), and set `DATA_DIR=/data` so employee/attendance data is not lost on redeploys

A sample Blueprint file is included: `render.yaml`.

### Deploy on Railway

- Connect the repo; Nixpacks will use `nixpacks.toml` (Node 20, `npm run build`, `node backend/server.js`)
- Set `NODE_ENV=production` if not already set
- For persistent DB files, add a volume and set `DATA_DIR` to the mount path

### Split hosting (API + static separately)

1. Deploy the API (Render/Railway/Fly/Docker) and note its public URL, e.g. `https://api.example.com`
2. Set **`FRONTEND_ORIGIN`** on the API to your frontend URL (e.g. `https://my-app.vercel.app`)
3. Build the frontend with the API URL baked in:

```bash
cd frontend
VITE_API_BASE_URL=https://api.example.com npm run build
```

Deploy `frontend/dist` to Netlify/Vercel/Cloudflare Pages as a static site.

### Data persistence note

NeDB stores data in files under `DATA_DIR`. On platforms with an **ephemeral filesystem**, data can be lost on restart unless you use a **persistent disk/volume** or move to a hosted database (e.g. MongoDB Atlas) for production.

