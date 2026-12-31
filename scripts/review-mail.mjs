#!/usr/bin/env node
// Disposable inbox + optional Supabase admin magic-link helper for the
// App Review recording workflow. Never prints tokens or full magic links.
//
//   node scripts/review-mail.mjs create
//   node scripts/review-mail.mjs wait <state.json>
//   node scripts/review-mail.mjs generate <email>
//
// generate uses SUPABASE_SERVICE_ROLE_KEY when present. create/wait use a
// public mail-testing inbox so the workflow can open the real email link.

import fs from "node:fs";

const SUPABASE_URL = "https://wsoqcfwkvvemtlddcgfc.supabase.co";
const STATE_PATH_DEFAULT = "/tmp/peakly-review-mail.json";

function redact(url) {
  try {
    const u = new URL(url);
    return `${u.origin}${u.pathname}?…`;
  } catch {
    return "(link)";
  }
}

function cookieHeader(jar) {
  return Object.entries(jar || {}).map(([k, v]) => `${k}=${v}`).join("; ");
}

function absorbCookies(jar, res) {
  const raw = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  for (const line of raw) {
    const pair = line.split(";")[0];
    const eq = pair.indexOf("=");
    if (eq > 0) jar[pair.slice(0, eq).trim()] = pair.slice(eq + 1).trim();
  }
  return jar;
}

async function jsonFetch(url, opts = {}, jar = null) {
  const headers = { ...(opts.headers || {}) };
  if (jar && Object.keys(jar).length) headers.cookie = cookieHeader(jar);
  const res = await fetch(url, { ...opts, headers });
  if (jar) absorbCookies(jar, res);
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = { raw: text.slice(0, 200) }; }
  if (!res.ok) {
    const err = new Error(`${opts.method || "GET"} ${url} → HTTP ${res.status}`);
    err.body = body;
    throw err;
  }
  return body;
}

function extractLinks(text) {
  const found = new Set();
  const re = /https?:\/\/[^\s"'<>]+/g;
  let m;
  while ((m = re.exec(String(text || "")))) {
    let href = m[0].replace(/&amp;/g, "&").replace(/[),.;]+$/, "");
    found.add(href);
  }
  return [...found];
}

function pickVerifyLink(links) {
  return links.find((u) => u.includes("/auth/v1/verify"))
    || links.find((u) => u.includes("supabase.co/auth"))
    || null;
}

async function createTempMailIo() {
  const created = await jsonFetch("https://api.internal.temp-mail.io/api/v3/email/new", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ min_name_length: 10, max_name_length: 12 }),
  });
  if (!created?.email || !created?.token) throw new Error("temp-mail.io did not return an inbox");
  return { provider: "temp-mail.io", email: created.email, token: created.token };
}

async function pollTempMailIo(state) {
  const messages = await jsonFetch(
    `https://api.internal.temp-mail.io/api/v3/email/${encodeURIComponent(state.email)}/messages`,
    { headers: { Authorization: `Bearer ${state.token}` } },
  );
  const list = Array.isArray(messages) ? messages : [];
  for (const msg of list) {
    const blob = `${msg.subject || ""}\n${msg.body_text || ""}\n${msg.body_html || ""}`;
    if (!/supabase|confirm|magic|sign/i.test(blob)) continue;
    const link = pickVerifyLink(extractLinks(blob));
    if (link) return link;
  }
  return null;
}

async function createGuerrilla() {
  const jar = {};
  const created = await jsonFetch("https://api.guerrillamail.com/ajax.php?f=get_email_address&lang=en", {}, jar);
  if (!created?.email_addr || !created?.sid_token) throw new Error("guerrillamail did not return an inbox");
  return {
    provider: "guerrillamail",
    email: created.email_addr,
    sid: created.sid_token,
    cookies: jar,
  };
}

async function pollGuerrilla(state) {
  const jar = state.cookies || {};
  const data = await jsonFetch(
    `https://api.guerrillamail.com/ajax.php?f=check_email&seq=0&sid_token=${encodeURIComponent(state.sid)}`,
    {},
    jar,
  );
  state.cookies = jar;
  const subjects = (data?.list || []).map((m) => m.mail_subject || "").filter(Boolean);
  if (subjects.length) console.error(`guerrilla subjects: ${subjects.join(" | ")}`);
  for (const msg of data?.list || []) {
    if (!msg.mail_id || Number(msg.mail_id) < 2) continue;
    const full = await jsonFetch(
      `https://api.guerrillamail.com/ajax.php?f=fetch_email&email_id=${encodeURIComponent(msg.mail_id)}&sid_token=${encodeURIComponent(state.sid)}`,
      {},
      jar,
    );
    const blob = `${full.mail_subject || ""}\n${full.mail_body || ""}\n${full.mail_excerpt || ""}`;
    const link = pickVerifyLink(extractLinks(blob));
    if (link) return link;
  }
  return null;
}

