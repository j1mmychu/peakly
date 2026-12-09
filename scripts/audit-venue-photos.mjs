// Score every venue photo against source metadata.
// Wikimedia: file title, description, categories, artist, license.
// Unsplash: photographer/description/title stored in data/photo-candidates.json
// (the curation file written by photos-fetch.mjs). Photos with no metadata
// match are listed for replacement.
//
//   node scripts/audit-venue-photos.mjs
// Writes data/photo-audit.json

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const UA = "PeaklyPhotoAudit/1.0 (venue photo check; https://github.com/j1mmychu/peakly)";
const STOP = new Set(`the a an of and ski beach resort mountain mount mt lake island bay park national
  club hotel village area peninsula coast shore sand sea ocean sunset sunrise people person photo image
  jpg jpeg file commons united states usa kingdom france italy spain greece mexico thailand japan
  canada australia new zealand caribbean pacific atlantic`.split(/\s+/));

function readVenues() {
  const src = fs.readFileSync(path.join(ROOT, "app.jsx"), "utf8");
  const start = src.indexOf("const VENUES = [");
  if (start < 0) throw new Error("VENUES not found");
  const slice = src.slice(start + "const VENUES = ".length);
  let depth = 0, end = 0;
  for (let i = 0; i < slice.length; i++) {
    if (slice[i] === "[") depth++;
    else if (slice[i] === "]") { depth--; if (depth === 0) { end = i + 1; break; } }
  }
  return new Function("return " + slice.slice(0, end))();
}

function ascii(s) {
  return (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
function tokens(s) {
  return [...new Set(ascii(s).replace(/[^a-z0-9]+/g, " ").split(" ").filter(w => w.length >= 4 && !STOP.has(w)))];
}
function stripHtml(s) {
  return (s || "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/\s+/g, " ").trim();
}
function unsplashKey(url) {
  const m = String(url || "").match(/photo-([A-Za-z0-9_-]+)/);
  return m ? m[1] : null;
}
function wikiFile(url) {
  const parts = new URL(url).pathname.split("/").filter(Boolean).map(decodeURIComponent);
  const last = parts[parts.length - 1];
  if (/^\d+px-/.test(last)) return parts[parts.length - 2];
  return last;
}

function loadUnsplashIndex() {
  const file = path.join(ROOT, "data/photo-candidates.json");
  const index = new Map();
  if (!fs.existsSync(file)) return index;
  const cand = JSON.parse(fs.readFileSync(file, "utf8"));
  const add = (url, meta) => {
    const k = unsplashKey(url);
    if (k && meta) index.set(k, meta);
  };
  for (const c of Object.values(cand)) {
    if (c.pick) add(c.pick.url, c.pick);
    for (const a of c.alternates || []) add(a.url, a);
  }
  return index;
}

async function wikiMeta(filenames) {
  const out = new Map();
  for (let i = 0; i < filenames.length; i += 40) {
    const batch = filenames.slice(i, i + 40);
    const titles = batch.map(f => "File:" + f).join("|");
    const url = "https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=extmetadata&titles="
      + encodeURIComponent(titles);
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
    if (!res.ok) throw new Error("commons " + res.status);
    const json = await res.json();
    for (const page of Object.values(json.query?.pages || {})) {
      const title = (page.title || "").replace(/^File:/, "");
      if (page.missing != null) continue;
      const ext = page.imageinfo?.[0]?.extmetadata || {};
      const get = (k) => stripHtml(ext[k]?.value);
      const record = {
        title,
        objectName: get("ObjectName"),
        description: get("ImageDescription").slice(0, 400),
        categories: get("Categories").slice(0, 500),
        artist: get("Artist").slice(0, 200),
        license: get("LicenseShortName"),
        licenseUrl: get("LicenseUrl"),
        credit: get("Credit").slice(0, 200),
      };
      out.set(title, record);
      out.set(title.replace(/ /g, "_"), record);
      out.set(title.replace(/_/g, " "), record);
    }
    process.stderr.write(`wiki ${Math.min(i + 40, filenames.length)}/${filenames.length}\n`);
    await new Promise(r => setTimeout(r, 200));
  }
  return out;
}

function judge(venue, text) {
  const titleToks = tokens(venue.title);
  const locToks = tokens((venue.location || "").split(",")[0]);
  const blob = ascii(text);
  const hitTitle = titleToks.filter(t => blob.includes(t));
  const hitLoc = locToks.filter(t => blob.includes(t));
  let verdict = "generic";
  if (hitTitle.length >= 1) verdict = "match";
  else if (hitTitle.length === 0 && titleToks.length === 0 && hitLoc.length) verdict = "match";
  else if (hitLoc.length && titleToks.length <= 1) verdict = "weak";
  return { verdict, hitTitle, hitLoc, titleToks, locToks };
}

async function main() {
  const venues = readVenues();
  const unsplash = loadUnsplashIndex();
  const wikiNames = [...new Set(venues.filter(v => v.photo?.includes("wikimedia.org")).map(v => wikiFile(v.photo)))];
  const wiki = await wikiMeta(wikiNames);
  const rows = [];
  for (const v of venues) {
    let meta = null;
    let text = "";
    let source = "";
    if (v.photo?.includes("unsplash.com")) {
      source = "Unsplash";
      const rec = unsplash.get(unsplashKey(v.photo));
      meta = rec ? {
        description: rec.description || "",
        photographer: rec.photographer || "",
        photographerUrl: rec.photographerUrl || rec.link || "",
        unsplashId: rec.unsplashId || "",
        link: rec.link || "",
      } : null;
      text = [meta?.description, meta?.unsplashId].filter(Boolean).join(" ");
    } else if (v.photo?.includes("wikimedia.org")) {
      source = "Wikimedia";
      const file = wikiFile(v.photo);
      meta = wiki.get(file) || null;
      text = [file, meta?.objectName, meta?.description, meta?.categories].filter(Boolean).join(" ");
    }
    const j = judge(v, text);
    rows.push({
      id: v.id,
      title: v.title,
      location: v.location,
      category: v.category,
      source,
      photo: v.photo,
      verdict: meta ? j.verdict : "no-metadata",
      hitTitle: j.hitTitle,
      hitLoc: j.hitLoc,
      titleToks: j.titleToks,
      license: meta?.license || (source === "Unsplash" ? "Unsplash License" : ""),
      artist: meta?.artist || meta?.photographer || "",
      photographerUrl: meta?.photographerUrl || "",
      link: meta?.link || "",
      description: (meta?.description || meta?.objectName || "").slice(0, 180),
      file: meta?.title || "",
    });
  }
  const counts = {};
  for (const r of rows) counts[r.verdict] = (counts[r.verdict] || 0) + 1;
  const out = { counts, rows };
  fs.writeFileSync(path.join(ROOT, "data/photo-audit.json"), JSON.stringify(out, null, 2));
  console.log(counts);
  console.log("--- not a clear match ---");
  for (const r of rows.filter(r => r.verdict !== "match")) {
    console.log(`${r.verdict}\t${r.id}\t${r.title}\t${r.file || r.description || r.photo.slice(0, 70)}`);
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
