# DataSteps 2.0 architecture and delivery plan

## Phase 1 audit

The baseline is Git revision c7be732. Next.js exports a static App Router site. Vercel runs npm run build and publishes out. The home page reads the five-module manifest and JSON files at build time. The browser owns lesson state, Monaco models, progress, daily study and animation playback. The Pyodide worker has its own validation and timeouts. Preparing the course executes each Python example and reference answer, except Broadcasting which uses its own NumPy worker harness.

The baseline passed TypeScript, 11 Node tests including subtests, the 28-lesson preparation suite and 19 additional challenge cases. The Broadcasting harness covers the remaining lesson. Together these cover 29 lessons and 88 guided examples. The original repository has no lint command.

The existing renderer and validator expect Python variables and charts. Adding SQL to that catalog would run the wrong adapter and change the meaning of existing progress percentages. The new /sql/ route can be opened independently. Its JSON content, SQLite engine, replay renderer and scoring logic have separate responsibilities. Both courses use Monaco, the brand, theme tokens, practice flag and progress helpers. SQL stores its own IDs and cursor. The original lesson IDs, study queue and theme key remain valid.

## Incremental plan

| Phase | Scope | Verification before release |
| --- | --- | --- |
| 1 | SQL basics, six join patterns and analytical queries. Ship a self-hosted SQLite WASM worker, synthetic tables, guided replays, challenges and a query workspace. | Check every step, reference output, incorrect and correct answers, worker cancellation, progress continuity and responsive layouts. |
| 2 | Build chart primitives and editable numeric series for descriptive statistics, distributions, sampling, association and hypothesis tests. | Compare samples, populations, empty and constant series and inference examples with known values. |
| 3 | Add local CSV ingestion, column profiles, filters and charts. Use five project manifests for retail, students, churn, housing and exploratory analysis. | Test encoding, missing values, size limits and each project checkpoint against documented data. |
| 4 | Run regression, classification, clustering and model evaluation in workers with seeded splits. | Check predictions, boundaries, confusion matrices and metrics against small reproducible fixtures. |
| 5 | Offer local hints first. An optional service can accept consented snippets, redact secrets and enforce per-user and payload limits. | Verify consent, denial, rate limits, outage behavior and that no client asset includes keys. |
| 6 | Add a guest dashboard, export and import, then optional authenticated sync through a separate API backed by MySQL. Model users, lessons, progress, attempts and achievements with stable IDs. | Check offline use, legacy migrations, conflict resolution, access control and account recovery. |
| 7 | Refine panel resizing, navigation, keyboard and touch interactions, loading budgets and release checks. | Exercise all routes on multiple viewport sizes, check reduced motion and verify the branch deployment before promotion. |

Future services require independent deployment and authorization. Guest learning must continue to work from the static export. A future import should retain the original local copy, merge completed lessons monotonically and deduplicate attempts by ID. Keep learner code on device unless the learner opts to share a specific excerpt with the tutor.
