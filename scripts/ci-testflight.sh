#!/usr/bin/env bash
# Archive ios/App/App.xcworkspace and upload the IPA to TestFlight.
# Run on a macOS GitHub runner after:
#   node scripts/build-ios.mjs
#   npx cap sync ios
#   node scripts/register-widget-plugin.mjs
#   (cd ios/App && pod install)
# and after scripts/asc.mjs has written the .p8 and chosen the build number.
#
# Does not submit for App Review.
#
# Signing:
#   The Xcode project Release config sets CODE_SIGN_IDENTITY = "iPhone Developer",
#   so `xcodebuild archive` asks for an Apple Development certificate and an
#   iOS Team provisioning profile. Export then re-signs with the cloud-managed
#   Apple Distribution certificate (Storm Peak Capital LLC). That distribution
#   private key never lands on the runner, and this script does not create or
#   revoke a distribution certificate.
#   A fresh runner has no development private key, so archive used to mint a
#   new "Created via API" development certificate every run until Apple's
#   certificate cap was hit. We keep one development identity in the Actions
#   cache (build/ci-signing) and revoke only the other "Created via API"
#   development certificates. On a cache miss, mint the replacement first.
#   Revoking first left run 18 with no identity when POST /v1/certificates
#   rejected a double-encoded CSR.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

: "${ASC_KEY_ID:?ASC_KEY_ID}"
: "${ASC_ISSUER_ID:?ASC_ISSUER_ID}"
: "${APPLE_TEAM_ID:?APPLE_TEAM_ID}"
: "${KEY_PATH:?KEY_PATH}"
: "${BUILD_NUMBER:?BUILD_NUMBER}"

if ! [[ "$BUILD_NUMBER" =~ ^[0-9]+$ ]]; then
  echo "BUILD_NUMBER must be digits, got: $BUILD_NUMBER" >&2
  exit 1
fi
if ! [[ "$APPLE_TEAM_ID" =~ ^[A-Z0-9]{10}$ ]]; then
  echo "APPLE_TEAM_ID must be 10 letters or digits" >&2
  exit 1
fi

if [[ -x /usr/bin/openssl ]]; then
  OPENSSL="/usr/bin/openssl"
else
  OPENSSL="openssl"
fi
# OpenSSL 3 needs -legacy or macOS `security import` rejects the PKCS#12.
# LibreSSL has no -legacy flag and already writes a file the keychain accepts.
PKCS12_LEGACY=0
if "$OPENSSL" pkcs12 -help 2>&1 | grep -q -- '-legacy'; then
  PKCS12_LEGACY=1
fi

SIGNING_DIR="$ROOT/build/ci-signing"
CSR_DIR="$ROOT/build/csr"
KEYCHAIN="$ROOT/build/build.keychain-db"
EXPORT_DIR="$ROOT/build/export"
ARCHIVE="$ROOT/build/Peakly.xcarchive"
PLIST="$ROOT/build/ExportOptions.plist"
LOG="$ROOT/build/xcodebuild.log"
P12_PW=""
KEYCHAIN_PW=""

cleanup() {
  if [[ -n "$KEYCHAIN_PW" ]]; then
    security delete-keychain "$KEYCHAIN" >/dev/null 2>&1 || true
  fi
  rm -rf "$CSR_DIR"
}
trap cleanup EXIT

norm_serial() {
  # BSD sed (macOS runners) has no case-insensitive flag. Uppercase first.
  printf '%s' "$1" | tr -d ':\n\r\t -' | tr '[:lower:]' '[:upper:]' | sed 's/^SERIAL=//; s/^0*//'
}

p12_pem() {
  if [[ "$PKCS12_LEGACY" == "1" ]]; then
    "$OPENSSL" pkcs12 -in "$SIGNING_DIR/identity.p12" -legacy -nokeys -clcerts -passin "pass:${P12_PW}"
  else
    "$OPENSSL" pkcs12 -in "$SIGNING_DIR/identity.p12" -nokeys -clcerts -passin "pass:${P12_PW}"
  fi
}