async function sendOtp(email) {
  const anon = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Indzb3FjZndrdnZlbXRsZGRjZ2ZjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc5Mjk3ODQsImV4cCI6MjA5MzUwNTc4NH0.cgmOuuuYOTSmvHThPH3V6veSUn3u64kEFphgSrbYlVA";
  const res = await fetch(`${SUPABASE_URL}/auth/v1/otp`, {
    method: "POST",
    headers: {
      apikey: anon,
      Authorization: `Bearer ${anon}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email,
      create_user: true,
      email_redirect_to: "https://j1mmychu.github.io/peakly/",
    }),
  });
  console.error(`host otp fallback → HTTP ${res.status}`);
}

async function createInbox() {
  const errors = [];
  // Guerrilla is first: temp-mail.io has been returning HTTP 400 on poll
  // even for addresses it just issued.
  for (const factory of [createGuerrilla, createTempMailIo]) {
    try {
      return await factory();
    } catch (e) {
      errors.push(String(e.message || e));
    }
  }
  throw new Error(`No mail-testing inbox available: ${errors.join(" | ")}`);
}

async function pollInbox(state) {
  const attempts = [];
  if (state.provider === "guerrillamail" || state.sid) attempts.push(() => pollGuerrilla(state));
  if (state.provider === "temp-mail.io" || state.token) attempts.push(() => pollTempMailIo(state));
  if (!attempts.length) throw new Error(`Unknown mail provider ${state.provider}`);
  let lastErr = null;
  for (const attempt of attempts) {
    try {
      const link = await attempt();
      if (link) return link;
    } catch (e) {
      lastErr = e;
    }
  }
  if (lastErr) throw lastErr;
  return null;
}

async function generateLink(email) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  const body = await jsonFetch(`${SUPABASE_URL}/auth/v1/admin/generate_link`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      type: "magiclink",
      email,
      options: { redirect_to: "https://j1mmychu.github.io/peakly/" },
    }),
  });
  const link = body?.action_link || body?.properties?.action_link;
  if (!link) throw new Error("generate_link returned no action_link");
  return link;
}

async function waitForLink(state, timeoutMs = 180000) {
  const deadline = Date.now() + timeoutMs;
  let resent = false;
  const started = Date.now();
  while (Date.now() < deadline) {
    try {
      const link = await pollInbox(state);
      if (link) return link;
    } catch (e) {
      console.error(`inbox poll: ${e.message}`);
    }
    // If the in-app send did not land, request the same real magic-link email
    // the app uses. Wait long enough that a rate-limited first send can be
    // retried on screen before this host fallback fires another OTP.
    if (!resent && Date.now() - started > 90000) {
      resent = true;
      try { await sendOtp(state.email); } catch (e) { console.error(`host otp fallback: ${e.message}`); }
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error("Inbox timed out; generating a magic link with the service-role key");
    return generateLink(state.email);
  }
  throw new Error("Timed out waiting for the Supabase sign-in email");
}

const cmd = process.argv[2];
const arg = process.argv[3];

if (cmd === "create") {
  const state = await createInbox();
  const path = arg || STATE_PATH_DEFAULT;
  fs.writeFileSync(path, JSON.stringify(state));
  console.log(state.email);
} else if (cmd === "wait") {
  const path = arg || STATE_PATH_DEFAULT;
  const state = JSON.parse(fs.readFileSync(path, "utf8"));
  const link = await waitForLink(state);
  const out = process.env.REVIEW_LINK_FILE || "/tmp/peakly-review-magic-link.txt";
  fs.writeFileSync(out, link, { mode: 0o600 });
  console.log(`magic link ready (${redact(link)})`);
} else if (cmd === "generate") {
  if (!arg) throw new Error("usage: generate <email>");
  const link = await generateLink(arg);
  const out = process.env.REVIEW_LINK_FILE || "/tmp/peakly-review-magic-link.txt";
  fs.writeFileSync(out, link, { mode: 0o600 });
  console.log(`generated magic link (${redact(link)})`);
} else {
  console.error("usage: create [state.json] | wait [state.json] | generate <email>");
  process.exit(2);
}
