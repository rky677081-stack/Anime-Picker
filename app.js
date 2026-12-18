import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { JikanError } from "./lib/jikan-client.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp(jikanClient, backdropClient = null) {
  const app = express();

  app.get("/health", (_req, res) => {
    res.status(200).json({ ok: true });
  });

  app.get("/api/backdrop", async (req, res) => {
    if (!backdropClient) {
      return res.json({ url: null, resolution: "" });
    }
    const title = String(req.query.title || "").trim();
    if (!title) {
      return res.json({ url: null, resolution: "" });
    }
    const result = await backdropClient.getBackdrop(title);
    return res.json(result);
  });

  app.get("/api/genres", async (_req, res, next) => {
    try {
      const result = await jikanClient.getGenres();
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/suggestions", async (req, res, next) => {
    try {
      const rawGenres = String(req.query.genres || "");
      const genreIds = rawGenres
        .split(",")
        .map((part) => Number(part.trim()))
        .filter((num) => Number.isInteger(num) && num > 0);

      const rawNames = String(req.query.names || "");
      const genreNames = rawNames
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);

      if (genreIds.length === 0 && genreNames.length === 0) {
        return res.status(400).json({
          error: "Please pick at least one anime type.",
        });
      }

      const page = Number(req.query.page) || 1;
      const dub = String(req.query.dub || "").trim();
      const result = await jikanClient.suggestAnime({ genreIds, genreNames, dub, page });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/search", async (req, res, next) => {
    try {
      const query = String(req.query.q || "").trim();
      if (!query) {
        return res.json({ items: [], cached: true, stale: false, warning: null });
      }
      const page = Number(req.query.page) || 1;
      const dub = String(req.query.dub || "").trim();
      const result = await jikanClient.searchAnime({ query, dub, page });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/streaming/:id", async (req, res, next) => {
    try {
      const result = await jikanClient.getStreamingLinks(req.params.id);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // Serve only public frontend assets (never expose backend cache or source internals)
  app.use("/assets", express.static(path.join(__dirname, "assets")));
  app.use("/css", express.static(path.join(__dirname, "css")));
  app.use("/js", express.static(path.join(__dirname, "js")));

  app.get("/", (_req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
  });

  app.get("/index.html", (_req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
  });

  app.get(["/watch-later", "/watch-later.html"], (_req, res) => {
    res.sendFile(path.join(__dirname, "watch-later.html"));
  });

  app.use("/api", (err, _req, res, _next) => {
    const status = err instanceof JikanError ? err.statusCode : 500;
    const message =
      err?.message || "Something went wrong while contacting the Jikan service.";
    res.status(status).json({ error: message });
  });

  return app;
}