p12_serial() {
  p12_pem | "$OPENSSL" x509 -noout -serial | sed 's/^serial=//'
}

p12_sha1() {
  p12_pem | "$OPENSSL" x509 -noout -fingerprint -sha1 | sed 's/^.*=//' | tr -d ':' | tr '[:lower:]' '[:upper:]'
}

prune_field() {
  printf '%s\n' "$1" | awk -F= -v key="$2" '$1 == key { print $2; exit }'
}

run_prune() {
  if [[ -n "${1:-}" ]]; then
    node scripts/asc.mjs prune-dev-certs --keep-serial "$1"
  else
    node scripts/asc.mjs prune-dev-certs
  fi
}

issue_dev_cert() {
  node scripts/asc.mjs issue-dev-cert --csr "$CSR_DIR/dev.csr" --out "$CSR_DIR/dev.cer"
}

load_cached_password() {
  if [[ -f "$SIGNING_DIR/password" ]]; then
    P12_PW="$(cat "$SIGNING_DIR/password")"
  fi
}

create_dev_identity() {
  mkdir -p "$SIGNING_DIR" "$CSR_DIR"
  if [[ -z "$P12_PW" ]]; then
    P12_PW="$("$OPENSSL" rand -hex 16)"
    printf '%s' "$P12_PW" > "$SIGNING_DIR/password"
    chmod 600 "$SIGNING_DIR/password"
  fi
  "$OPENSSL" req -new -newkey rsa:2048 -nodes \
    -keyout "$CSR_DIR/dev.key" \
    -subj "/CN=Peakly CI/O=Storm Peak Capital LLC/C=US" \
    -out "$CSR_DIR/dev.csr"
  chmod 600 "$CSR_DIR/dev.key"
  local issued issue_err
  issue_err="$CSR_DIR/issue.err"
  if ! issued="$(issue_dev_cert 2>"$issue_err")"; then
    cat "$issue_err" >&2
    if grep -qiE 'already have a current|maximum number of certificates|pending certificate request|reached the maximum' "$issue_err"; then
      echo "Development certificate cap is full. Revoking leftover Created via API certificates and retrying once."
      run_prune >/dev/null
      issued="$(issue_dev_cert)"
    else
      exit 1
    fi
  else
    cat "$issue_err" >&2
  fi
  if [[ "$PKCS12_LEGACY" == "1" ]]; then
    "$OPENSSL" pkcs12 -export -legacy \
      -inkey "$CSR_DIR/dev.key" \
      -in "$CSR_DIR/dev.cer" \
      -out "$SIGNING_DIR/identity.p12" \
      -passout "pass:${P12_PW}" \
      -name "Apple Development"
  else
    "$OPENSSL" pkcs12 -export \
      -inkey "$CSR_DIR/dev.key" \
      -in "$CSR_DIR/dev.cer" \
      -out "$SIGNING_DIR/identity.p12" \
      -passout "pass:${P12_PW}" \
      -name "Apple Development"
  fi
  chmod 600 "$SIGNING_DIR/identity.p12"
  rm -f "$CSR_DIR/dev.key" "$CSR_DIR/dev.csr" "$CSR_DIR/dev.cer"
  local got
  got="$(norm_serial "$(p12_serial)")"
  issued="$(norm_serial "$issued")"
  if [[ -z "$got" || "$got" != "$issued" ]]; then
    echo "The saved identity does not match the development certificate just issued." >&2
    exit 1
  fi
  echo "Created one Apple Development identity (serial ${got}) for reuse on later runs."
}

identity_count() {
  security find-identity -v -p codesigning "$KEYCHAIN" | awk '/valid identities found/ { print $1; exit }'
}

