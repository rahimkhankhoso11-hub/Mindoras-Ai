import express from "express";
import { createServer as createViteServer } from "vite";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import cookieParser from "cookie-parser";
import db from "./src/database";
import dotenv from "dotenv";

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || "mindoras-super-secret-key-123";
const PORT = 3000;

async function startServer() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());

  // --- AUTH ROUTES ---
  app.post("/api/auth/signup", async (req, res) => {
    const { email, password, firstName, lastName } = req.body;
    try {
      const hashedPassword = await bcrypt.hash(password, 10);
      const stmt = db.prepare("INSERT INTO users (email, password, first_name, last_name) VALUES (?, ?, ?, ?)");
      const result = stmt.run(email, hashedPassword, firstName, lastName);
      
      const token = jwt.sign({ id: result.lastInsertRowid, email }, JWT_SECRET, { expiresIn: "7d" });
      res.cookie("token", token, { httpOnly: true, secure: true, sameSite: "none" });
      res.json({ id: result.lastInsertRowid, email, firstName, lastName, isPremium: false });
    } catch (error: any) {
      if (error.code === "SQLITE_CONSTRAINT") {
        return res.status(400).json({ error: "Email already exists" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    const { email, password } = req.body;
    try {
      const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as any;
      if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({ error: "Invalid credentials" });
      }
      
      const token = jwt.sign({ id: user.id, email }, JWT_SECRET, { expiresIn: "7d" });
      res.cookie("token", token, { httpOnly: true, secure: true, sameSite: "none" });
      res.json({ id: user.id, email, firstName: user.first_name, lastName: user.last_name, isPremium: Boolean(user.is_premium) });
    } catch (error) {
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/auth/me", (req, res) => {
    const token = req.cookies.token;
    if (!token) return res.status(401).json({ error: "Unauthorized" });
    
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as any;
      const user = db.prepare("SELECT id, email, first_name, last_name, is_premium FROM users WHERE id = ?").get(decoded.id) as any;
      if (!user) return res.status(401).json({ error: "User not found" });
      res.json({ id: user.id, email: user.email, firstName: user.first_name, lastName: user.last_name, isPremium: Boolean(user.is_premium) });
    } catch (error) {
      res.status(401).json({ error: "Invalid token" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    res.clearCookie("token", { secure: true, sameSite: "none" });
    res.json({ success: true });
  });

  // --- PAYMENT ROUTES ---
  app.post("/api/payments/submit", (req, res) => {
    const token = req.cookies.token;
    if (!token) return res.status(401).json({ error: "Unauthorized" });
    
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as any;
      const { amount, method, phone, transactionId } = req.body;
      
      const stmt = db.prepare("INSERT INTO payments (user_id, amount, method, phone, transaction_id) VALUES (?, ?, ?, ?, ?)");
      stmt.run(decoded.id, amount, method, phone, transactionId);
      
      // Auto-approve for demo purposes (in real app, admin would verify)
      db.prepare("UPDATE users SET is_premium = 1 WHERE id = ?").run(decoded.id);
      
      res.json({ success: true, message: "Payment submitted and approved!" });
    } catch (error) {
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // --- VITE MIDDLEWARE ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
    app.get("*", (req, res) => {
      res.sendFile("dist/index.html", { root: "." });
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
