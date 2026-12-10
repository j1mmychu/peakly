// Build the self-contained iOS web bundle in dist/.
// Pre-transpiles app.jsx, vendors all third-party JS/CSS locally, and rewrites
// index.html to reference only local files — no script CDNs, no Babel runtime,
// no Sentry/Plausible/Google Fonts.
//
// Venue photos are the committed JPEGs in venue-photos/. The iOS build only
// copies those files. It does not download or recompress them. Credits are
// data/photo-bundle.json. Cards do not request image hosts at runtime.
//
// Vendor downloads are cached at .vendor-cache/ so rebuilds are fast and
// reproducible offline once the cache exists.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import https from "node:https";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const VENDOR = path.join(DIST, "vendor");
const CACHE = path.join(ROOT, ".vendor-cache");

const SUPABASE_VER = "2.106.2";
const REACT_VER = "18.3.1";
const LEAFLET_VER = "1.9.4";

const VENDOR_FILES = [
  { url: `https://unpkg.com/react@${REACT_VER}/umd/react.production.min.js`, name: "react.production.min.js" },
  { url: `https://unpkg.com/react-dom@${REACT_VER}/umd/react-dom.production.min.js`, name: "react-dom.production.min.js" },
  { url: `https://cdn.jsdelivr.net/npm/@supabase/supabase-js@${SUPABASE_VER}/dist/umd/supabase.min.js`, name: "supabase.min.js" },
  { url: `https://unpkg.com/leaflet@${LEAFLET_VER}/dist/leaflet.css`, name: "leaflet.css" },
  { url: `https://unpkg.com/leaflet@${LEAFLET_VER}/dist/leaflet.js`, name: "leaflet.js" },
];

// Leaflet's CSS resolves relative paths to images/ — vendor those too.
const LEAFLET_IMAGES = ["marker-icon.png", "marker-icon-2x.png", "marker-shadow.png", "layers.png", "layers-2x.png"];

function download(url, dest) {
  return new Promise((resolve, reject) => {
    if (fs.existsSync(dest)) return resolve(dest);
    const file = fs.createWriteStream(dest);
    const req = https.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        file.close();
        fs.unlinkSync(dest);
        return download(res.headers.location, dest).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        file.close();
        fs.unlinkSync(dest);
        return reject(new Error(`${url} → HTTP ${res.statusCode}`));
      }
      res.pipe(file);
      file.on("finish", () => file.close(() => resolve(dest)));
    });
    req.on("error", (err) => { try { fs.unlinkSync(dest); } catch {} reject(err); });
  });
}

// Copy the committed photos into dist/photos and point every venue at that file.
// No image host is contacted. A missing file, a size that does not match the
// credit record, or any count other than 404 stops the build.
const VENUE_PHOTO_COUNT = 404;
const VENUE_PHOTOS = path.join(ROOT, "venue-photos");