import_identity() {
  # Do not pass -t cert. That imports the certificate only and drops the
  # private key, so codesign has no identity and Xcode mints a new one.
  security import "$SIGNING_DIR/identity.p12" \
    -k "$KEYCHAIN" \
    -P "$P12_PW" \
    -f pkcs12 \
    -A \
    -T /usr/bin/codesign \
    -T /usr/bin/security \
    -T /usr/bin/xcodebuild
  security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$KEYCHAIN_PW" "$KEYCHAIN" >/dev/null
}

archive_sign_sha() {
  grep -E '/usr/bin/codesign --force --sign [0-9A-Fa-f]{40} ' "$LOG" \
    | grep -F 'App.app' \
    | grep -v 'Frameworks/' \
    | grep -v 'PlugIns/' \
    | grep -oE '[0-9A-Fa-f]{40}' \
    | tail -1 \
    | tr '[:lower:]' '[:upper:]'
}

perl -pi -e "s/CURRENT_PROJECT_VERSION = \\d+;/CURRENT_PROJECT_VERSION = ${BUILD_NUMBER};/g" \
  ios/App/App.xcodeproj/project.pbxproj
perl -pi -e "s/DEVELOPMENT_TEAM = [A-Z0-9]+;/DEVELOPMENT_TEAM = ${APPLE_TEAM_ID};/g" \
  ios/App/App.xcodeproj/project.pbxproj

COUNT="$(grep -c "CURRENT_PROJECT_VERSION = ${BUILD_NUMBER};" ios/App/App.xcodeproj/project.pbxproj || true)"
if [[ "$COUNT" -lt 4 ]]; then
  echo "Expected the build number on the app and widget (debug and release). Found $COUNT." >&2
  exit 1
fi

if ! grep -q "IPHONEOS_DEPLOYMENT_TARGET = 15.0;" ios/App/App.xcodeproj/project.pbxproj; then
  echo "App deployment target is no longer 15.0. Refusing to archive." >&2
  exit 1
fi
# Debug and Release both set this. Archive must stay on the development
# identity. Switching Release to Apple Distribution would mint or replace
# the cloud-managed distribution certificate, which this script must not do.
ID_COUNT="$(grep -c 'CODE_SIGN_IDENTITY = "iPhone Developer";' ios/App/App.xcodeproj/project.pbxproj || true)"
if [[ "$ID_COUNT" -lt 2 ]]; then
  echo "Debug and Release must keep CODE_SIGN_IDENTITY = iPhone Developer (found $ID_COUNT)." >&2
  exit 1
fi

mkdir -p "$ROOT/build" "$SIGNING_DIR"
rm -rf "$ARCHIVE" "$EXPORT_DIR"
: > "$LOG"

SERIAL=""
load_cached_password
if [[ -f "$SIGNING_DIR/identity.p12" && -n "$P12_PW" ]]; then
  if SERIAL="$(p12_serial)"; then
    echo "Found a cached Apple Development identity (serial $(norm_serial "$SERIAL"))."
  else
    echo "Cached development identity is unreadable. Replacing it."
    rm -f "$SIGNING_DIR/identity.p12"
    SERIAL=""
  fi
else
  echo "No cached Apple Development identity."
  rm -f "$SIGNING_DIR/identity.p12"
fi

if [[ -n "$SERIAL" ]]; then
  PRUNE_OUT="$(run_prune "$SERIAL")"
  IMPORT="$(prune_field "$PRUNE_OUT" import)"
  MATCHED="$(prune_field "$PRUNE_OUT" matched)"
  REVOKED="$(prune_field "$PRUNE_OUT" revoked)"
  echo "Prune of Created via API development certificates: revoked=${REVOKED:-?} matched=${MATCHED:-?}"
  if [[ "$IMPORT" == "yes" ]]; then
    echo "Reusing cached Apple Development identity."
  else
    echo "Cached serial is not a live Created via API development certificate. Replacing it."
    rm -f "$SIGNING_DIR/identity.p12"
    SERIAL=""
  fi
