# Plan 001: Motion Performance & Reduced Motion Optimization

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in the "STOP conditions" section occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat e8533ce..HEAD -- resources/styles/steam-theme.css`

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: perf | a11y
- **Planned at**: commit `e8533ce`, 2026-11-26

## Why this matters

`resources/styles/steam-theme.css` contains 15 instances of `transition: all`. Per Emil Kowalski's animation playbook, `transition: all` forces layout and paint recalculations on unintended properties off the GPU. In addition, there is no `@media (prefers-reduced-motion: reduce)` block to honor Windows accessibility settings. Fixing this ensures silky smooth 60/120 FPS frame budgets without micro-stutters.

## Current state

- File: `resources/styles/steam-theme.css`
- Lines with `transition: all`: lines ~270, ~352, ~456, ~512, ~592, ~862, ~1006, ~1077, ~1135, ~1322, ~1346, ~1371, ~1404, ~1523, ~1633.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Run Tests | `npm test` | 24 tests pass, exit code 0 |
| Check Build | `npx @neutralinojs/neu build --release` | Application package generated |

## Scope

**In scope**:
- `resources/styles/steam-theme.css`

**Out of scope**:
- Javascript business logic and models.

## Implementation Steps

1. In `resources/styles/steam-theme.css`, replace each `transition: all <duration> <timing>` with specific properties:
   - For buttons and chips: `transition: background <duration> <timing>, border-color <duration> <timing>, color <duration> <timing>, transform <duration> <timing>;`
   - For cards and posters: `transition: transform <duration> <timing>, box-shadow <duration> <timing>, border-color <duration> <timing>;`
   - For inputs: `transition: background <duration> <timing>, border-color <duration> <timing>;`
2. At the end of `resources/styles/steam-theme.css`, append:
   ```css
   @media (prefers-reduced-motion: reduce) {
     *, *::before, *::after {
       animation-duration: 0.01ms !important;
       animation-iteration-count: 1 !important;
       transition-duration: 0.01ms !important;
       scroll-behavior: auto !important;
     }
     .app-ambient-backdrop {
       filter: blur(48px) saturate(140%) brightness(0.42) !important;
       transform: none !important;
     }
   }
   ```
3. Run verification:
   `npm test`

## STOP conditions
- If `npm test` fails or throws syntax errors.
