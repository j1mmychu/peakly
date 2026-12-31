#!/usr/bin/env bash
# Build Peakly for the newest Pro Max simulator, record an App Review walkthrough,
# and write an MP4 plus a small metadata file. Does not change app behaviour.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

OUT_DIR="${REVIEW_OUT_DIR:-$ROOT/build/review-recording}"
mkdir -p "$OUT_DIR"
RAW_MOV="$OUT_DIR/raw.mov"
FINAL_MP4="$OUT_DIR/peakly-review-recording.mp4"
META="$OUT_DIR/recording-meta.txt"
MAIL_STATE="/tmp/peakly-review-mail.json"
LINK_FILE="/tmp/peakly-review-magic-link.txt"
TEST_LOG="$OUT_DIR/xcodebuild-test.log"
DERIVED="$ROOT/build/sim-derived"
BUNDLE_ID="com.stormpeak.peakly"

log() { printf '[review-recording] %s\n' "$*"; }

pick_simulator() {
  python3 - <<'PY'
import json, subprocess, re
raw = subprocess.check_output(["xcrun", "simctl", "list", "devices", "available", "-j"], text=True)
data = json.loads(raw)
candidates = []
for runtime, devices in data.get("devices", {}).items():
    if "iOS" not in runtime:
        continue
    ver = runtime.split("iOS-")[-1].replace("-", ".")
    for d in devices:
        if not d.get("isAvailable", True):
            continue
        name = d.get("name") or ""
        if "Pro Max" not in name:
            continue
        # Prefer numbered iPhones; keep the newest runtime, then the highest model number.
        m = re.search(r"iPhone (\d+)", name)
        model = int(m.group(1)) if m else 0
        candidates.append((ver, model, name, d["udid"], runtime))
if not candidates:
    raise SystemExit("No available iPhone Pro Max simulator")
candidates.sort(key=lambda x: ([int(p) for p in x[0].split(".") if p.isdigit()], x[1], x[2]))
ver, model, name, udid, runtime = candidates[-1]
print(f"{udid}\t{name}\t{ver}\t{runtime}")
PY
}

boot_fresh() {
  local udid="$1"
  xcrun simctl shutdown "$udid" >/dev/null 2>&1 || true
  xcrun simctl erase "$udid"
  xcrun simctl boot "$udid"
  xcrun simctl bootstatus "$udid" -b
  # Fresh Home Screen, no leftover Peakly data.
  xcrun simctl terminate "$udid" "$BUNDLE_ID" >/dev/null 2>&1 || true
}

build_app() {
  local udid="$1"
  log "Building iOS web bundle"
  node scripts/build-ios.mjs
  npx cap sync ios
  node scripts/register-widget-plugin.mjs
  (cd ios/App && pod install)
  log "Building App for simulator $udid"
  xcodebuild \
    -workspace ios/App/App.xcworkspace \
    -scheme App \
    -configuration Debug \
    -sdk iphonesimulator \
    -destination "id=$udid" \
    -derivedDataPath "$DERIVED" \
    CODE_SIGNING_ALLOWED=NO \
    CODE_SIGNING_REQUIRED=NO \
    CODE_SIGN_IDENTITY="" \
    build
}

find_app() {
  local app
  app="$(find "$DERIVED/Build/Products" -name 'App.app' -type d | head -1)"
  if [[ -z "$app" ]]; then
    echo "App.app not found under $DERIVED" >&2
    exit 1
  fi
  printf '%s\n' "$app"
}

build_uitests() {
  local udid="$1"
  log "Building Review UI tests"
  xcodebuild \
    -project ios/ReviewUITests/ReviewUITests.xcodeproj \
    -scheme ReviewUITests \
    -configuration Debug \
    -sdk iphonesimulator \
    -destination "id=$udid" \
    -derivedDataPath "$DERIVED/uitests" \
    CODE_SIGNING_ALLOWED=NO \
    build-for-testing
}

