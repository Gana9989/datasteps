# DataSteps 2.0 architecture and delivery plan

## Phase 1 audit

The baseline is Git revision c7be732. Next.js exports a static App Router site. Vercel runs npm run build and publishes out. The home page reads the five-module manifest and JSON files at build time. The browser owns lesson state, Monaco models, progress, daily study and animation playback. The Pyodide worker has its own validation and timeouts. Preparing the course executes each Python example and reference answer, except Broadcasting which uses its own NumPy worker harness.

The baseline passed TypeScript, 11 Node tests including subtests, the 28-lesson preparation suite and 19 additional challenge cases. The Broadcasting harness covers the remaining lesson. Together these cover 29 lessons and 88 guided examples. The original repository has no lint command.

The existing renderer and validator expect Python variables and charts. Adding SQL to that catalog would run the wrong adapter and change the meaning of existing progress percentages. The new /sql/ route can be opened independently. Its JSON content, SQLite engine, replay renderer and scoring logic have separate responsibilities. Both courses use Monaco, the brand, theme tokens, practice flag and progress helpers. SQL stores its own IDs and cursor. The original lesson IDs, study queue and theme key remain valid.

## Statistics Lab

The static `/statistics/` route reads the ordered JSON lessons at build time. The browser holds an editable dataset and a code draft for each lesson during the visit. An experiment sends observations and settings to a dedicated worker. Each response carries a request number so a late result cannot replace a newer one. The page offers recovery if the worker fails or a calculation takes over 12 seconds. No marks or answers need to be submitted to an application server.

The experiment consumes the worker’s numerical report. Shared SVG components in `components/charts/Plots.tsx` handle scales, ticks, geometry, accessible descriptions and animation. Reduced motion sets transition duration to zero. Both labs share the workspace CSS and keyboard-adjustable divider. The Statistics Lab opens the editor on the Code step. The first Run starts its Pyodide worker. The checker executes the learner’s code in a fresh namespace per dataset and compares the finite numeric result with a target computed in TypeScript, using a relative tolerance of 1e-7 and absolute tolerance of 1e-9. Inputs are capped at 12,000 code characters. The shared execution timeout is 20 seconds. Like the other client-side exercises, these are practice checks and cannot secure an exam or enforce a hard browser memory ceiling.

### Calculation conventions

