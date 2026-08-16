import express, { Router } from "express";

const users = Router();

users.use((req, res, next) => {
  if (!req.headers.authorization) {
    return res.status(401).json({ error: "no token" });
  }

  next();
});

users.get("/:id", (req, res) => {
  res.json({
    id: req.params.id,
    url: req.url,
    originalUrl: req.originalUrl,
  });
});

const app = express();

app.get("/health", (req, res) => {
  res.send("ok");
});

app.use("/api/users", users);

app.listen(3000, () => {
  console.log("C4 Router — http://localhost:3000");
  console.log("   /health              → 200 без токена");
  console.log("   /api/users/42        → 401 без токена");
  console.log("   /api/users/42 + auth → 200");
});
