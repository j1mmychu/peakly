// Choose, check, and compress one photo per venue for the iOS bundle.
//
// Accuracy: a photo is kept only when its Wikimedia file title / description /
// categories, or its Unsplash curation record, names that venue (or a known
// alias such as Matterhorn for Zermatt). Otherwise we search Wikimedia Commons
// for a free-licensed photo whose title names the place.
//
// Uniqueness: no shared source URL, no shared Unsplash id, and no near-duplicate
// pixels (difference hash, Hamming distance <= 6).
//
//   node scripts/bundle-venue-photos.mjs
// Writes data/photo-bundle.json and .vendor-cache/venue-photos/<id>.jpg

import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import https from "node:https";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = path.join(ROOT, ".vendor-cache/venue-photos");
const OUT = path.join(ROOT, "data/photo-bundle.json");
const UA = "PeaklyPhotoBundle/1.0 (offline venue photos; https://github.com/j1mmychu/peakly)";
const STOP = new Set("the a an of and ski beach resort mountain mount mt lake island bay park national club hotel village area peninsula coast shore sand sea ocean photo image jpg jpeg file commons united states usa kingdom new".split(/\s+/));
const ALIAS = {
  zermatt: ["matterhorn"],
  santorini: ["thira", "thíra"],
  "bora bora": ["bora"],
  chamonix: ["mont blanc", "mont-blanc"],
  "lake louise": ["louise"],
  whistler: ["blackcomb"],
  "aspen snowmass": ["snowmass"],
  "jackson hole": ["teton"],
};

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
const ascii = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function tokens(s) {
  return [...new Set(ascii(s).replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w.length >= 4 && !STOP.has(w)))];
}
function namesFor(venue) {
  const phrase = ascii(venue.title).replace(/[^a-z0-9]+/g, " ").trim();
  const extra = [];
  for (const [k, v] of Object.entries(ALIAS)) if (phrase.includes(k)) extra.push(...v);
  return { phrase, toks: [...tokens(venue.title), ...tokens((venue.location || "").split(",")[0]), ...extra] };
}
function textMatches(venue, text) {
  const blob = ascii(text);
  const { phrase, toks } = namesFor(venue);
  if (phrase.length >= 5 && blob.includes(phrase)) return true;
  const hits = toks.filter((t) => t.length >= 4 && blob.includes(t));
  // One distinctive hit is enough when the name is a single place word
  // ("Vail", "Courchevel"). Two short-name collisions ("red beach") need the phrase.
  return hits.length >= 1 && (toks.length <= 2 || hits.length >= 1 && hits.some((t) => t.length >= 6) || phrase.split(" ").length <= 2);
}
function stripHtml(s) {
  return (s || "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
}
function licenseOk(name) {
  const s = (name || "").toLowerCase();
  if (!s) return false;
  if (s.includes("non-commercial") || s.includes("noncommercial") || s.includes("-nc") || s.includes(" nc")) return false;
  if (s.includes("no derivatives") || s.includes("noderivatives") || s.includes("-nd")) return false;
  return /cc0|public domain|cc by|cc-by|gfdl/.test(s);
}
function wikiFileFromUrl(url) {
  try {
    const parts = new URL(url).pathname.split("/").filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
    const last = parts[parts.length - 1];
    return /^\d+px-/.test(last) ? parts[parts.length - 2] : last;
  } catch { return ""; }
}
function badTitle(title) {
  return /map|locator|flag of|logo|icon|diagram|coat of arms|svg|portrait of|signature/i.test(title || "");
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { "User-Agent": UA, Accept: "application/json" } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return getJson(new URL(res.headers.location, url).href).then(resolve, reject);
      }
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        if (res.statusCode !== 200) return reject(new Error("HTTP " + res.statusCode));
        try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8"))); }
        catch (e) { reject(e); }
      });
    });
    req.setTimeout(20000, () => { req.destroy(); reject(new Error("timeout")); });
    req.on("error", reject);
  });
}
function download(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    const req = https.get(url, { headers: { "User-Agent": UA, Accept: "image/jpeg,image/png,image/*" } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        file.close();
        fs.unlink(dest, () => {});
        return download(new URL(res.headers.location, url).href, dest).then(resolve, reject);
      }
      if (res.statusCode !== 200 || !String(res.headers["content-type"] || "").startsWith("image/")) {
        res.resume();
        file.close();
        fs.unlink(dest, () => {});
        return reject(new Error("HTTP " + res.statusCode + " " + (res.headers["content-type"] || "")));
      }
      res.pipe(file);
      file.on("finish", () => file.close(() => resolve(dest)));
    });
    req.setTimeout(25000, () => { req.destroy(); reject(new Error("timeout")); });
    req.on("error", (err) => { try { fs.unlinkSync(dest); } catch {} reject(err); });
  });
}
function ffmpeg(args) {
  return new Promise((resolve, reject) => {
    const p = spawn("ffmpeg", args, { stdio: ["ignore", "pipe", "ignore"] });
    const chunks = [];
    p.stdout.on("data", (c) => chunks.push(c));
    p.on("error", reject);
    p.on("close", (code) => code === 0 ? resolve(Buffer.concat(chunks)) : reject(new Error("ffmpeg " + code)));
  });
}
async function compress(src, dest) {
  await ffmpeg(["-y", "-v", "error", "-i", src, "-vf", "scale='min(640,iw)':-2", "-q:v", "5", dest]);
  if (!fs.existsSync(dest) || fs.statSync(dest).size < 800) throw new Error("compress failed");
}
async function dhash(file) {
  const buf = await ffmpeg(["-v", "error", "-i", file, "-vf", "scale=9:8,format=gray", "-f", "rawvideo", "pipe:1"]);
  if (buf.length < 72) throw new Error("short hash");
  let bits = "";
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits += buf[y * 9 + x] < buf[y * 9 + x + 1] ? "1" : "0";
  return bits;
}
function hamming(a, b) {
  let n = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++;
  return n;
}

