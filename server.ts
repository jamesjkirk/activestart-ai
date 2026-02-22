import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";
import cookieParser from "cookie-parser";
import axios from "axios";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const db = new Database("ironstart.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE,
    name TEXT,
    picture TEXT
  );

  CREATE TABLE IF NOT EXISTS exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    muscle_group TEXT,
    description TEXT
  );

  CREATE TABLE IF NOT EXISTS workout_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT,
    exercise_id INTEGER,
    weight REAL,
    reps INTEGER,
    date TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(exercise_id) REFERENCES exercises(id),
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT,
    type TEXT, -- 'short' or 'long'
    content TEXT,
    target_date TEXT,
    achieved INTEGER DEFAULT 0,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
`);

// Seed initial exercises if empty
const exerciseCount = db.prepare("SELECT COUNT(*) as count FROM exercises").get() as { count: number };
if (exerciseCount.count === 0) {
  const insert = db.prepare("INSERT INTO exercises (name, muscle_group, description) VALUES (?, ?, ?)");
  const initialExercises = [
    ["Squat", "Legs", "The king of all exercises. Focus on depth and back positioning."],
    ["Bench Press", "Chest", "Core upper body push exercise."],
    ["Deadlift", "Back/Legs", "Full body pull. Keep the bar close to your shins."],
    ["Overhead Press", "Shoulders", "Vertical push. Engage your core."],
    ["Barbell Row", "Back", "Horizontal pull for back thickness."]
  ];
  initialExercises.forEach(ex => insert.run(ex[0], ex[1], ex[2]));
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());
  app.use(cookieParser());

  // Middleware to check auth
  const getAuthUser = (req: express.Request) => {
    const userId = req.cookies.user_id;
    if (!userId) return null;
    return db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as any;
  };

  // Auth Routes
  app.get("/api/auth/url", (req, res) => {
    const rootUrl = "https://accounts.google.com/o/oauth2/v2/auth";
    const options = {
      redirect_uri: `${process.env.APP_URL}/auth/callback`,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      access_type: "offline",
      response_type: "code",
      prompt: "consent",
      scope: [
        "https://www.googleapis.com/auth/userinfo.profile",
        "https://www.googleapis.com/auth/userinfo.email",
      ].join(" "),
    };
    const qs = new URLSearchParams(options);
    res.json({ url: `${rootUrl}?${qs.toString()}` });
  });

  app.get("/auth/callback", async (req, res) => {
    const code = req.query.code as string;
    try {
      const { data } = await axios.post("https://oauth2.googleapis.com/token", {
        code,
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: `${process.env.APP_URL}/auth/callback`,
        grant_type: "authorization_code",
      });

      const { data: profile } = await axios.get(
        "https://www.googleapis.com/oauth2/v1/userinfo",
        {
          headers: { Authorization: `Bearer ${data.access_token}` },
        }
      );

      db.prepare(`
        INSERT INTO users (id, email, name, picture)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          email=excluded.email,
          name=excluded.name,
          picture=excluded.picture
      `).run(profile.id, profile.email, profile.name, profile.picture);

      res.cookie("user_id", profile.id, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      });

      res.send(`
        <html>
          <body>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS' }, '*');
                window.close();
              } else {
                window.location.href = '/';
              }
            </script>
            <p>Authentication successful. This window should close automatically.</p>
          </body>
        </html>
      `);
    } catch (error) {
      console.error("Auth error", error);
      res.status(500).send("Authentication failed");
    }
  });

  app.get("/api/me", (req, res) => {
    const user = getAuthUser(req);
    res.json(user);
  });

  app.post("/api/logout", (req, res) => {
    res.clearCookie("user_id");
    res.json({ success: true });
  });

  // API Routes (User Specific)
  app.get("/api/exercises", (req, res) => {
    const exercises = db.prepare("SELECT * FROM exercises").all();
    res.json(exercises);
  });

  app.get("/api/logs", (req, res) => {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const logs = db.prepare(`
      SELECT l.*, e.name as exercise_name 
      FROM workout_logs l 
      JOIN exercises e ON l.exercise_id = e.id 
      WHERE l.user_id = ?
      ORDER BY date DESC
    `).all(user.id);
    res.json(logs);
  });

  app.post("/api/logs", (req, res) => {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const { exercise_id, weight, reps } = req.body;
    const info = db.prepare("INSERT INTO workout_logs (user_id, exercise_id, weight, reps) VALUES (?, ?, ?, ?)").run(user.id, exercise_id, weight, reps);
    res.json({ id: info.lastInsertRowid });
  });

  app.get("/api/goals", (req, res) => {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const goals = db.prepare("SELECT * FROM goals WHERE user_id = ?").all(user.id);
    res.json(goals);
  });

  app.post("/api/goals", (req, res) => {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const { type, content, target_date } = req.body;
    const info = db.prepare("INSERT INTO goals (user_id, type, content, target_date) VALUES (?, ?, ?, ?, ?)").run(user.id, type, content, target_date);
    res.json({ id: info.lastInsertRowid });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
