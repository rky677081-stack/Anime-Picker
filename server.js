import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { AniListFallbackClient } from "./lib/anilist-fallback.js";
import { JikanClient } from "./lib/jikan-client.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const jikanClient = new JikanClient({
  cacheDir: path.join(__dirname, "cache"),
  outageCooldownMs: 60_000,
  fallbackClient: new AniListFallbackClient(),
});

const app = createApp(jikanClient);

app.listen(PORT, () => {
  console.log(`Anime Picker (Jikan API backend) running at http://localhost:${PORT}`);
});