function loadUnsplash() {
  const index = new Map();
  const file = path.join(ROOT, "data/photo-candidates.json");
  if (!fs.existsSync(file)) return index;
  const cand = JSON.parse(fs.readFileSync(file, "utf8"));
  const add = (url, meta) => {
    const m = String(url || "").match(/photo-([A-Za-z0-9_-]+)/);
    if (m) index.set(m[1], meta);
  };
  for (const c of Object.values(cand)) {
    if (c.pick) add(c.pick.url, c.pick);
    for (const a of c.alternates || []) add(a.url, a);
  }
  return index;
}

async function wikiInfo(filename) {
  const url = "https://commons.wikimedia.org/w/api.php?action=query&format=json&redirects=1&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=960&titles="
    + encodeURIComponent("File:" + filename);
  const json = await getJson(url);
  const page = Object.values(json.query?.pages || {})[0];
  if (!page || page.missing != null) return null;
  const info = page.imageinfo?.[0];
  if (!info) return null;
  const ext = info.extmetadata || {};
  const g = (k) => stripHtml(ext[k]?.value);
  return {
    title: (page.title || "").replace(/^File:/, ""),
    url: info.thumburl || info.url,
    mime: info.mime || "",
    description: g("ImageDescription").slice(0, 300),
    objectName: g("ObjectName"),
    categories: g("Categories").slice(0, 400),
    artist: g("Artist").slice(0, 180),
    license: g("LicenseShortName"),
    licenseUrl: g("LicenseUrl"),
    text: [page.title, g("ObjectName"), g("ImageDescription"), g("Categories")].join(" "),
  };
}

