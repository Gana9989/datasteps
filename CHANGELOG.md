# Changelog

## DataSteps 2.0 · Phase 1 · Visual SQL Lab

### Learning experience

- Added a guest-accessible SQL Lab at `/sql/` with 14 lessons, 42 executable examples and 14 checked challenges. The original 29-lesson Python course remains at `/`.
- Added animated row tracing, grouped highlights, unmatched-row markers and NULL examples for inner, left, right, full outer, cross and self joins.
- Added a SQL playground with four synthetic databases, schema previews, editable queries and SQLite versus MySQL guidance.
- Added local hints, result comparisons, keyboard shortcuts, desktop panel sizing, light and dark modes, and reduced-motion playback.

### Architecture and compatibility

- Added a local SQLite WASM worker with read-only queries, size limits, cancellation, timeout recovery and repeatable fixtures. The build generates challenge targets from reference queries.
- Reused the original Monaco setup and theme. SQL progress has separate storage keys, so the original course, daily routine and revision totals keep their previous meaning.
- Preserved the static export and existing production branch. See the [architecture plan](docs/architecture.md) and [setup guide](README.md).

### Verification

- The baseline passed 11 Node tests. Phase 1 adds 33 SQL and compatibility tests. Each new challenge has a failing starter and a passing answer checked against independent reference rows.
- The Python preparation suite checks 28 lessons and 19 additional challenge cases. The Node suite covers NumPy broadcasting separately.
- Lint covers the new and modified application files. TypeScript and the production build cover the full app.

### Boundaries

The SQL checker is intended for self-study. It tests two data variants and required operations. Only guided statements have author-provided input links. MySQL examples run locally in SQLite. Accounts, an AI service, cross-device sync and the other proposed labs are outside Phase 1.
