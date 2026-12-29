# Changelog

## DataSteps 2.0 · Phase 7 · Workspace, accessibility and performance

- Added Study settings to the dashboard and all six workspaces. Choose larger text, higher contrast, manual playback or a simpler editor. Keyboard users can skip to the lesson without losing its link.
- Added adjustable desktop panels and quick panel navigation on smaller screens. The phone editor supports Python and SQL, with insertion buttons and the same challenge checker as the desktop editor.
- Deferred Python startup until Run. Stop cancels a pending download or running calculation, and a timed-out worker is released. Ready workers can run subsequent examples.
- Added tests for settings, replay, resizing and the Python worker lifecycle. Extended all 42 guided SQL examples to check manual playback. Added a [static export check](README.md#verify-and-deploy) for all seven routes and their initial script sizes.

## DataSteps 2.0 · Phase 6 · Personalized dashboard and optional accounts

- Added a dashboard across all six workspaces. The skill map tracks nine modules, 68 lessons and five projects. Daily goals, a week of activity, streaks, six achievements, revision links and a filtered history use real progress and checked attempts.
- Added versioned JSON backups, preview before import, a previous copy for recovery and merging that keeps completed work. Existing guest progress counts without inventing older attempts. CSV data and editor drafts stay out of progress records.
- Added an optional MySQL account service with private sign-in keys, key replacement and explicit cross-device sync. Static deployments retain local study, export and import without accounts.
- Improved local tutor comparisons when learners ask about two named topics together. Added dashboard, storage, privacy and account tests, including a separate two-device MySQL integration suite. See the [dashboard guide](README.md#personalized-learning-dashboard).

## DataSteps 2.0 · Phase 5 · DataSteps Tutor

- Added a keyboard-accessible tutor to the course, SQL, Statistics, projects, Data Explorer and Machine Learning. Open the sparkle button for a hint, an explanation of the current code, help with a failed run or a revision suggestion.
- Added local question matching and three practice variations for each of 74 topics. Tutor practice leaves the learner's saved challenge results unchanged.
- Added optional browser AI and a separate Vercel function for online questions. Online help stays off until the server credentials and shared rate limits are configured. Learners review and approve each request individually. Uploaded CSV data stays in the browser.
- Added 12 tutor tests for local help, practice, revision, request handling, privacy and service limits. See the [tutor guide](README.md#datasteps-tutor) and [service design](docs/architecture.md#datasteps-tutor).

## DataSteps 2.0 · Phase 4 · Interactive Machine Learning Lab

- Added 13 JSON lessons at `/ml/` with a model experiment, a prediction question and a checked Python task in each. The lab reuses the 48 synthetic student records from the guided projects.
- Added live regression lines, classification regions, nearest-neighbor votes, tree paths, clustering rounds, training and test comparisons, and a selectable confusion matrix. The record table shows overlapping students and their model outputs.
- Added independent local progress, deep links, practice mode and keyboard controls. Statistics and ML share the lesson shell and worker lifecycle. The editor stays open while calculations update. Search handles Enter without reactivating the search button.
- Verified all 111 Node tests including 21 ML tests, the 28-lesson Python preparation suite and 19 additional challenge checks. The Node tests cover broadcasting separately. The ML suite checks correct, incorrect and constant answers, reference predictions, reduced motion and progress isolation.
- The colored decision regions are sampled approximations. Scores use individual records at their exact coordinates. See the [usage guide](README.md#interactive-machine-learning-lab) and [model conventions](docs/architecture.md#machine-learning-lab).

## DataSteps 2.0 · Phase 3 · Data Explorer and guided projects

- Added five guided projects at `/projects/` with 340 synthetic records, 15 checked pandas and NumPy tasks, downloadable samples and final insights. The topics cover sales, student performance, churn, home prices and exploratory trip analysis.
- Added a local CSV workspace at `/explorer/` with column profiles, missing-value counts, filters, sorting, paginated rows, grouped bars, histograms and scatter plots. Files are limited to 2 MiB and processed in a separate browser worker.
- Shared the numeric editor and Python checker with Statistics Lab. All project tasks use two datasets. Progress is isolated from the original courses, daily practice and revision queues.
- Added keyboard-accessible controls, reduced-motion chart updates, responsive navigation and mobile shortcuts. See the [usage guide](README.md#guided-projects) and [architecture](docs/architecture.md#guided-projects-and-data-explorer).
- Verification passed for 90 Node tests including 25 new cases, the Python preparation suite for 28 lessons, 19 additional challenge checks, targeted lint, TypeScript and the static build. The Node suite covers broadcasting separately.
- The CSV viewer accepts UTF-8 data. Only the bundled examples are used for Python exercises. Imports and editor drafts are temporary. The prediction examples use synthetic observations and small fixed test groups.

## DataSteps 2.0 · Phase 2 · Interactive Statistics Lab

### Learning experience

- Added 12 lessons at `/statistics/` on center, spread, outliers, probability, distributions, sampling, association and an exact hypothesis test. Each lesson has an editable experiment, a prediction with feedback and a checked Python exercise.
- Added live column plots, histograms, box plots and scatter plots. Students can edit paired observations, compare sample and population estimates, redraw samples and change decision thresholds.
- Added keyboard controls, responsive panels, topic search, accessible chart summaries and reduced-motion transitions. The original course and SQL Lab both link to the new lab.

### Architecture and compatibility

- Moved the shared lab layout and keyboard-resizable divider into common files. Added SVG plots and a dedicated statistics worker. The Python checker uses the existing Pyodide worker and checks both the edited data and another class.
- Kept separate progress keys for each course and preserved guest practice mode. Statistics data edits and editor drafts last for one page session. The original daily review schedule remains unchanged.

### Verification

- The Node suite passed 65 tests including 21 statistics checks. Coverage includes all 12 predictions and coding exercises, incorrect starters, edited data, known reference calculations, SVG positions, reduced motion, student identity and existing progress.
- The existing Python preparation suite passed 28 lesson checks and 19 additional challenge cases. The Node suite covers broadcasting. TypeScript, the targeted lint command and the static production build passed.
- See the [setup guide](README.md) for instructions and the [architecture notes](docs/architecture.md#statistics-lab) for calculation assumptions and limits.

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