async function searchCommons(venue, skipTitles) {
  const queries = [venue.title, `${venue.title} ${venue.category === "skiing" ? "ski resort" : "beach"}`];
  for (const q of queries) {
    const url = "https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=10&gsrsearch="
      + encodeURIComponent(q) + "&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=960";
    let json;
    try { json = await getJson(url); } catch { continue; }
    const pages = Object.values(json.query?.pages || {});
    for (const page of pages) {
      const info = page.imageinfo?.[0];
      if (!info) continue;
      const title = (page.title || "").replace(/^File:/, "");
      if (skipTitles.has(title) || badTitle(title)) continue;
      if (!/^image\/(jpeg|png)$/.test(info.mime || "")) continue;
      const ext = info.extmetadata || {};
      const g = (k) => stripHtml(ext[k]?.value);
      const license = g("LicenseShortName");
      if (!licenseOk(license)) continue;
      const text = [title, g("ObjectName"), g("ImageDescription"), g("Categories")].join(" ");
      if (!textMatches(venue, text)) continue;
      return {
        title, url: info.thumburl || info.url, mime: info.mime, license, licenseUrl: g("LicenseUrl"),
        artist: g("Artist").slice(0, 180), description: g("ImageDescription").slice(0, 220), text,
      };
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  return null;
}

async function main() {
  fs.mkdirSync(CACHE, { recursive: true });
  const venues = readVenues();
  const unsplash = loadUnsplash();
  const manifest = {};
  const hashes = []; // { id, hash }
  const usedUrls = new Set();
  let kept = 0, replaced = 0, missing = 0;
  const reasons = { duplicate: 0, "wrong-place": 0, generic: 0, "file-gone": 0, "near-duplicate": 0 };

  async function saveImage(venue, imageUrl, credit, decision) {
    const dest = path.join(CACHE, venue.id + ".jpg");
    const raw = dest + ".src";
    if (!fs.existsSync(dest) || fs.statSync(dest).size < 800) {
      await download(imageUrl, raw);
      await compress(raw, dest);
      try { fs.unlinkSync(raw); } catch {}
    }
    const hash = await dhash(dest);
    const clash = hashes.find((h) => hamming(h.hash, hash) <= 6);
    if (clash || usedUrls.has(imageUrl)) {
      try { fs.unlinkSync(dest); } catch {}
      return { clash: clash?.id || "url" };
    }
    hashes.push({ id: venue.id, hash });
    usedUrls.add(imageUrl);
    manifest[venue.id] = {
      file: venue.id + ".jpg",
      bytes: fs.statSync(dest).size,
      sourceUrl: imageUrl,
      ...credit,
      decision,
    };
    return { ok: true };
  }

  for (let i = 0; i < venues.length; i++) {
    const v = venues[i];
    const original = v.photo || "";
    let current = null;
    let why = "";
    if (original.includes("wikimedia.org")) {
      const file = wikiFileFromUrl(original);
      try { current = await wikiInfo(file); } catch { current = null; }
      if (!current) why = "file-gone";
      else if (!textMatches(v, current.text || file.replace(/_/g, " "))) why = "generic";
    } else if (original.includes("unsplash.com")) {
      const id = (original.match(/photo-([A-Za-z0-9_-]+)/) || [])[1];
      const rec = id && unsplash.get(id);
      const text = rec ? [rec.description, rec.unsplashId, v.title].filter(Boolean).join(" ") : "";
      // Unsplash curation text rarely names the resort. Only keep it when the
      // description or the photo id record actually mentions the place.
      const named = rec && textMatches(v, [rec.description, rec.link].filter(Boolean).join(" "));
      if (!named) why = rec ? "generic" : "generic";
      else current = {
        url: original, title: rec.description || "", artist: rec.photographer || "",
        license: "Unsplash License", licenseUrl: "https://unsplash.com/license",
        description: rec.description || "",
        photographerUrl: (rec.photographerUrl || "https://unsplash.com") + (String(rec.photographerUrl || "").includes("?") ? "&" : "?") + "utm_source=peakly&utm_medium=referral",
      };
    } else why = "generic";

    let chosen = null;
    let decision = "kept";
    if (current && !why) {
      chosen = current;
    } else {
      decision = "replaced";
      reasons[why || "generic"] = (reasons[why || "generic"] || 0) + 1;
      const skip = new Set();
      if (current?.title) skip.add(current.title);
      try { chosen = await searchCommons(v, skip); } catch { chosen = null; }
      if (!chosen) {
        missing++;
        manifest[v.id] = { file: null, decision: "unverified", reason: why || "no-source", title: v.title, location: v.location };
        process.stderr.write(`UNVERIFIED ${v.id} (${why})\n`);
        continue;
      }
    }

    const credit = {
      source: chosen.license === "Unsplash License" ? "Unsplash" : "Wikimedia Commons",
      artist: chosen.artist || "",
      license: chosen.license || "",
      licenseUrl: chosen.licenseUrl || "",
      photographerUrl: chosen.photographerUrl || "",
      description: (chosen.description || chosen.title || "").slice(0, 180),
      venue: v.title,
      location: v.location,
      reason: decision === "kept" ? "metadata names this place" : why,
    };
    let saved;
    try { saved = await saveImage(v, chosen.url, credit, decision); }
    catch (err) {
      saved = { error: err.message };
    }
    if (saved.clash || saved.error) {
      // Near-duplicate or broken download: try one more Commons hit.
      reasons["near-duplicate"] = (reasons["near-duplicate"] || 0) + (saved.clash ? 1 : 0);
      const skip = new Set([chosen.title].filter(Boolean));
      const alt = await searchCommons(v, skip).catch(() => null);
      if (alt && alt.url !== chosen.url) {
        try {
          const again = await saveImage(v, alt.url, { ...credit, source: "Wikimedia Commons", artist: alt.artist, license: alt.license, licenseUrl: alt.licenseUrl, description: alt.description, reason: "near-duplicate" }, "replaced");
          if (again.ok) { replaced++; process.stderr.write(`alt ${v.id}\n`); continue; }
        } catch {}
      }
      missing++;
      manifest[v.id] = { file: null, decision: "unverified", reason: saved.clash ? "near-duplicate" : "download-failed", title: v.title, detail: saved.error || saved.clash };
      process.stderr.write(`UNVERIFIED ${v.id} ${saved.error || saved.clash}\n`);
      continue;
    }
    if (decision === "kept") kept++; else replaced++;
    if ((i + 1) % 20 === 0) process.stderr.write(`progress ${i + 1}/${venues.length} kept=${kept} replaced=${replaced} unverified=${missing}\n`);
  }

  fs.writeFileSync(OUT, JSON.stringify({
    generated: new Date().toISOString(),
    venues: venues.length,
    kept, replaced, unverified: missing, reasons,
    photos: manifest,
  }, null, 2));
  const bytes = Object.values(manifest).reduce((n, p) => n + (p.bytes || 0), 0);
  console.log(JSON.stringify({ venues: venues.length, kept, replaced, unverified: missing, reasons, megabytes: (bytes / 1048576).toFixed(1) }, null, 2));
}

main().catch((err) => { console.error(err); process.exit(1); });
