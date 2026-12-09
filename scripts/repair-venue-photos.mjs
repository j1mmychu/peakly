// Re-pick photos that the first pass matched too loosely (a train, a map,
// a warship, a meme) or could not verify. Search is quoted place + country,
// and the file text has to name the venue without being a map, logo, or vehicle.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import https from "node:https";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = path.join(ROOT, ".vendor-cache/venue-photos");
const OUT = path.join(ROOT, "data/photo-bundle.json");
const UA = "PeaklyPhotoBundle/1.0 (offline venue photos; https://github.com/j1mmychu/peakly)";

const ascii = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const strip = (s) => (s || "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
function licenseOk(name) {
  const s = (name || "").toLowerCase();
  if (!s) return false;
  if (/non-commercial|noncommercial|-nc\b|\bnc\b|no derivatives|-nd\b/.test(s)) return false;
  return /cc0|public domain|cc by|cc-by|gfdl/.test(s);
}
function badText(s) {
  return /frigate|warship|\bnavy\b|railway|locomotive|\btrain\b|temple meads|pirate bay|landsat|satellite|locator map|location map|coat of arms|district map|\bbezirk\b|district landeck|positionskarte|friedhof|cemetery|graveyard|map of the|schematic/.test(ascii(s));
}
function readVenues() {
  const src = fs.readFileSync(path.join(ROOT, "app.jsx"), "utf8");
  const start = src.indexOf("const VENUES = [");
  const slice = src.slice(start + "const VENUES = ".length);
  let depth = 0, end = 0;
  for (let i = 0; i < slice.length; i++) {
    if (slice[i] === "[") depth++;
    else if (slice[i] === "]") { depth--; if (depth === 0) { end = i + 1; break; } }
  }
  return new Function("return " + slice.slice(0, end))();
}
function getJson(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { "User-Agent": UA, Accept: "application/json" } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return getJson(new URL(res.headers.location, url).href).then(resolve, reject);
      }
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        if (res.statusCode !== 200) return reject(new Error("HTTP " + res.statusCode));
        try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8"))); } catch (e) { reject(e); }
      });
    }).on("error", reject);
  });
}
function download(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    const req = https.get(url, { headers: { "User-Agent": UA, Accept: "image/jpeg,image/png,image/*" } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        file.close(); fs.unlink(dest, () => {});
        return download(new URL(res.headers.location, url).href, dest).then(resolve, reject);
      }
      if (res.statusCode !== 200 || !String(res.headers["content-type"] || "").startsWith("image/")) {
        res.resume(); file.close(); fs.unlink(dest, () => {});
        return reject(new Error("HTTP " + res.statusCode));
      }
      res.pipe(file);
      file.on("finish", () => file.close(() => resolve()));
    });
    req.on("error", (e) => { try { fs.unlinkSync(dest); } catch {} reject(e); });
    req.setTimeout(25000, () => { req.destroy(); reject(new Error("timeout")); });
  });
}
function ffmpeg(args) {
  return new Promise((resolve, reject) => {
    const p = spawn("ffmpeg", args, { stdio: ["ignore", "pipe", "ignore"] });
    const chunks = [];
    p.stdout.on("data", (c) => chunks.push(c));
    p.on("close", (code) => code === 0 ? resolve(Buffer.concat(chunks)) : reject(new Error("ffmpeg " + code)));
  });
}
function placeOk(venue, text) {
  if (badText(text)) return false;
  const blob = ascii(text);
  let words = ascii(venue.title).split(/[^a-z0-9]+/).filter((w) => w && w.length >= 3 && !["the", "and", "ski", "beach", "resort"].includes(w));
  const phrases = [];
  while (words.length) {
    phrases.push(words.join(" "));
    if (words.length === 1) break;
    words = words.slice(0, -1);
  }
  const locWords = ascii(venue.location || "").split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
  for (const p of phrases) {
    if (p.length < 4 || !blob.includes(p)) continue;
    const wc = p.split(" ").length;
    if (wc >= 2 || p.length >= 6) return true;
    if (locWords.some((w) => blob.includes(w))) return true;
  }
  return false;
}
async function search(venue) {
  const q = `${venue.title} ${venue.location}`;
  const url = "https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch="
    + encodeURIComponent(q) + "&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=960";
  const json = await getJson(url);
  for (const page of Object.values(json.query?.pages || {})) {
    const info = page.imageinfo?.[0];
    if (!info || !/^image\/(jpeg|png)$/.test(info.mime || "")) continue;
    const title = (page.title || "").replace(/^File:/, "");
    const ext = info.extmetadata || {};
    const g = (k) => stripSafe(ext[k]?.value);
    const license = g("LicenseShortName");
    if (!licenseOk(license)) continue;
    const text = [title, g("ObjectName"), g("ImageDescription"), g("Categories")].join(" ");
    if (!placeOk(venue, text)) continue;
    return { title, url: info.thumburl || info.url, license, licenseUrl: g("LicenseUrl"), artist: g("Artist").slice(0, 180), description: g("ImageDescription").slice(0, 200) || title };
  }
  return null;
}
function stripSafe(s) { return strip(s); }

