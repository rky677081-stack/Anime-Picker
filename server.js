import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { AniListFallbackClient } from "./lib/anilist-fallback.js";
import { BackdropClient } from "./lib/backdrop-client.js";
import { JikanClient } from "./lib/jikan-client.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const cacheDir = path.join(__dirname, "cache");

const PORT = Number(process.env.PORT) || 3000;

const jikanClient = new JikanClient({
  cacheDir,
  outageCooldownMs: 60_000,
  fallbackClient: new AniListFallbackClient(),
});

const backdropClient = new BackdropClient({ cacheDir });
const app = createApp(jikanClient, backdropClient);

app.listen(PORT, () => {
  console.log(`Anime Picker (Jikan API backend) running at http://localhost:${PORT}`);
});