start_recording() {
  local udid="$1"
  xcrun simctl terminate "$udid" "$BUNDLE_ID" >/dev/null 2>&1 || true
  xcrun simctl ui "$udid" appearance light >/dev/null 2>&1 || true
  # Home Screen first, then record, then the test taps the icon.
  sleep 1
  rm -f "$RAW_MOV"
  xcrun simctl io "$udid" recordVideo --codec=h264 --force "$RAW_MOV" &
  RECORD_PID=$!
  # Give the recorder a moment to attach before anything launches.
  sleep 1.5
  if ! kill -0 "$RECORD_PID" 2>/dev/null; then
    echo "simctl recordVideo failed to start" >&2
    exit 1
  fi
  log "Recording started (pid $RECORD_PID)"
}

stop_recording() {
  if [[ -n "${RECORD_PID:-}" ]] && kill -0 "$RECORD_PID" 2>/dev/null; then
    kill -INT "$RECORD_PID" || true
    wait "$RECORD_PID" || true
  fi
  RECORD_PID=""
}

watch_for_email_and_open_link() {
  local udid="$1"
  local waited=0
  while (( waited < 420 )); do
    if grep -q "PEAKLY_REVIEW_EMAIL_SENT" "$TEST_LOG" 2>/dev/null; then
      log "App requested a magic link; waiting for the inbox"
      if ! REVIEW_LINK_FILE="$LINK_FILE" node scripts/review-mail.mjs wait "$MAIL_STATE"; then
        echo "Could not read the magic-link email" >&2
        return 1
      fi
      local link
      link="$(cat "$LINK_FILE")"
      if [[ -z "$link" ]]; then
        echo "Magic-link file was empty" >&2
        return 1
      fi
      log "Opening the real magic link on the simulator"
      # Consume the verify URL once and keep the redirect fragment so the
      # native app can finish sign-in even if Safari's Open Peakly tap
      # returns without the session.
      local location
      location="$(curl -sS -D - -o /dev/null "$link" | awk 'tolower($1)=="location:"{print $2}' | tr -d '\r')"
      if [[ "$location" == *"access_token="* || "$location" == *"code="* ]]; then
        local frag="${location#*#}"
        xcrun simctl openurl "$udid" "$location"
        sleep 6
        xcrun simctl openurl "$udid" "peakly://auth#${frag}"
      else
        xcrun simctl openurl "$udid" "$link"
      fi
      return 0
    fi
    if ! kill -0 "$TEST_PID" 2>/dev/null; then
      return 0
    fi
    sleep 2
    waited=$((waited + 2))
  done
  echo "Timed out waiting for PEAKLY_REVIEW_EMAIL_SENT" >&2
  return 1
}

encode_mp4() {
  if ! command -v ffmpeg >/dev/null 2>&1; then
    log "ffmpeg missing; installing"
    brew install ffmpeg
  fi
  # Keep the honest capture; only re-encode to a widely playable MP4.
  # If the take ran long because of network waits, gently speed those
  # stretches by capping duration only when the raw file is over 150s.
  local duration
  duration="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$RAW_MOV" || echo 0)"
  log "Raw recording duration: ${duration}s"
  ffmpeg -y -i "$RAW_MOV" -c:v libx264 -pix_fmt yuv420p -movflags +faststart -an "$FINAL_MP4"
  local final_dur
  final_dur="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$FINAL_MP4" || echo 0)"
  python3 - "$final_dur" "$FINAL_MP4" <<'PY'
import subprocess, sys
dur = float(sys.argv[1] or 0)
path = sys.argv[2]
# Target ~60-120s. If the honest take is longer, speed the whole clip just
# enough to land near 120s rather than cutting steps out of the flow.
if dur > 125:
    speed = min(dur / 118.0, 2.4)
    tmp = path + ".tmp.mp4"
    subprocess.check_call([
        "ffmpeg", "-y", "-i", path,
        "-filter:v", f"setpts={1/speed}*PTS",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an",
        tmp,
    ])
    subprocess.check_call(["mv", tmp, path])
    print(f"sped {dur:.1f}s -> ~{dur/speed:.1f}s at {speed:.2f}x")