- The dataset contains fictional student marks. Modes include every tied maximum when a mark repeats. A class of distinct marks displays no repeated mode.
- Population variance and covariance divide by n. Sample estimates divide by n − 1. Standard deviation is the square root of the corresponding variance. A constant column makes Pearson correlation undefined, so the correlation exercise waits for variation in both variables.
- The box uses the [linear quantile convention](https://numpy.org/doc/stable/reference/generated/numpy.quantile.html) with position (n − 1)p. Points strictly beyond either 1.5 IQR fence are flagged. Whiskers end at the most extreme unflagged observations, following the [NIST box plot description](https://www.itl.nist.gov/div898/handbook/eda/section3/boxplot.htm).
- Histogram intervals include the left edge. Only the last interval includes its right edge of 100. Sampling uses a seeded Fisher–Yates shuffle without replacement. Editing a score preserves the selection for that draw. The seed makes the exercise reproducible.
- The hypothesis lesson uses a [one-sided exact binomial test](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.binomtest.html). A pass is a score of at least 80. The null assumes independent trials with a common pass probability of 0.5. Sum the probabilities from the observed pass count through n and reject when p ≤ α. The significance slider changes the decision threshold, leaving the p-value unchanged.

### Completion and compatibility

A lesson records its current section and passed tasks using the existing progress helper with a `statistics:` ID prefix. Section 0 is Explore, 1 records a correct prediction and 2 records a passing program. Both tasks are required. The SQL and Python cursors, completion totals and daily queue retain their keys. In practice mode these updates stay in memory. Tests use a simulated storage object with pre-existing records, check the chart geometry for known inputs and run real Python against the default, edited and alternate datasets.

## Guided projects and Data Explorer

Both `/projects/` and `/explorer/` render from the same static catalog. The server component reads the JSON briefs and the five synthetic tables during the build. No user file enters the export. The project sidebar, desktop divider, guest theme, practice mode and mobile navigation follow the lab layouts. The project ID in a link chooses the sample. File names and filter values stay out of the URL.

### Local CSV processing

The Explorer sends a browser File to a dedicated worker. File size is checked before reading. A strict UTF-8 decoder catches unsupported encodings. A bounded parser handles quoted fields, doubled quotes, embedded line breaks and comma, semicolon or tab delimiters. It validates header uniqueness, row width, row count and field lengths. The browser renders cell content as text. Only bundled synthetic tables have a CSV download action.

The worker caches the parsed table and a per-column type decision. A column is numeric when it has at least one observed value and every observed value is a supported decimal or scientific number. Display cells keep their source spelling. Filtering does not change inferred types. Each request returns the column profiles, an eight-row preview, aggregate chart data or up to 500 scatter points. Ascending and descending sorts put missing values last. Statistics use all rows that match every filter. Empty views show an explanation. Each request carries a sequence number and a 15-second timeout with a retry action.

### Project exercises

Exercise input is constructed exclusively from the selected project manifest and its bundled table. The CSV worker and the Python worker are separate. Opening a coding task loads the shared numeric editor. Consecutive tasks can reuse the Pyodide runtime. Each evaluation builds a fresh DataFrame and namespace for each of two cases. The second case omits rows with zero-based index congruent to 3 modulo 11. Each target differs across cases. The project suite checks independent Python solutions and rejects the starters and fixed constants. Local checks are for self-study.

The retail, student and trip projects practice aggregation, conditional selection and missing-data analysis. The churn project develops a support-ticket rule and compares it with an always-stay baseline on a held-out group. The housing project fits a line on training sales and compares mean absolute errors on test sales. These examples teach evaluation using fictional data. The conclusions apply only to their examples.

The progress helper stores the brief at step zero, passed task numbers in `visited` and the insight page after the last task. The `project:` namespace keeps course, SQL, statistics and daily review records separate. The data source, uploaded contents, filters and code drafts are never written to progress storage. No account service, migration or secrets are required.

## Machine Learning Lab

The static `/ml/` route reads 13 JSON lessons in catalog order at build time. Statistics and ML share the responsive lesson shell, search, panel divider, prediction feedback and editor. Model fitting runs in a dedicated worker. The worker imports the bundled 48-row synthetic student dataset directly. It never reads the user’s CSV. A 12-second timeout and request numbers handle stopped workers and stale results. Nearest-neighbor slider changes wait 45 ms to avoid a backlog of full maps. Python and Monaco load on the Code step.

### Training and prediction

- **Splits** use a seeded Fisher–Yates shuffle. The holdout size is the nearest whole number of rows to the selected percentage. The same seed produces the same ordering across the supervised models. Reset starts at seed 2, except Overfitting starts at 5. We estimate feature means and population standard deviations from training rows alone and use a scale of one for a constant feature. See [avoiding data leakage](https://scikit-learn.org/stable/common_pitfalls.html#data-leakage).
- **Linear regression** predicts math from hours by ordinary least squares. The slope offset pivots the line about the training means. Reported errors are mean absolute errors. Predictions are unconstrained and extrapolation can produce marks outside the observed range.
- **Logistic regression** predicts math ≥ 70 using standardized hours and attendance. The TypeScript implementation runs 500 full-batch gradient updates from zero with learning rate 0.4 and L2 gradient coefficient 0.02 on slopes only. At or above the cutoff the prediction is positive. Evaluation lessons use this model.
- **K-nearest neighbors** uses Euclidean distance with optional standardization, uniform votes and an odd k. Name order breaks exact distance ties. **Decision trees** greedily minimize weighted binary Gini impurity at midpoints between successive distinct values. They stop at the depth limit, a pure leaf or no improvement. A tied leaf predicts positive.
- **K-means** uses all students, both standardized input features and no marks. A seeded row and successive farthest points initialize the centers. Each round averages the assigned rows and reassigns them. Empty groups retain their centers. Training stops when assignments stabilize or the round limit is reached. Inertia is the sum of squared standardized distances to the assigned centers.
- **Evaluation** counts test examples with actual class on rows and predicted class on columns. Accuracy counts the diagonal over all cases. Precision divides true positives by predicted positives. Recall divides them by actual positives. F1 divides twice the true positives by that same quantity plus both types of errors. Undefined ratios display zero. See the [matrix convention](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.confusion_matrix.html) and [F1 definition](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.f1_score.html). These are small teaching examples. Tuning against a displayed test split is exploratory and requires fresh data before estimating real performance.

### Rendering, exercises and progress

The worker samples decision regions on a 96 × 64 grid of cell centers over 0–12 hours and 60–100% attendance. SVG fills approximate the boundaries. Student and query predictions use their exact input coordinates, including on a boundary. The record table exposes the underlying values when points overlap. Framer Motion moves the line, query point and cluster centers with a zero-duration option for reduced motion.

The numeric checker runs the supplied Python twice in fresh scopes, once on the live inputs and once on a different fixture. Only the input variables are added to the learner’s namespace. The second fixture changes if its target would coincide with the live result. Passing both the prediction and code steps saves completion under `datasteps:v1:ml:<id>`. The last topic uses `datasteps:ml:current`. The practice flag isolates learning progress. No backend, credentials, external model or new package is required.

## DataSteps Tutor

Each workspace supplies a topic, the current task and the available editor or execution context to a shared launcher. The panel loads on demand. The lesson and its worker remain mounted during a question. Native dialog focus handling, Escape, a scrollable body and reduced motion keep the same interaction available across screen sizes.

The local coach in `lib/tutor/` matches questions to lesson terms and common learner intents. It can explain a line, diagnose an error, give progressively more specific hints and recommend revision from existing progress. The drills in `content/tutor/drills.json` cover 74 topics with three variations each. These checks use their own temporary state. They never write course results. A browser with an available [Prompt API model](https://developer.chrome.com/docs/ai/prompt-api) can answer on the device. If the model is absent or fails, the lesson material remains available.

### Online request boundary

1. Opening online review checks `GET /api/tutor` without submitting lesson content. The learner reviews the exact text and explicitly chooses any code or error excerpt. The client filters common credentials and caps excerpts at 1,600 and 400 characters respectively. Filtering cannot detect all sensitive content. No file, table, progress history or prior conversation is attached.
2. The [Vercel function](https://vercel.com/docs/functions/functions-api-reference) requires the configured HTTPS origin, same-origin JSON, single-use consent and a bounded set of strings. It rejects bodies over 10,000 bytes, unexpected fields and text that fails the same filter. Missing configuration, invalid proxy addresses and quota service failures disable online requests.
3. Neon stores expiring HMAC keys and counts. The per-minute key includes the caller's IP. The table receives neither the address nor the question. The limit is five requests per minute per IP and 200 per UTC day across the deployment. Installations without Neon can use an [Upstash transaction](https://upstash.com/docs/redis/features/restapi#transactions) for the counters.
4. In semantic mode, the Vercel function encodes the reviewed question and optional excerpts using [MiniLM](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) with [quantized ONNX weights](https://huggingface.co/Xenova/all-MiniLM-L6-v2) under Apache 2.0. The build checks the model files against pinned digests and indexes the lessons and additional examples. At request time the function ranks explanations by vector similarity with a topic and vocabulary adjustment. It never executes student code or stores a conversation. No question is sent to the model host.
5. In Qwen mode, MiniLM first retrieves a reference with extra weight on the active lesson. Qwen3.5-0.8B uses the reference and the reviewed request to generate up to 96 tokens. It runs on one CPU thread with a fresh context for each request. Only weights are shared. A separate Neon counter limits generation to 15 attempts per UTC day across the deployment. An instance already generating a response serves the matching course note immediately. A 24-second cancellation signal bounds inference, and the function has a 45-second limit. Model startup and retrieval also consume hosting resources. Monitor the team's [shared Hobby allowance](https://vercel.com/docs/plans/hobby).
6. The client distinguishes generated answers from retrieved notes using a server-supplied source. For optional OpenAI responses, the Vercel Gateway or direct OpenAI path requests a bounded response with `store: false` and no tools. The server verifies that the approved destination still matches the active mode. Changing the provider requires a fresh review. Review [provider data controls](https://developers.openai.com/api/docs/guides/your-data/) before enabling this integration. Secrets and provider errors stay off the client.

The tests in `tests/tutor.test.mjs` exercise local behavior and service boundaries with simulated providers. A static-only deployment has no function. It uses local help. See the [configuration guide](../README.md#database-and-ai-configuration) for deployment checks.

## Learning dashboard and accounts

The static `/dashboard/` route reads only the small manifest and saved data. The asset script builds `content/dashboard.json` from the course order, lesson JSON and project tasks. It uses the existing unprefixed course IDs and the `sql:`, `statistics:`, `ml:` and `project:` namespaces. The dashboard needs no Python, SQLite, editor or user CSV.

### Guest storage and merging

The dashboard reads existing `datasteps:v1:*` lesson entries and `datasteps:study:v1` in place. The UI leaves missing timestamps unknown. The newer `datasteps:goal:v1` and `datasteps:attempts:v1` entries record a timestamped goal and a list of UUIDs, scores, lesson IDs, task indices and local days. A challenge contributes once per day to the daily goal, even when run more than once. The streak can end yesterday while today's practice is still open. Practice mode excludes writes. Badges use recorded study data.

For backups and sync, the shared [schema](../lib/dashboard/model.mjs) rejects unknown fields, unknown lessons, invalid indices and duplicate attempt IDs. A merge unions visited steps and completed items, derives missing combined checkpoints for multipart lessons, preserves the latest goal and step position, and prefers a solved daily plan to an unsolved plan on the same day. Review records use the latest review day and activity time. Browser restores save a prior snapshot in `datasteps:before-merge:v1` and roll back writes on storage failure. The merge rejects a result above 5,000 distinct attempts. Export periodic copies for longer histories.

### Optional account service

The separate Vercel function uses private accounts with a random 32-byte access key. The database stores a digest and opaque account ID. The active key stays in the sync dialog's memory, and closing it ends access. The API accepts same-origin HTTPS JSON POSTs with a 1 MiB body limit and bearer authorization for existing accounts. It limits account creation to six per IP per hour and other POSTs to 30 per IP per minute. It stores HMAC-derived quota buckets with expiry.

The [Neon adapter](../lib/dashboard/neon.mjs) loads the user's snapshot in one PostgreSQL query. After validation and merge, one statement writes the account, lesson checkpoints, new attempts and achievements if both the access digest and revision still match. A concurrent update causes another read and merge, up to four tries. Key replacement immediately invalidates stale writes. Both database options use the same browser data format.

The [MySQL schema](../db/schema.sql) relates users and lessons through progress and attempts. The server updates the goal, daily plan, lesson checkpoints and earned badges in one transaction. An account row lock serializes concurrent merges, and a composite primary key prevents duplicate attempts. Only the authenticated account can sync its own records. Learning data is self-reported and suitable for personal study. This is not a gradebook. [Setup and integration tests](../README.md#mysql-deployment) are independent of online tutor settings.

## Workspace preferences and performance

The dashboard and learning routes share a settings dialog. A small pre-render script applies the text size, theme and contrast before hydration. The React store in `lib/workspace.ts` keeps tabs in sync through storage events. The four flags use `datasteps:workspace:v1`. Desktop dividers save dimensions under `datasteps:panels:v1:<workspace>:<dimension>` when an adjustment is committed. A ResizeObserver keeps saved preferences within the current layout limits. Resetting the layout leaves course progress and display preferences intact.

Both editors receive controlled text, so changing editor mode preserves the current draft. Phones and primary touch pointers use a native text area. The Monaco loader only needs to fetch editor assets when the full editor mounts. Learning content, simulation, checking and progress do not depend on which editor was chosen.

The shared Python hook starts idle. Run queues one job, creates a worker if needed, and sends the code and exercise specification once the worker reports readiness. The startup limit is 60 seconds. Package loading has a separate 120-second timeout, followed by a 20-second execution limit. Stopping, unmounting or timing out releases the worker and ignores late messages. A later run can retry. A separate export check verifies initial script budgets, links to local assets and the presence of the required runtimes without loading them in a browser.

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

Guest learning continues to work from the static export. Keep learner code on device unless the learner opts to share a specific excerpt with the tutor.