fi
if [[ -z "$SERIAL" ]]; then
  # Mint the replacement identity before revoking leftovers. Run 18 revoked
  # all 6 "Created via API" development certificates, then POST /v1/certificates
  # failed with 409 Invalid Certificate, so the archive never started.
  rm -f "$SIGNING_DIR/identity.p12"
  create_dev_identity
  KEEP_SERIAL="$(norm_serial "$(p12_serial)")"
  PRUNE_OUT="$(run_prune "$KEEP_SERIAL")"
  IMPORT="$(prune_field "$PRUNE_OUT" import)"
  MATCHED="$(prune_field "$PRUNE_OUT" matched)"
  REVOKED="$(prune_field "$PRUNE_OUT" revoked)"
  echo "Prune of Created via API development certificates: revoked=${REVOKED:-?} matched=${MATCHED:-?}"
  if [[ "$IMPORT" != "yes" ]]; then
    echo "The development certificate just issued is not reusable (matched=${MATCHED:-?})." >&2
    exit 1
  fi
fi

KEYCHAIN_PW="$("$OPENSSL" rand -hex 16)"
rm -f "$KEYCHAIN"
security create-keychain -p "$KEYCHAIN_PW" "$KEYCHAIN"
security set-keychain-settings -lut 21600 "$KEYCHAIN"
security unlock-keychain -p "$KEYCHAIN_PW" "$KEYCHAIN"
# System.keychain holds Apple's intermediates. The temp keychain holds the
# development identity. Login is left out so a runner prompt cannot block.
security list-keychains -d user -s "$KEYCHAIN" /Library/Keychains/System.keychain
security default-keychain -s "$KEYCHAIN"
import_identity
echo "Codesign identities in the build keychain:"
security find-identity -v -p codesigning "$KEYCHAIN" | tee -a "$LOG"
IDENTITIES="$(identity_count || true)"
if [[ -z "${IDENTITIES:-}" || "$IDENTITIES" == "0" ]]; then
  echo "The development identity is not valid for codesign." >&2
  exit 1
fi

signing_hint() {
  cat <<'EOF'

Signing failed. The archive uses one reused Apple Development identity.
Export cloud-signs with the existing distribution certificate.

This script revokes only Development certificates named "Created via API".
It does not revoke the Storm Peak Capital LLC distribution certificate.

If the log mentions an App Group, a profile, or PeaklyWidget, do this once
in Safari (request Desktop Website) and rerun this workflow:

  https://developer.apple.com/account/resources/identifiers/list

  1. Identifiers → App Groups → add group.com.stormpeak.peakly if it is missing.
  2. App ID com.stormpeak.peakly → enable App Groups (that group) and Push Notifications.
  3. App ID com.stormpeak.peakly.PeaklyWidget → enable App Groups (the same group).

Do not delete the widget to force a build. The review notes say it is in the app.
An App Manager key can edit the listing but cannot create the certificate.
EOF
}

archive() {
  xcodebuild archive \
    -workspace ios/App/App.xcworkspace \
    -scheme App \
    -configuration Release \
    -destination "generic/platform=iOS" \
    -archivePath "$ARCHIVE" \
    -allowProvisioningUpdates \
    -authenticationKeyPath "$KEY_PATH" \
    -authenticationKeyID "$ASC_KEY_ID" \
    -authenticationKeyIssuerID "$ASC_ISSUER_ID" \
    DEVELOPMENT_TEAM="$APPLE_TEAM_ID" \
    CODE_SIGN_STYLE=Automatic \
    CURRENT_PROJECT_VERSION="$BUILD_NUMBER" \
    MARKETING_VERSION=1.0
}

echo "Xcode: $(xcodebuild -version | tr '\n' ' ')"
xcodebuild -workspace ios/App/App.xcworkspace -list | tee -a "$LOG"

