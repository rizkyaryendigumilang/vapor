# Domain Documentation Layout: Single-Context

Read these files before adding domain terms, changing persisted JSON keys, or making architectural trade-offs:

- `GLOSSARY.md`: Ubiquitous language, platform integrations, and runtime boundaries.
- `docs/adr/`: Architectural Decision Records explaining structural choices.
- Authoritative schemas live directly in code (`resources/js/models/game.js`, `resources/js/services/storage.js`, `src-tauri/src/storage.rs`); update `GLOSSARY.md` only for conceptual definitions, never duplicate field lists.
