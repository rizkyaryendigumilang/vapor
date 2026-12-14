#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VERSION="${RELEASE_VERSION:-$(node -p "require('${REPO_ROOT}/package.json').version" 2>/dev/null || echo "1.4.0")}"
VERSION="${VERSION#v}"
PKG_NAME="vapor-launcher"
ARCH="amd64"
TARGET_DIR="${CARGO_TARGET_DIR:-/tmp/vapor-launcher-linux-target}"
OUT_DIR="${REPO_ROOT}/dist"

mkdir -p "${OUT_DIR}"

echo "[1/3] Building Linux x86_64 release binary (v${VERSION})..."
CARGO_TARGET_DIR="${TARGET_DIR}" cargo build --release --manifest-path "${REPO_ROOT}/src-tauri/Cargo.toml"
BIN_PATH="${TARGET_DIR}/release/${PKG_NAME}"

echo "[2/3] Packaging Debian/Ubuntu .deb installer..."
STAGE="/tmp/${PKG_NAME}_${VERSION}_${ARCH}"
rm -rf "${STAGE}"
mkdir -p "${STAGE}/DEBIAN"
mkdir -p "${STAGE}/usr/bin"
mkdir -p "${STAGE}/usr/share/applications"
mkdir -p "${STAGE}/usr/share/icons/hicolor/256x256/apps"

cp "${BIN_PATH}" "${STAGE}/usr/bin/${PKG_NAME}"
chmod 0755 "${STAGE}/usr/bin/${PKG_NAME}"
cp "${REPO_ROOT}/src-tauri/icons/icon.png" "${STAGE}/usr/share/icons/hicolor/256x256/apps/${PKG_NAME}.png"

cat > "${STAGE}/usr/share/applications/${PKG_NAME}.desktop" <<EOF
[Desktop Entry]
Name=Vapor Launcher
Comment=Ultra-lightweight Rust desktop game launcher
Exec=/usr/bin/${PKG_NAME}
Icon=${PKG_NAME}
Terminal=false
Type=Application
Categories=Game;Utility;
StartupWMClass=vapor-launcher
EOF

INSTALLED_KB=$(du -sk "${STAGE}/usr" | cut -f1)
cat > "${STAGE}/DEBIAN/control" <<EOF
Package: ${PKG_NAME}
Version: ${VERSION}
Section: games
Priority: optional
Architecture: ${ARCH}
Installed-Size: ${INSTALLED_KB}
Depends: libwebkit2gtk-4.1-0, libgtk-3-0, libayatana-appindicator3-1 | libappindicator3-1, libssl3 | libssl1.1
Maintainer: Vapor Team <noreply@vapor.local>
Description: Ultra-lightweight native Rust desktop game launcher
 Steam-style native offline game launcher powered by Rust and Tauri v2.
EOF

DEB_OUT="${OUT_DIR}/${PKG_NAME}-v${VERSION}-linux-x64.deb"
dpkg-deb --build --root-owner-group "${STAGE}" "${DEB_OUT}"

echo "[3/3] Packaging universal Linux .tar.gz portable bundle..."
PORTABLE_DIR="/tmp/${PKG_NAME}-v${VERSION}-linux-x64"
rm -rf "${PORTABLE_DIR}"
mkdir -p "${PORTABLE_DIR}"
cp "${BIN_PATH}" "${PORTABLE_DIR}/${PKG_NAME}"
chmod 0755 "${PORTABLE_DIR}/${PKG_NAME}"
cp "${REPO_ROOT}/src-tauri/icons/icon.png" "${PORTABLE_DIR}/${PKG_NAME}.png"
cp "${STAGE}/usr/share/applications/${PKG_NAME}.desktop" "${PORTABLE_DIR}/${PKG_NAME}.desktop"

cat > "${PORTABLE_DIR}/install.sh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
mkdir -p "${HOME}/.local/bin" "${HOME}/.local/share/applications" "${HOME}/.local/share/icons/hicolor/256x256/apps"
cp "${DIR}/vapor-launcher" "${HOME}/.local/bin/vapor-launcher"
chmod +x "${HOME}/.local/bin/vapor-launcher"
cp "${DIR}/vapor-launcher.png" "${HOME}/.local/share/icons/hicolor/256x256/apps/vapor-launcher.png"
sed "s|/usr/bin/vapor-launcher|${HOME}/.local/bin/vapor-launcher|g" "${DIR}/vapor-launcher.desktop" > "${HOME}/.local/share/applications/vapor-launcher.desktop"
echo "Vapor Launcher installed to ~/.local/bin/vapor-launcher"
EOF
chmod +x "${PORTABLE_DIR}/install.sh"

TAR_OUT="${OUT_DIR}/${PKG_NAME}-v${VERSION}-linux-x64.tar.gz"
tar -czf "${TAR_OUT}" -C "/tmp" "${PKG_NAME}-v${VERSION}-linux-x64"

ls -lh "${DEB_OUT}" "${TAR_OUT}"