echo "Archiving Peakly 1.0 ($BUILD_NUMBER)"
if ! archive 2>&1 | tee -a "$LOG"; then
  signing_hint
  exit 1
fi

echo "Archive signing identities:"
grep "Signing Identity:" "$LOG" || true
SIGN_SHA="$(archive_sign_sha || true)"
OUR_SHA="$(p12_sha1 | tr '[:lower:]' '[:upper:]')"
HASH_MISMATCH=0
if [[ -z "$SIGN_SHA" ]]; then
  echo "::warning::Archive log did not include a codesign hash for App.app. Could not prove the reused identity was the one that signed."
elif [[ "$SIGN_SHA" != "$OUR_SHA" ]]; then
  HASH_MISMATCH=1
  echo "::warning::Archive signed with ${SIGN_SHA}, not the reused identity ${OUR_SHA}. A new development certificate was minted."
else
  echo "Archive used the reused Apple Development identity (${SIGN_SHA})."
fi

write_plist() {
  local method="$1"
  cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key>
  <string>${method}</string>
  <key>teamID</key>
  <string>${APPLE_TEAM_ID}</string>
  <key>signingStyle</key>
  <string>automatic</string>
  <key>uploadSymbols</key>
  <true/>
  <key>manageAppVersionAndBuildNumber</key>
  <false/>
</dict>
</plist>
EOF
}

export_ipa() {
  local method="$1"
  write_plist "$method"
  rm -rf "$EXPORT_DIR"
  mkdir -p "$EXPORT_DIR"
  xcodebuild -exportArchive \
    -archivePath "$ARCHIVE" \
    -exportPath "$EXPORT_DIR" \
    -exportOptionsPlist "$PLIST" \
    -allowProvisioningUpdates \
    -authenticationKeyPath "$KEY_PATH" \
    -authenticationKeyID "$ASC_KEY_ID" \
    -authenticationKeyIssuerID "$ASC_ISSUER_ID"
}

echo "Exporting IPA"
if ! export_ipa app-store-connect 2>&1 | tee -a "$LOG"; then
  echo "app-store-connect export failed. Retrying with method app-store."
  if ! export_ipa app-store 2>&1 | tee -a "$LOG"; then
    signing_hint
    exit 1
  fi
fi

IPA=""
while IFS= read -r f; do
  IPA="$f"
  break
done < <(find "$EXPORT_DIR" -name '*.ipa' -type f)
if [[ -z "${IPA}" || ! -f "$IPA" ]]; then
  echo "Export finished but no IPA was produced." >&2
  signing_hint
  exit 1
fi
echo "IPA: $IPA"

echo "Uploading to TestFlight (this does not submit for review)"
if xcrun --find altool >/dev/null 2>&1; then
  xcrun altool --upload-app -f "$IPA" -t ios \
    --apiKey "$ASC_KEY_ID" \
    --apiIssuer "$ASC_ISSUER_ID"
else
  xcrun iTMSTransporter -m upload \
    -assetFile "$IPA" \
    -apiKey "$ASC_KEY_ID" \
    -apiIssuer "$ASC_ISSUER_ID"
fi

echo "Upload accepted. TestFlight will process it before the build can be installed."
echo "Processing is not a review submission. The selected App Store build was not changed."

KEEP_SERIAL="$(norm_serial "$(p12_serial)")"
echo "Revoking any extra Created via API development certificates. Keeping serial ${KEEP_SERIAL}."
run_prune "$KEEP_SERIAL"
echo "Distribution certificate was not modified."
if [[ "$HASH_MISMATCH" == "1" ]]; then
  echo "::warning::Upload succeeded and the extra development certificate was revoked. This run still minted one because archive did not use the reused identity."
  echo "development-identity=minted-and-revoked"
elif [[ -n "$SIGN_SHA" ]]; then
  echo "development-identity=reused"
else
  echo "::warning::Upload succeeded, but the archive log had no codesign hash to compare with the reused identity."
  echo "development-identity=unverified"
fi
