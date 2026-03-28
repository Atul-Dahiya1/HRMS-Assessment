import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import Datastore from "nedb-promises";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = Number(process.env.PORT) || 5050;
const isProd = process.env.NODE_ENV === "production";

const frontendOrigin = process.env.FRONTEND_ORIGIN?.trim();
if (frontendOrigin) {
  app.use(
    cors({
      origin: frontendOrigin,
      credentials: true,
    }),
  );
} else {
  app.use(cors());
}

app.use(express.json());

const dataDir =
  process.env.DATA_DIR?.trim() ||
  path.join(process.cwd(), "backend");

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const employeesDb = Datastore.create({
  filename: path.join(dataDir, "employees.db"),
  autoload: true,
});

const attendanceDb = Datastore.create({
  filename: path.join(dataDir, "attendance.db"),
  autoload: true,
});

const isValidEmail = (email) => {
  if (typeof email !== "string") return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/employees", async (_req, res) => {
  try {
    const employees = await employeesDb.find({}).sort({ createdAt: -1 });
    res.json(employees);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch employees" });
  }
});

app.post("/api/employees", async (req, res) => {
  try {
    const { employeeId, fullName, email, department } = req.body || {};

    if (!employeeId || !fullName || !email || !department) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({ message: "Invalid email format" });
    }

    const existing = await employeesDb.findOne({ employeeId });
    if (existing) {
      return res
        .status(409)
        .json({ message: "Employee with this ID already exists" });
    }

    const now = new Date().toISOString();
    const employee = await employeesDb.insert({
      employeeId,
      fullName,
      email,
      department,
      createdAt: now,
      updatedAt: now,
    });

    res.status(201).json(employee);
  } catch (err) {
    res.status(500).json({ message: "Failed to create employee" });
  }
});

app.delete("/api/employees/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const numRemoved = await employeesDb.remove({ _id: id }, {});

    if (numRemoved === 0) {
      return res.status(404).json({ message: "Employee not found" });
    }

    await attendanceDb.remove({ employeeId: id }, { multi: true });

    res.status(204).send();
  } catch (err) {
    res.status(500).json({ message: "Failed to delete employee" });
  }
});

app.post("/api/attendance", async (req, res) => {
  try {
    const { employeeId, date, status } = req.body || {};

    if (!employeeId || !date || !status) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (!["Present", "Absent"].includes(status)) {
      return res
        .status(400)
        .json({ message: "Status must be Present or Absent" });
    }

    const employee = await employeesDb.findOne({ _id: employeeId });
    if (!employee) {
      return res.status(400).json({ message: "Invalid employee" });
    }

    const existing = await attendanceDb.findOne({ employeeId, date });
    if (existing) {
      return res.status(409).json({
        message: "Attendance for this employee and date already exists",
      });
    }

    const now = new Date().toISOString();
    const record = await attendanceDb.insert({
      employeeId,
      date,
      status,
      createdAt: now,
      updatedAt: now,
    });

    res.status(201).json(record);
  } catch (err) {
    res.status(500).json({ message: "Failed to mark attendance" });
  }
});

app.get("/api/employees/:id/attendance", async (req, res) => {
  try {
    const { id } = req.params;

    const employee = await employeesDb.findOne({ _id: id });
    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    const records = await attendanceDb
      .find({ employeeId: id })
      .sort({ date: -1 });

    res.json({ employee, records });
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch attendance records" });
  }
});

const distPath = path.resolve(__dirname, "..", "frontend", "dist");
const indexHtmlPath = path.join(distPath, "index.html");
const distExists = fs.existsSync(indexHtmlPath);

// Unmatched /api/* → JSON 404 (must run after all API routes, before SPA/static)
app.use((req, res, next) => {
  if (!req.path.startsWith("/api")) {
    return next();
  }
  res.status(404).json({ message: "Route not found" });
});

if (isProd && distExists) {
  app.use(express.static(distPath, { index: "index.html" }));
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api")) {
      return next();
    }
    res.sendFile(indexHtmlPath);
  });
}

app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.use((err, _req, res, _next) => {
  res.status(500).json({ message: "Internal server error" });
});

app.listen(port, "0.0.0.0", () => {
  // eslint-disable-next-line no-console
  console.log(
    `HRMS Lite listening on http://0.0.0.0:${port} (NODE_ENV=${process.env.NODE_ENV || "development"})`,
  );
  if (isProd && !distExists) {
    // eslint-disable-next-line no-console
    console.warn(
      "Production mode but frontend/dist not found. Run `npm run build` before start, or set NODE_ENV=development.",
    );
  }
});

