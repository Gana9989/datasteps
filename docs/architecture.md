# DataSteps 2.0 architecture and delivery plan

## Phase 1 audit

The baseline is Git revision c7be732. Next.js exports a static App Router site. Vercel runs npm run build and publishes out. The home page reads the five-module manifest and JSON files at build time. The browser owns lesson state, Monaco models, progress, daily study and animation playback. The Pyodide worker has its own validation and timeouts. Preparing the course executes each Python example and reference answer, except Broadcasting which uses its own NumPy worker harness.

The baseline passed TypeScript, 11 Node tests including subtests, the 28-lesson preparation suite and 19 additional challenge cases. The Broadcasting harness covers the remaining lesson. Together these cover 29 lessons and 88 guided examples. The original repository has no lint command.

The existing renderer and validator expect Python variables and charts. Adding SQL to that catalog would run the wrong adapter and change the meaning of existing progress percentages. The new /sql/ route can be opened independently. Its JSON content, SQLite engine, replay renderer and scoring logic have separate responsibilities. Both courses use Monaco, the brand, theme tokens, practice flag and progress helpers. SQL stores its own IDs and cursor. The original lesson IDs, study queue and theme key remain valid.

## Statistics Lab

The static `/statistics/` route reads the ordered JSON lessons at build time. The browser holds an editable dataset and a code draft for each lesson during the visit. An experiment sends observations and settings to a dedicated worker. Each response carries a request number so a late result cannot replace a newer one. The page offers recovery if the worker fails or a calculation takes over 12 seconds. No marks or answers need to be submitted to an application server.

The experiment consumes the worker’s numerical report. Shared SVG components in `components/charts/Plots.tsx` handle scales, ticks, geometry, accessible descriptions and animation. Reduced motion sets transition duration to zero. Both labs share the workspace CSS and keyboard-adjustable divider. The Statistics Lab loads Monaco and the separate Pyodide worker on the Code step. The checker executes the learner’s code in a fresh namespace per dataset and compares the finite numeric result with a target computed in TypeScript, using a relative tolerance of 1e-7 and absolute tolerance of 1e-9. Inputs are capped at 12,000 code characters. The shared execution timeout is 20 seconds. Like the other client-side exercises, these are practice checks and cannot secure an exam or enforce a hard browser memory ceiling.

### Calculation conventions

- The dataset contains fictional student marks. Modes include every tied maximum when a mark repeats. A class of distinct marks displays no repeated mode.
- Population variance and covariance divide by n. Sample estimates divide by n − 1. Standard deviation is the square root of the corresponding variance. A constant column makes Pearson correlation undefined, so the correlation exercise waits for variation in both variables.
- The box uses the [linear quantile convention](https://numpy.org/doc/stable/reference/generated/numpy.quantile.html) with position (n − 1)p. Points strictly beyond either 1.5 IQR fence are flagged. Whiskers end at the most extreme unflagged observations, following the [NIST box plot description](https://www.itl.nist.gov/div898/handbook/eda/section3/boxplot.htm).
- Histogram intervals include the left edge. Only the last interval includes its right edge of 100. Sampling uses a seeded Fisher–Yates shuffle without replacement. Editing a score preserves the selection for that draw. The seed makes the exercise reproducible.
- The hypothesis lesson uses a [one-sided exact binomial test](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.binomtest.html). A pass is a score of at least 80. The null assumes independent trials with a common pass probability of 0.5. Sum the probabilities from the observed pass count through n and reject when p ≤ α. The significance slider changes the decision threshold, leaving the p-value unchanged.

### Completion and compatibility

A lesson records its current section and passed tasks using the existing progress helper with a `statistics:` ID prefix. Section 0 is Explore, 1 records a correct prediction and 2 records a passing program. Both tasks are required. The SQL and Python cursors, completion totals and daily queue retain their keys. In practice mode these updates stay in memory. Tests use a simulated storage object with pre-existing records, check the chart geometry for known inputs and run real Python against the default, edited and alternate datasets.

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