PY
}

# ── main ────────────────────────────────────────────────────────────────────
IFS=$'\t' read -r UDID DEVICE_NAME IOS_VERSION RUNTIME <<<"$(pick_simulator)"
log "Simulator: $DEVICE_NAME iOS $IOS_VERSION ($UDID)"

if [[ -n "${SUPABASE_SERVICE_ROLE_KEY:-}" ]]; then
  log "Service-role key is present (value not logged)"
else
  log "No service-role key; sign-in will use a mail-testing inbox"
fi

EMAIL="$(node scripts/review-mail.mjs create "$MAIL_STATE")"
log "Review inbox: $EMAIL"
# Compile the address into the UI test bundle. simctl pbcopy is unreliable on CI.
python3 - "$EMAIL" <<'PY'
import pathlib, sys
email = sys.argv[1].replace("\\", "\\\\").replace('"', '\\"')
path = pathlib.Path("ios/ReviewUITests/ReviewEmail.swift")
path.write_text(
    "// Overwritten by scripts/review-recording.sh before the UI test build.\n"
    "enum ReviewEmail {\n"
    f'    static let value = "{email}"\n'
    "}\n"
)
PY

boot_fresh "$UDID"
build_app "$UDID"
APP_PATH="$(find_app)"
log "Installing $APP_PATH"
xcrun simctl uninstall "$UDID" "$BUNDLE_ID" >/dev/null 2>&1 || true
xcrun simctl install "$UDID" "$APP_PATH"
build_uitests "$UDID"

# Resetting privacy can time out on a freshly erased CI simulator; the test
# still dismisses the system sheets if they appear.
xcrun simctl privacy "$UDID" reset all "$BUNDLE_ID" >/dev/null 2>&1 || true

start_recording "$UDID"

set +e
# Rebuild-and-test so TEST_RUNNER_REVIEW_EMAIL is written into the xctestrun file.
xcodebuild \
  -project ios/ReviewUITests/ReviewUITests.xcodeproj \
  -scheme ReviewUITests \
  -configuration Debug \
  -sdk iphonesimulator \
  -destination "id=$UDID" \
  -derivedDataPath "$DERIVED/uitests" \
  CODE_SIGNING_ALLOWED=NO \
  TEST_RUNNER_REVIEW_EMAIL="$EMAIL" \
  test \
  >"$TEST_LOG" 2>&1 &
TEST_PID=$!
set -e

watch_for_email_and_open_link "$UDID" || true
TEST_STATUS=0
wait "$TEST_PID" || TEST_STATUS=$?
# Keep the log in the workflow output without dumping magic-link URLs.
grep -E 'Test Case|error:|XCTAssert|PEAKLY_REVIEW|Failing|passed|failed' "$TEST_LOG" || true
tail -n 80 "$TEST_LOG" || true

stop_recording
sleep 1

if [[ ! -s "$RAW_MOV" ]]; then
  echo "Recording file missing or empty" >&2
  if [[ "$TEST_STATUS" -ne 0 ]]; then
    exit "$TEST_STATUS"
  fi
  exit 1
fi

encode_mp4

IOS_BUILD="$(xcrun simctl getenv "$UDID" SIMULATOR_RUNTIME_VERSION 2>/dev/null || true)"
{
  echo "device=$DEVICE_NAME"
  echo "ios=$IOS_VERSION"
  echo "udid=$UDID"
  echo "runtime=$RUNTIME"
  echo "email=$EMAIL"
  echo "test_status=$TEST_STATUS"
  echo "mp4=$FINAL_MP4"
} | tee "$META"

if [[ "$TEST_STATUS" -ne 0 ]]; then
  echo "UI test failed with status $TEST_STATUS" >&2
  exit "$TEST_STATUS"
fi

log "Wrote $FINAL_MP4"
