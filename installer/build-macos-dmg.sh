#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VERSION="${RELEASE_VERSION:-$(node -p "require('${REPO_ROOT}/package.json').version")}"
VERSION="${VERSION#v}"
APP_NAME="Vapor Launcher"
BIN_NAME="vapor-launcher"
OUT_DIR="${REPO_ROOT}/dist"
TARGET_DIR="${CARGO_TARGET_DIR:-${REPO_ROOT}/src-tauri/target}"

mkdir -p "${OUT_DIR}"

echo "[1/4] Building macOS Universal binary (Apple Silicon arm64 + Intel x86_64)..."
rustup target add aarch64-apple-darwin x86_64-apple-darwin
CARGO_TARGET_DIR="${TARGET_DIR}" cargo build --release --target aarch64-apple-darwin --manifest-path "${REPO_ROOT}/src-tauri/Cargo.toml"
CARGO_TARGET_DIR="${TARGET_DIR}" cargo build --release --target x86_64-apple-darwin --manifest-path "${REPO_ROOT}/src-tauri/Cargo.toml"

STAGE="/tmp/vapor-macos-stage"
APP_BUNDLE="${STAGE}/${APP_NAME}.app"
rm -rf "${STAGE}"
mkdir -p "${APP_BUNDLE}/Contents/MacOS"
mkdir -p "${APP_BUNDLE}/Contents/Resources"

lipo -create \
  "${TARGET_DIR}/aarch64-apple-darwin/release/${BIN_NAME}" \
  "${TARGET_DIR}/x86_64-apple-darwin/release/${BIN_NAME}" \
  -output "${APP_BUNDLE}/Contents/MacOS/${BIN_NAME}"
chmod +x "${APP_BUNDLE}/Contents/MacOS/${BIN_NAME}"

echo "[2/4] Generating macOS .icns icon..."
ICONSET="/tmp/vapor.iconset"
rm -rf "${ICONSET}"
mkdir -p "${ICONSET}"
SRC_ICON="${REPO_ROOT}/src-tauri/icons/icon.png"
for size in 16 32 64 128 256 512; do
  sips -z "${size}" "${size}" "${SRC_ICON}" --out "${ICONSET}/icon_${size}x${size}.png" >/dev/null
  double=$((size * 2))
  sips -z "${double}" "${double}" "${SRC_ICON}" --out "${ICONSET}/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns "${ICONSET}" -o "${APP_BUNDLE}/Contents/Resources/icon.icns"

echo "[3/4] Writing Info.plist..."
cat > "${APP_BUNDLE}/Contents/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>English</string>
  <key>CFBundleDisplayName</key>
  <string>${APP_NAME}</string>
  <key>CFBundleExecutable</key>
  <string>${BIN_NAME}</string>
  <key>CFBundleIconFile</key>
  <string>icon.icns</string>
  <key>CFBundleIdentifier</key>
  <string>io.vapor.launcher</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>${APP_NAME}</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>${VERSION}</string>
  <key>CFBundleVersion</key>
  <string>${VERSION}</string>
  <key>LSApplicationCategoryType</key>
  <string>public.app-category.games</string>
  <key>LSMinimumSystemVersion</key>
  <string>11.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
EOF

# Ad-hoc sign so Apple Silicon macOS can launch locally cleanly
codesign --force --deep --sign - "${APP_BUNDLE}" || true

echo "[4/4] Creating drag-to-Applications DMG installer..."
DMG_ROOT="/tmp/vapor-dmg-root"
rm -rf "${DMG_ROOT}"
mkdir -p "${DMG_ROOT}"
cp -R "${APP_BUNDLE}" "${DMG_ROOT}/"
ln -s /Applications "${DMG_ROOT}/Applications"

DMG_OUT="${OUT_DIR}/vapor-launcher-v${VERSION}-macos-universal.dmg"
rm -f "${DMG_OUT}"
for attempt in 1 2 3; do
  if hdiutil create -volname "${APP_NAME} ${VERSION}" -srcfolder "${DMG_ROOT}" -ov -format UDZO "${DMG_OUT}"; then
    break
  fi
  if [ "${attempt}" -eq 3 ]; then
    echo "hdiutil create failed after 3 attempts" >&2
    exit 1
  fi
  echo "Retrying hdiutil create (attempt $((attempt + 1))/3)..."
  sleep 3
done

ls -lh "${DMG_OUT}"
