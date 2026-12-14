# Security Policy

## Supported Versions

Only the latest published release of **Vapor Launcher** receives security updates.

| Version | Supported |
| :--- | :--- |
| `1.4.x` | Yes |
| `< 1.4.0` | No |

## Security Architecture

- **Zero Arbitrary Shell Execution:** All OS interactions (launching games, directory scanning, file dialogs, save backups, cover caching) run through typed Rust Tauri v2 IPC commands instead of arbitrary shell command execution.
- **Strict Content Security Policy (CSP):** `default-src 'self'`, `script-src 'self'`, and delegated DOM error handling with HTML escaping (`escapeHtml`) and scheme validation (`safeUrl`).
- **Allowlisted Metadata & SSRF Protection:** Native `net_get` and cover caching enforce `https://`, reject loopback/private/link-local IP ranges, and stream-cap response payloads (8 MB JSON / 10 MB cover).

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Instead, use **GitHub Private Vulnerability Reporting** (`Security` tab → `Report a vulnerability`) or contact the maintainer privately via GitHub (`@rizkyaryendigumilang`) with:

1. Affected version and OS (`Windows`, `Linux`, or `macOS`).
2. Step-by-step reproduction details or proof of concept.
3. Expected impact and any suggested mitigation.