async function main() {
  const venues = readVenues();
  const byId = new Map(venues.map((v) => [v.id, v]));
  const manifest = JSON.parse(fs.readFileSync(OUT, "utf8"));
  const force = new Set(["borabora", "beach_maldives", "st-anton-am-arlberg", "meads-bay-anguilla", "boston-bay-jamaica", "pirates-bay-tobago", "mana-island-fiji-t12", "sugar-bowl"]);
  const targets = Object.entries(manifest.photos)
    .filter(([id, p]) => force.has(id) || p.decision === "unverified" || badText(`${p.description || ""} ${p.artist || ""}`))
    .map(([id]) => id);
  console.error("repairing", targets.length);
  let fixed = 0;
  for (const id of targets) {
    const v = byId.get(id);
    if (!v) continue;
    let hit = null;
    try { hit = await search(v); } catch (e) { console.error("search fail", id, e.message); }
    if (!hit) { console.error("STILL", id, v.title); continue; }
    const dest = path.join(CACHE, id + ".jpg");
    const raw = dest + ".src";
    try {
      try { fs.unlinkSync(dest); } catch {}
      await download(hit.url, raw);
      await ffmpeg(["-y", "-v", "error", "-i", raw, "-vf", "scale='min(640,iw)':-2", "-q:v", "5", dest]);
      fs.unlinkSync(raw);
    } catch (e) {
      console.error("download fail", id, e.message);
      continue;
    }
    const prev = manifest.photos[id] || {};
    manifest.photos[id] = {
      file: id + ".jpg",
      bytes: fs.statSync(dest).size,
      sourceUrl: hit.url,
      source: "Wikimedia Commons",
      artist: hit.artist,
      license: hit.license,
      licenseUrl: hit.licenseUrl,
      description: hit.description,
      venue: v.title,
      location: v.location,
      decision: prev.decision === "unverified" ? "replaced" : "replaced",
      reason: prev.decision === "unverified" ? "no verifiable photo in the catalog" : "wrong-place",
    };
    fixed++;
    console.error("fixed", id, "->", hit.description.slice(0, 80));
    await new Promise((r) => setTimeout(r, 200));
  }
  const photos = manifest.photos;
  const kept = Object.values(photos).filter((p) => p.decision === "kept").length;
  const replaced = Object.values(photos).filter((p) => p.decision === "replaced").length;
  const unverified = Object.values(photos).filter((p) => p.decision === "unverified").length;
  const bytes = Object.values(photos).reduce((n, p) => n + (p.bytes || 0), 0);
  manifest.kept = kept;
  manifest.replaced = replaced;
  manifest.unverified = unverified;
  manifest.megabytes = (bytes / 1048576).toFixed(2);
  fs.writeFileSync(OUT, JSON.stringify(manifest, null, 2));
  console.log(JSON.stringify({ fixed, kept, replaced, unverified, megabytes: manifest.megabytes }, null, 2));
}
main().catch((e) => { console.error(e); process.exit(1); });