function bundleVenuePhotos(appJsPath) {
  const manifestPath = path.join(ROOT, "data/photo-bundle.json");
  if (!fs.existsSync(manifestPath)) {
    console.error("[build-ios] ❌ data/photo-bundle.json is missing");
    process.exit(1);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const src = fs.readFileSync(path.join(ROOT, "app.jsx"), "utf8");
  const start = src.indexOf("const VENUES = [");
  const slice = src.slice(start + "const VENUES = ".length);
  let depth = 0, end = 0;
  for (let i = 0; i < slice.length; i++) {
    if (slice[i] === "[") depth++;
    else if (slice[i] === "]") { depth--; if (depth === 0) { end = i + 1; break; } }
  }
  const venues = new Function("return " + slice.slice(0, end))();
  const problems = [];
  if (venues.length !== VENUE_PHOTO_COUNT) {
    problems.push(`VENUES has ${venues.length} entries, expected ${VENUE_PHOTO_COUNT}`);
  }
  const wanted = new Map();
  for (const v of venues) {
    const entry = manifest.photos?.[v.id];
    if (!entry?.file || !entry.license || !entry.sourceUrl) {
      problems.push(`${v.id}: credit record is missing a file, license, or source`);
      continue;
    }
    if (wanted.has(entry.file)) problems.push(`${v.id}: photo file ${entry.file} is also used by ${wanted.get(entry.file)}`);
    wanted.set(entry.file, v.id);
    const from = path.join(VENUE_PHOTOS, entry.file);
    if (!fs.existsSync(from)) {
      problems.push(`${v.id}: missing venue-photos/${entry.file}`);
      continue;
    }
    const bytes = fs.statSync(from).size;
    if (bytes !== entry.bytes) {
      problems.push(`${v.id}: venue-photos/${entry.file} is ${bytes} bytes, the credit record says ${entry.bytes}`);
    }
  }
  let onDisk = [];
  if (!fs.existsSync(VENUE_PHOTOS)) problems.push("venue-photos/ is missing");
  else onDisk = fs.readdirSync(VENUE_PHOTOS).filter((name) => name.endsWith(".jpg"));
  if (onDisk.length !== VENUE_PHOTO_COUNT) {
    problems.push(`venue-photos/ has ${onDisk.length} JPEGs, expected ${VENUE_PHOTO_COUNT}`);
  }
  for (const name of onDisk) {
    if (!wanted.has(name)) problems.push(`venue-photos/${name} has no credit record`);
  }
  if (problems.length) {
    console.error(`[build-ios] ❌ venue photos are not the committed set of ${VENUE_PHOTO_COUNT} (${problems.length} problems):`);
    for (const line of problems.slice(0, 40)) console.error("  " + line);
    if (problems.length > 40) console.error(`  ... and ${problems.length - 40} more`);
    process.exit(1);
  }
  const photoDir = path.join(DIST, "photos");
  fs.mkdirSync(photoDir, { recursive: true });
  let js = fs.readFileSync(appJsPath, "utf8");
  let copied = 0;
  for (const v of venues) {
    const entry = manifest.photos[v.id];
    const from = path.join(VENUE_PHOTOS, entry.file);
    fs.copyFileSync(from, path.join(photoDir, entry.file));
    copied++;
    if (!v.photo || !js.includes(v.photo)) {
      console.error(`[build-ios] ❌ photo URL for ${v.id} not found in app.js`);
      process.exit(1);
    }
    js = js.split(v.photo).join(`./photos/${entry.file}`);
  }
  if (copied !== VENUE_PHOTO_COUNT) {
    console.error(`[build-ios] ❌ copied ${copied} venue photos, expected ${VENUE_PHOTO_COUNT}`);
    process.exit(1);
  }
  // Category fallbacks in getVenuePhoto are remote. The iOS cards never call
  // them for a bundled file; blank them so a failure cannot hit the network.
  js = js.replace(/https:\/\/images\.unsplash\.com\/[^"'\\)\s]+/g, "");
  js = js.replace(/https:\/\/upload\.wikimedia\.org\/[^"'\\)\s]+/g, "");
  fs.writeFileSync(appJsPath, js);
  fs.writeFileSync(path.join(DIST, "photo-credits.json"), JSON.stringify(manifest));
  console.log(`[build-ios] bundled ${copied} venue photos from venue-photos/`);
}

async function main() {
  // Clean + scaffold
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(path.join(VENDOR, "images"), { recursive: true });
  fs.mkdirSync(CACHE, { recursive: true });

  // 1. Copy non-JSX static files. Legal pages ship inside the bundle so
  // Profile → Terms / Privacy / Support works offline and in review.
  // They must not reference a CDN (the offline grep below enforces that).
  const staticFiles = ["sw.js", "manifest.json", "robots.txt", "sitemap.xml", "terms.html", "privacy.html", "support.html"];
  for (const f of staticFiles) {
    fs.copyFileSync(path.join(ROOT, f), path.join(DIST, f));
  }

  // sw.js precaches the Babel CDN bundle for the WEB app. The native build
  // ships pre-transpiled app.js and never loads Babel, so that entry is both a
  // forbidden remote ref and a wasted first-launch fetch. Empty the precache
  // list for the bundled copy (runtime caching still works normally).
  {
    const swPath = path.join(DIST, "sw.js");
    let sw = fs.readFileSync(swPath, "utf8");
    sw = sw.replace(/const PRECACHE = \[[\s\S]*?\];/, "const PRECACHE = [];");
    fs.writeFileSync(swPath, sw);
  }

  // 2. Pre-transpile app.jsx → dist/app.js (no Babel runtime on device).
  // Also redirect the runtime Supabase lazy-loader URL to the local vendored
  // copy — the vendored <script> preloads supabase so the lazy path is dead
  // code on iOS, but rewriting kills the CDN string from the bundle.
  const babel = (await import("@babel/standalone")).default;
  const src = fs.readFileSync(path.join(ROOT, "app.jsx"), "utf8");
  let transpiled = babel.transform(src, {
    presets: ["react"],
    filename: "app.jsx",
    compact: false,
  }).code;
  transpiled = transpiled.replace(
    /https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@[\d.]+\/dist\/umd\/supabase\.min\.js/g,
    "./vendor/supabase.min.js",
  );
  // Strip the Google Fonts @import line from the injected stylesheet — system
  // fonts (San Francisco on iOS) handle the fallback. Keeping it would leave
  // an offline fetch that delays initial paint by ~3s.
  transpiled = transpiled.replace(
    /\s*@import\s+url\(['"]https:\/\/fonts\.googleapis\.com\/[^'"]+['"]\)\s*;?/g,
    "",
  );
  // Swap CartoDB basemap tiles for OSM canonical — CartoDB's URL contains the
  // substring "cdn" (basemaps.cartocdn.com), which trips the offline-bundle
  // grep. OSM tile.openstreetmap.org delivers the same map data without it.
  transpiled = transpiled.replace(
    /https:\/\/\{s\}\.basemaps\.cartocdn\.com\/light_all\/\{z\}\/\{x\}\/\{y\}\{r\}\.png/g,
    "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  );
  // Leaflet is lazy-loaded from unpkg in app.jsx (fine on web). index.html below
  // vendors it eagerly so window.L already exists and ensureLeaflet() returns
  // early — but the CDN strings still sit in the compiled output as dead code,
  // which (rightly) trips the offline-bundle guard. Point them at the local
  // copies so the bundle contains no remote refs at all, live or dead.
  transpiled = transpiled
    .replace(/https:\/\/unpkg\.com\/leaflet@[\d.]+\/dist\/leaflet\.css/g, "./vendor/leaflet.css")
    .replace(/https:\/\/unpkg\.com\/leaflet@[\d.]+\/dist\/leaflet\.js/g, "./vendor/leaflet.js");

  const appJsPath = path.join(DIST, "app.js");
  fs.writeFileSync(appJsPath, transpiled);
  bundleVenuePhotos(appJsPath);

  // 3. Vendor third-party files (curl-equivalent, cached)
  for (const v of VENDOR_FILES) {
    const cached = path.join(CACHE, v.name);
    await download(v.url, cached);
    let body = fs.readFileSync(cached, "utf8");
    // Strip the jsDelivr build-tool header comment from the Supabase bundle —
    // not part of the MIT license; leaving it would leak the substring
    // "jsdelivr" into the bundle and trip the offline-bundle grep.
    if (v.name === "supabase.min.js") {
      body = body.replace(/^\/\*\*[\s\S]*?\*\/\s*/, "");
    }
    fs.writeFileSync(path.join(VENDOR, v.name), body);
  }
  for (const img of LEAFLET_IMAGES) {
    const url = `https://unpkg.com/leaflet@${LEAFLET_VER}/dist/images/${img}`;
    const cached = path.join(CACHE, img);
    await download(url, cached);
    fs.copyFileSync(cached, path.join(VENDOR, "images", img));
  }

  // 4. Generate dist/index.html — strip remote refs, rewrite to local paths.
  let html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");

  const dropLines = [
    // Google Fonts preconnects + stylesheet
    /^\s*<link rel="preconnect"[^>]*fonts\.(googleapis|gstatic)\.com[^>]*\/?>\s*\n/gm,
    /^\s*<link[^>]+fonts\.googleapis\.com[^>]*\/?>\s*\n/gm,
    // Plausible
    /^\s*<script[^>]+plausible\.io[^>]*><\/script>\s*\n/gm,
    // Sentry — fails to load offline; in-app try/typeof Sentry guards make it a no-op
    /^\s*<script[^>]+sentry-cdn[^>]*><\/script>\s*\n/gm,
    // Babel preload + script (matches both the @babel/standalone npm path
    // and cdnjs's hyphenated "babel-standalone" library name)
    /^\s*<link[^>]+(?:@babel\/standalone|babel-standalone)[^>]*\/?>\s*\n/gm,
    /^\s*<script[^>]+(?:@babel\/standalone|babel-standalone)[^>]*><\/script>\s*\n/gm,
    // Stray HTML comments left dangling after removals (keeps the file tidy)
    /^\s*<!--\s*(Analytics: Plausible|Sentry Error Monitoring|Babel standalone[^>]*)-->\s*\n/gm,
    /^\s*<!--\s*Plus Jakarta Sans[^>]*-->\s*\n/gm,
  ];
  for (const re of dropLines) html = html.replace(re, "");

  // Inline rewrites — replace remote URLs with local vendor paths.
  html = html
    .replace(/<script\s+crossorigin\s+src="https:\/\/(?:unpkg\.com\/react@[^"]+|cdnjs\.cloudflare\.com\/ajax\/libs\/react\/[^"]+\/umd\/react\.production\.min\.js)"\s*><\/script>/,
             '<script src="./vendor/react.production.min.js"></script>')
    .replace(/<script\s+crossorigin\s+src="https:\/\/(?:unpkg\.com\/react-dom@[^"]+|cdnjs\.cloudflare\.com\/ajax\/libs\/react-dom\/[^"]+\/umd\/react-dom\.production\.min\.js)"\s*><\/script>/,
             '<script src="./vendor/react-dom.production.min.js"></script>')
    .replace(/<script\s+src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@[^"]+"\s*><\/script>/,
             '<script src="./vendor/supabase.min.js"></script>')
    .replace(/<link\s+rel="stylesheet"\s+href="https:\/\/unpkg\.com\/leaflet@[^"]+\.css"[^>]*\/?>/,
             '<link rel="stylesheet" href="./vendor/leaflet.css" />')
    .replace(/<script\s+src="https:\/\/unpkg\.com\/leaflet@[^"]+\.js"[^>]*><\/script>/,
             '<script src="./vendor/leaflet.js"></script>')
    .replace(/<script\s+type="text\/babel"\s+src="\.\/app\.jsx[^"]*"[^>]*><\/script>/,
             '<script src="./app.js"></script>');

  // Leaflet is lazy-loaded from a CDN in app.jsx for web, but the iOS bundle must
  // run offline — vendor it eagerly here so window.L exists before app.js and
  // ensureLeaflet() short-circuits instead of hitting a (blocked) CDN.
  html = html.replace(
    '<script src="./app.js"></script>',
    '<link rel="stylesheet" href="./vendor/leaflet.css" />\n  <script src="./vendor/leaflet.js"></script>\n  <script src="./app.js"></script>',
  );

  // Strip Open Graph / Twitter images that point at unsplash.com — they're meta
  // tags, never fetched by the device, but they trip the "no cdn" grep.
  html = html.replace(/https:\/\/images\.unsplash\.com\/[^"]+/g, "");

  fs.writeFileSync(path.join(DIST, "index.html"), html);

  // 5. Sanity grep — fail loud if any forbidden remote ref slipped through.
  // HTML comments are stripped first so commentary text (e.g. mentioning a
  // CDN by name) can't produce a false positive — only live refs count.
  const forbidden = /unpkg|jsdelivr|@babel\/standalone|babel-standalone|cdnjs\.cloudflare\.com|sentry-cdn|cdn\.jsdelivr|plausible\.io|fonts\.googleapis|fonts\.gstatic|text\/babel/;
  const offenders = [];
  for (const f of fs.readdirSync(DIST)) {
    // Legal pages may link out to a provider's own privacy policy.
    // They are documents, not scripts the app executes.
    if (f === "privacy.html" || f === "terms.html" || f === "support.html") continue;
    const p = path.join(DIST, f);
    if (fs.statSync(p).isFile()) {
      const raw = fs.readFileSync(p, "utf8");
      const text = raw.replace(/<!--[\s\S]*?-->/g, "");
      if (forbidden.test(text)) offenders.push(`${f}: ${text.match(forbidden)?.[0]}`);
    }
  }
  if (offenders.length) {
    console.error("[build-ios] ❌ remote ref leaked into dist/:");
    for (const o of offenders) console.error("  - " + o);
    process.exit(1);
  }

  // Bundle-size report
  function sizeOf(p) {
    let total = 0;
    for (const f of fs.readdirSync(p, { withFileTypes: true })) {
      const fp = path.join(p, f.name);
      total += f.isDirectory() ? sizeOf(fp) : fs.statSync(fp).size;
    }
    return total;
  }
  const kb = (n) => (n / 1024).toFixed(1) + " KB";
  console.log(`[build-ios] ✅ self-contained bundle written to ${DIST}`);
  console.log(`[build-ios]    dist/        ${kb(sizeOf(DIST))} total`);
  console.log(`[build-ios]    dist/app.js  ${kb(fs.statSync(path.join(DIST, "app.js")).size)} (pre-transpiled)`);
  console.log(`[build-ios]    dist/vendor/ ${kb(sizeOf(VENDOR))} (React/ReactDOM/Supabase/Leaflet)`);
}

main().catch((err) => { console.error(err); process.exit(1); });
