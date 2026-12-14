# Contributing to Vapor Launcher

Thank you for helping improve **Vapor Launcher**!

## Prerequisites

- **Node.js** `>= 20.0.0`
- **Rust** stable toolchain + Cargo (`rustc`, `cargo`)
- **Windows:** Edge WebView2 Runtime (built into modern Windows 10/11); on Windows workspaces with spaces in the path, keep an untracked `.cargo/config.toml` pointing `target-dir` to a space-free folder (e.g. `C:/Users/<you>/.cache/vapor-launcher-target`) so MinGW `windres` succeeds.
- **Linux (Ubuntu/Debian 24.04+):** `libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libssl-dev pkg-config`
- **macOS:** Xcode Command Line Tools (`xcode-select --install`)

## Development Workflow

```bash
# Run JavaScript unit & contract tests (126 tests)
npm test

# Run Rust unit tests (24 tests)
npm run test:rust

# Run native Tauri desktop app in dev mode
npm start
```

## Pull Request Checklist

1. Keep `npm test` and `npm run test:rust` passing cleanly after your final edit.
2. Do not bump versions manually in single files—releases use `node scripts/release.mjs <patch|minor|major|X.Y.Z>` so all 6 versioned files stay synchronized.
3. Avoid adding external npm runtime dependencies unless strictly justified; frontend resources load directly into Tauri WebView.
4. Keep commits focused using Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`).
