# DataSteps

[Open the course](https://datasteps-learn.vercel.app/) · [Practice without saving](https://datasteps-learn.vercel.app/?practice=1) · Designed by [ganasai](https://www.linkedin.com/in/jogi-gana-sai-surya-b6bb36315/)

The original course has 29 lessons and 88 animated examples across Python, NumPy, pandas, Matplotlib and Seaborn. The Visual SQL Lab adds 14 lessons and 42 guided queries. The Statistics Lab adds 12 interactive experiments with prediction questions and Python exercises. The Machine Learning Lab adds 13 lessons that train models on synthetic student data. All 68 lessons include a coding challenge and work in guest mode. Five guided projects add 15 Python tasks. The Data Explorer opens local CSV files in the browser.

See the [architecture and phased plan](docs/architecture.md) and [changelog](CHANGELOG.md). The production link follows `main`. To try a feature branch, open its Vercel preview or run it locally.

## Try the course

Choose a lesson from the course outline or search with Ctrl / Cmd + K. The first visit opens Variables. Later visits restore the last lesson and step. The course uses the browser’s local storage for progress and theme. For a practice run on a shared device, add `?practice=1` to the address. This starts a fresh session and leaves saved lesson progress untouched. Refreshing ends that practice run. Each device and website address has its own progress.

- Play animates the calculation. Step advances one frame. The reset icon next to Step returns to the whole diagram. Select a cell to inspect it and use the zoom controls to enlarge small labels.
- Next step and Back move between explanations. Select the flag to jump to the challenge.
- Run code or Ctrl / Cmd + Enter executes the editor in a fresh Python namespace. Stop interrupts the worker. Computation has a 20-second limit, with a separate wait for package downloads.
- Run & check evaluates the actual values, tables or plotted elements. Some tasks also require practicing a specific operation. Correct answers mark the lesson as complete. The checker is for self-study.
- Playground keeps a separate draft for each lesson during this visit. The diagrams follow the selected lesson’s input names, dimensions and operations. The guided examples are designed for small data. The console shows printed text and exceptions.

## Set up your workspace

Open **Study settings** in the header or press **?** outside an input. Larger text and higher contrast apply to the dashboard and workspaces. Manual playback lets you decide when course and SQL replays start. System reduced motion also disables automatic replays. You can still use Play and Step.

- **Desktop** — Drag the upright divider to give more space to the visual or the editor. Drag the horizontal divider above the editor to resize the explanation. Tab to either divider and use the arrow keys. Home and End select the limits. Enter or a double-click restores the default. Reset panel sizes clears saved dimensions for all workspaces.
- **Phone and tablet** — The bottom bar jumps to the visual, guide and editor when available. Use Settings for display options. On phones and touch devices, the simple editor offers quick insertion for indentation, paired characters and SQL keywords. You can also choose it on desktop.
- **Keyboard** — Tab to the skip control to go directly to the learning content. Alt + 1, 2 or 3 focuses an open visual, guide or code panel outside a text field. Escape closes the settings dialog.
- **First run** — The Python runtime and NumPy load when you run code. The first run can take longer on a slow connection. Stop cancels loading or execution. Once ready, the editor can reuse its worker for later runs.

Layout and study settings belong to this browser, including in practice mode. They stay separate from learning progress, backups and account sync.

## A five-minute routine

1. Open **Today** and predict the result of a short example. Choose again if you miss it. There is a warm-up for each of the 29 lessons.
2. Select **Start coding** for a four-minute exercise. You get a topic that is due for review or a lesson you can try next. The timer pauses when the page is hidden. You can keep coding after five minutes.
3. Run your code. Choose **Compare** after an incorrect result to see what changed, from a single mark or table heading to an entire chart. Python errors include advice for fixing the code.
4. Open **Today → Smart revision** to retry missed topics first. A correct coding answer schedules a review for tomorrow. Further successful reviews extend the interval to 3, 7, 14 and then 30 days. Practicing early preserves the next due date.

The plan changes at local midnight. Daily progress and the review queue stay in this browser alongside course progress. Code drafts last for the current visit. Practice mode keeps these changes in memory only.

## Visual SQL Lab

Choose **SQL Lab** in the header or open `/sql/`. For a concrete first exercise, open `/sql/?practice=1#left-join`, press **Step** three times, and watch what happens to Ben. He has no matching order, so the order ID is NULL. The next example counts only real order IDs.

- The first five lessons cover SELECT, WHERE, ORDER BY, GROUP BY and HAVING. Explore inner, left, right, full outer, cross and self joins, then subqueries, common table expressions and window functions.
- Click a value in the first result column to trace a guided example. Play, pause, step, reset or zoom. With reduced motion enabled, Run shows the complete result immediately. Custom queries replay the returned rows. Input tracing is reserved for exact guided queries with validated source links.
- Use **Tables** to inspect the database. **Playground** switches between synthetic student, sales, employee and e-commerce datasets. A new in-memory database is created for each run. Editor drafts last until you reload or leave the page.
- Use Ctrl or Cmd + K to search, Escape to dismiss a dialog, and Ctrl or Cmd + Enter to run. Drag the desktop divider or focus it and use the arrow keys. Enter resets its width. Use the horizontal divider to adjust the explanation height.
- Select the flag, read the prompt, then **Run & check**. Compare the result with the target and use the hint. Each check considers column names and order, duplicate rows, NULLs, required operations and, where requested, row order. A second run includes an extra record in each table. These local checks are study aids and cannot prove equivalence for every possible database.
- SQL progress uses `datasteps:v1:sql:<id>` and `datasteps:sql:current`. The Python course keeps its existing keys, 29-lesson completion total and review schedule. Both share the theme. Practice mode leaves saved progress alone. A preview and production have separate browser storage.

## Interactive Statistics Lab

Choose **Stats Lab** in the header or open `/statistics/`. To experiment without changing progress, open `/statistics/?practice=1#mean`. Change Ava’s mark from 80 to 88. The total rises from 608 to 616 and the mean moves from 76 to 77. Try the same change in **Median** to see which statistic responds.

1. **Explore** the class data. Select a student, edit the number or use the slider. In scatter plots the second row holds study hours. Use + to add a student, − to remove the selected student and **Reset** to restore that lesson’s data. Work with 2–16 students, whole marks from 0 to 100 and whole study hours from 0 to 12.
2. **Predict** an outcome for the numbers in the question. Choose an answer to see an explanation. Each question has its own fixed example so it works after any edits to the chart.
3. **Code** a solution in Python. The guide shows the supplied variables for the current experiment. Assign one finite number to `result` and select **Run & check**. The checker uses the current inputs and a second class. Keep full precision. The variance, standard deviation and covariance exercises always ask for population values, even when comparing sample estimates on the chart.

The lessons cover mean, median, mode, variance, standard deviation, outliers, probability, distributions, sampling, correlation, covariance and hypothesis testing. Read the [calculation conventions](docs/architecture.md#statistics-lab) for details. The charts work independently of the Python download. A successful prediction and a successful Python check together complete one lesson, in either order.

Use Ctrl or Cmd + K for topic search, arrow keys on sliders and the panel divider, and Ctrl or Cmd + Enter in the editor. On small screens open the menu to switch lessons and scroll below the chart to find the guide. Code drafts and data edits last until you leave the page or reload. Only the current lesson, section and task completion are saved in `datasteps:statistics:current` and `datasteps:v1:statistics:<id>`. Daily practice and smart revision still cover the original Python course.

## Guided projects

Choose **Projects** or open `/projects/`. Read the brief, inspect the chart and sort the table by a column heading. Select **Start project** to open the first exercise. Use the same keyboard shortcuts as in the original course. On mobile, **Skip to project tasks** jumps past the data preview.

| Project | Synthetic observations | Question |
| --- | ---: | --- |
| [Retail sales](content/projects/retail-sales.json) | 72 orders | How do returns affect revenue and the best-selling category? |
| [Student performance](content/projects/student-performance.json) | 48 students | How do math marks compare across attendance groups? |
| [Customer churn](content/projects/customer-churn.json) | 96 subscribers | Does a support-ticket rule predict cancellations better than a simple baseline? |
| [House prices](content/projects/house-prices.json) | 64 sales | How much does floor area improve a price estimate on unseen homes? |
| [Exploratory analysis](content/projects/exploratory-analysis.json) | 60 trips | How do missing durations and long trips affect a typical travel time? |

Every project supplies a fresh pandas DataFrame called `df`, pandas as `pd` and NumPy as `np`. Fix the starter and assign one finite number to `result`. Use **Run & check** to test against the full project dataset and a second selection of rows. Filters change the visual preview only. Keep full precision in your code. The three checks unlock an interpretation and a suggested next step. Download a sample with the arrow beside its filename.

**Progress** is stored under `datasteps:v1:project:<id>` and `datasteps:projects:current`. Drafts remain in memory for the current visit. Open `/projects/?practice=1#house-prices` to try a project without saving. Project progress is independent of the existing courses.

## Data Explorer

Open `/explorer/` or choose **Explore data** from a project. Use a sample, press **Import CSV** or drop a file on the file picker button. The Explorer reads files in a local Web Worker. Imported records stay out of the Python exercises, browser storage and network requests. Remove a file or reload to discard it. Changing the sample also replaces the current file.

- Choose a UTF-8 `.csv` with unique, nonempty column headings. Use commas, semicolons or tabs. Double quotes can enclose separators and line breaks. Double a quote inside a quoted field. Fields are trimmed. Blank fields, NA, N/A and null are treated as missing regardless of case.
- The limits are 2 MiB, 10,000 rows, 60 columns, 200,000 data cells, 100 characters per heading and 4,096 per field. All limits apply together. An invalid record produces a message and a way back to the sample.
- **Filter** supports text matches, numeric bounds and missing or present values. Up to eight filters apply together. Click a column header to cycle through ascending order, descending order and the original order. Use **Reset view** to restore the starting chart and rows.
- **Column statistics** summarizes the filtered data. Numeric columns also show the sum, mean, median, extrema and population standard deviation. Missing entries are excluded. Mixed columns stay as text.
- Create category counts, sums, means, histograms and scatter plots. The chart caption reports omissions. Category charts show up to ten groups. Scatter plots show up to 500 evenly spaced pairs from the source order. The profiles use all matching rows, including rows outside the visible page.

Try [classroom.csv](tests/fixtures/classroom.csv). The mark column has two missing cells and a mean of 77.75. Filtering to marks of 80 or higher leaves Ava and Mia with a mean of 86.

## Interactive Machine Learning Lab

Choose **ML Lab** or open `/ml/?practice=1#logistic-regression` for an unsaved session. All models use the 48 synthetic students in the student performance project. The positive class means a math mark of at least 70.

- **Models** · Move the student on a plot or adjust hours and attendance with the keyboard. Tilt the regression line, move the logistic cutoff, change the number of neighbors, follow a decision tree or advance one clustering round at a time.
- **Training** · Change the test share and reshuffle. Switch between raw and standardized distances. In Overfitting, reset and compare depths 3 and 4. The extra split fixes two training errors and introduces one test error on this split.
- **Evaluation** · Select a confusion matrix cell to identify the matching students. For the default cutoff, four true positives, five true negatives, two false positives and one false negative give 75% accuracy. Compare precision, recall and F1 as you move the cutoff.
- **Inspect student records** shows the numbers behind overlapping dots. In the classification plots the background represents the model’s decisions. Point colors represent observed labels. Test rows are square and mistakes on the test set have a ring.

Answer the prediction and pass the Python exercise for credit. The Python checker uses the current inputs and a separate example. Settings and drafts stay in the tab until reloading or leaving the route. Lesson progress is separate from other courses. See the [model conventions](docs/architecture.md#machine-learning-lab) for how the lab fits and evaluates each model.

## DataSteps Tutor

Open the sparkle button beside search in any of the six workspaces. Use the three hints to work toward an answer, inspect a failed run in Debug, or read the editor one line at a time. Practice offers three short variations of the current topic. They do not mark the lesson complete. Review suggests a next step based on mistakes, saved progress and topics due for revision.

Ask works locally with the lesson material. On compatible browsers, the tutor can also use an already available [on-device model](https://developer.chrome.com/docs/ai/prompt-api). It never starts a model download. Check generated explanations against the lesson and run your code to verify them.

For online help, type a question in **Ask**, then choose **Review for online AI**. The review names the service and shows what it will receive. Select code or the last error only if you want to include those excerpts. Remove sensitive information before sharing. **Send once** applies only to that request. The tutor never attaches an uploaded CSV. Closing the review keeps the question local.

The online tutor uses MiniLM to find a course explanation, then Qwen3.5 generates a short hint for your question. Both run on the DataSteps server. The online tutor works for guests and requires no learner account, API key or model download. Generated hints can contain mistakes. Open **Compare with course notes** to see the original explanation and a practice question without another request.

The hosted tutor allows **15 generated replies per learner per UTC day**, shared across lessons. The review and answer show the balance. A signed, first-party, HTTP-only cookie identifies a guest browser until midnight UTC. Separate browsers get independent guest balances even on the same Wi-Fi. Clearing cookies or using another browser creates a new guest identity. Sign in to the same sync account on each device to use one account allowance for the rest of that UTC day. The daily identifier cannot access progress or sign you in. Closing the sync dialog discards the sign-in key and leaves the daily counter linked until midnight.

Only successful generated replies count. Busy, invalid or timed-out generations and course explanations do not use a reply. The counter is enforced in PostgreSQL, including simultaneous requests. Online requests are limited to five per minute per learner and 60 per minute per network address. The hosted model also reserves time against a rolling 31-day budget of three estimated CPU-hours to protect the shared [Hobby plan](https://vercel.com/docs/functions/usage-and-pricing). Other project usage and hosting limits can affect availability. When the personal limit is reached, the online tutor can still show course notes. If hosting capacity is full, use local hints.

## Personalized learning dashboard

Open `/dashboard/` with the four-panel icon in any workspace. The **Skill map** spans the five original modules, SQL, Statistics, Machine Learning and Projects. Expand a module to see individual lessons, current skills and review links. Each of the 68 lessons and five projects is worth one completion. Data Explorer is open practice.

- **Daily goal** counts different coding challenges passed on the learner's local calendar day. Set a target of one to five. Each project task counts separately. One passing challenge keeps a streak going. The five-minute challenge remains available from here.
- **Up next** prioritizes a missed task, work in progress, due reviews and new material. A completed lesson stays complete when it comes up for revision.
- **History** shows new graded attempts by module. Earlier versions saved completion and review information without a full attempt history. The dashboard keeps those completions. The timeline and streak use recorded attempts only. Practice mode, tutor drills and playground runs do not create entries.
- **Backup** exports a versioned JSON file. On another device, choose Backup, pick the file and confirm the merge. The browser saves a downloadable copy of its previous progress before the merge. Keep external backups before clearing browser storage. Imports accept up to 1 MiB and combined histories up to 5,000 attempts. Local history keeps the most recent 5,000 attempts.

### Optional accounts and cross-device sync

Guest learning and file transfer work without a backend. On a configured deployment choose **Sync → Create account** and save the private sign-in key in a password manager. Anyone with the key can access and change this account. No email is collected and a lost key cannot be recovered. If you lose access, you can still export local progress and start a new account. Sign in with a working key to replace it and invalidate the old one.

**Sync now** explicitly combines this browser's progress with the account. Use it again on the other device. Closing the dialog signs you out. Progress remains on the device, so avoid syncing on shared computers. Code, uploaded data, tutor text, theme preferences and the sign-in key are excluded from backups and sync.

### Production setup with Neon

1. Connect a dedicated Neon PostgreSQL database to the Vercel production environment. The integration provides `DATABASE_URL`. Keep previews separate.
2. From the linked project, run `vercel env run -e production -- node scripts/setup-neon.mjs --create` once on an empty database. On later catalog updates, run the command without `--create` to update the lesson records. The [schema](db/postgres.sql) and the catalog are applied together.
3. Set server-only `ACCOUNT_STORAGE=neon`, `TUTOR_MODE=qwen` and both `ACCOUNT_ORIGIN` and `TUTOR_ORIGIN` to the exact public HTTPS origin without a trailing slash. Set independent secret values with at least 32 random bytes each for `ACCOUNT_RATE_SECRET` and `TUTOR_RATE_SECRET`. Do not expose credentials to client code or save them in Git.
4. Deploy the repository root. Check both API availability endpoints on the configured origin, then test a real question and an account sync. Use a test account and avoid sending private information. `DS_TEST_NEON=1` enables `node --test tests/neon.integration.mjs` with a test database. This writes synthetic accounts, progress and quota counters.

The build prepares MiniLM in the ignored `.tutor` folder. To test it separately run `node scripts/tutor-index.mjs` followed by `node --test tests/semantic.integration.mjs`. For generation, enable Fluid compute with [large functions](https://vercel.com/changelog/vercel-functions-can-now-be-up-to-5-gb-in-package-size) and set `VERCEL_SUPPORT_LARGE_FUNCTIONS=1` and `NODE_LLAMA_CPP_SKIP_DOWNLOAD=true`. The build uses the CPU binary distributed through npm. It fetches and verifies [Unsloth’s Q4_K_M conversion](https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF) of [Qwen3.5-0.8B](https://huggingface.co/Qwen/Qwen3.5-0.8B) under [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0). With `TUTOR_MODE=qwen`, the production build tests real generation before deployment. Set `TUTOR_MODE=semantic` and redeploy for a smaller retrieval-only build.

### Alternative MySQL deployment

1. Use a dedicated MySQL 8.0.19+ database with TLS. Apply [db/schema.sql](db/schema.sql) once to an empty schema using a migration account. Give the runtime user SELECT, INSERT and UPDATE on the six DataSteps tables and DELETE only on `ds_quota`. Keep preview and production databases separate.
2. Set these server-only Vercel variables for the intended environment. Never use `NEXT_PUBLIC_` or check secret values into Git.

| Name | Value |
| --- | --- |
| `ACCOUNT_ORIGIN` | Exact HTTPS origin, without a trailing slash, for example `https://datasteps-learn.vercel.app` |
| `ACCOUNT_MYSQL_URL` | `mysql://USER:PASSWORD@HOST:3306/DATABASE` with URL-encoded credentials and the database's TLS hostname |
| `ACCOUNT_MYSQL_CA` | Optional PEM certificate chain for a private CA |
| `ACCOUNT_RATE_SECRET` | Independent random secret of at least 32 characters |

3. Redeploy the repository root with Vercel. `GET /api/account` reports configuration availability. Check database access by creating a test account and syncing twice from separate browsers. For a local integration test, supply `DS_TEST_MYSQL` as a mysql2 connection options JSON string for a disposable schema with the tables already created. Run `node --test tests/mysql.integration.mjs`. It inserts test accounts, achievements, attempts and rate buckets. Do not run it on learner data.

See the [dashboard architecture](docs/architecture.md#learning-dashboard-and-accounts) for merge rules and account limits.

## Database and AI configuration

SQLite runs locally through sql.js WebAssembly in a Web Worker. There are no database credentials, migrations, external SQL endpoints or AI keys to configure. A worker accepts one read-only SELECT or WITH statement, up to 12,000 characters, 24 columns and 100 rows. The SQLite allocator is limited to 24 MiB. The execution budget is three seconds after loading. Stop terminates the worker and the next query starts a fresh one.

**SQLite & MySQL** explains dialect differences for the current lesson. The MySQL 8 practice snippets execute on SQLite here. For example, the full-join lesson uses a left join plus unmatched orders with UNION ALL for MySQL. See the [SQLite SELECT reference](https://www.sqlite.org/lang_select.html), [MySQL join syntax](https://dev.mysql.com/doc/refman/8.4/en/join.html) and [MySQL window functions](https://dev.mysql.com/doc/refman/8.4/en/window-functions.html).

Guest progress stays in the browser. Local help needs no credentials, Redis instance or database. Static servers can serve the entire course, dashboard and local tutor from `out/`.

For optional OpenAI generation, set `TUTOR_MODE=gateway` only after verifying Vercel AI Gateway access to `openai/gpt-4.1-mini` and reviewing the team's spending limits. This uses the function's Vercel identity. Alternatively set `TUTOR_MODE=openai` with a direct OpenAI key. Both options may incur provider charges. Neon supplies the request limits when `ACCOUNT_STORAGE=neon`. Other deployments use Upstash.

Deploy the repository root on Vercel so the [function](api/tutor.mjs) is deployed alongside the static export. The following settings apply to direct OpenAI with Upstash. Never use a `NEXT_PUBLIC_` prefix or commit secret values.

| Variable | Value |
| --- | --- |
| `TUTOR_ORIGIN` | Exact HTTPS site origin without a trailing slash, such as `https://datasteps-learn.vercel.app`. Use the preview origin for a preview. |
| `OPENAI_API_KEY` | A project API key with access to the Responses API and `gpt-4.1-mini`. |
| `UPSTASH_REDIS_REST_URL` | HTTPS REST endpoint for a dedicated Upstash Redis instance, without a trailing slash. |
| `UPSTASH_REDIS_REST_TOKEN` | A token with write access to that instance for shared rate limits. |
| `TUTOR_RATE_SECRET` | An independent, randomly generated secret of at least 32 characters. |

Visit `/api/tutor` on that exact origin. An `available` value of `true` means configuration is present. Test one non-sensitive question to check the provider and quota store. Missing settings or unavailable services leave local help usable. Remove the server key and redeploy to disable online help. See the [service design and data handling notes](docs/architecture.md#datasteps-tutor).

## Run from source

Use Node.js 22 or later and npm. From the project folder run

```sh
npm ci
npm run dev
```

Open the local address printed by Next.js. For a different port use `npm run dev -- -p 51747`. The first start downloads the packages for the browser runtime and prepares the visual examples. Python runs in a Web Worker. No app account, database or remote execution service is needed.

## Verify and deploy

```sh
npm run assets
npm run lint
npm run check
npm test
npm run build
npm run verify:export
```

Assets are required before a standalone test run. Lint covers the labs, dashboard, tutor, shared course components and test files listed in the package script. TypeScript checks the project. Tests run both SQLite and Pyodide. For a quick SQL check after installation use `node scripts/sql-assets.mjs` and `node --test tests/sql.test.mjs`. After asset preparation use `node --test tests/statistics.test.mjs` for the Statistics Lab and `node --test tests/projects.test.mjs` for projects and CSV handling. Run `node --test tests/ml.test.mjs` for the ML models, charts, progress and Python checks.

After a build, `npm run verify:export` checks all seven pages for the skip control, landmark, required local files and a 900 KiB budget per page for uncompressed, statically linked scripts. It also checks for unexpected runtime preloads. This measures the exported files. Use a browser to verify interactive behavior and network timing.

Vercel is connected to the GitHub repository. Push a feature branch for a preview. Review `/`, `/sql/`, `/statistics/`, `/projects/`, `/explorer/`, `/ml/`, `/dashboard/` and the worker assets before merging. Updates to `main` deploy to the existing production domain. The checked-in `vercel.json` builds from the repository root with `npm run build` and publishes the static `out/` directory. No environment variables are required. Leave preview access controls in place.

The export also works on a static HTTP host at the root of an origin. Serve directory indexes, JavaScript modules and WASM with the correct MIME types. Serve over HTTP or HTTPS so the browser can load the worker. For example, run `python -m http.server 51748 --bind 127.0.0.1 --directory out` and visit http://127.0.0.1:51748/.

On Windows with Python installed, run **Open DataSteps.cmd** after building. The launcher serves the built folder locally and opens it in the default browser. Keep its window open during use.

## Structure

```text
app/                    Next.js page, layout and responsive styles
components/             Course outline, step guide, canvas, editor and SVG art
content/course.json     Module order and lesson titles
content/warmups.json    Daily prediction choices and explanations
content/datasets/       Shared student marks and team assignments
content/lessons/        29 individual Python course lessons
content/sql/            SQL order, four databases and 14 lesson JSON files
components/sql/         Result tables, playback, editor and lesson workspace
lib/sql/                Worker lifecycle, SQL types and progress keys
content/statistics/     Ordered catalog and 12 lesson JSON files
components/statistics/  Experiments, questions, controls and Python exercises
components/charts/      Responsive column plots, histograms, box plots and scatter plots
lib/statistics/         Dataset helpers, calculations, worker and exercise inputs
content/ml/             Ordered catalog and 13 ML lesson JSON files
components/ml/          Model controls, decision maps, test matrix and record table
lib/ml/                 Training routines, metrics, worker and exercise generation
content/projects/       Five briefs, objectives, guided tasks and synthetic datasets
components/projects/    Project guide, data table, filters and profile inspector
lib/projects/           CSV reader, profiling, worker protocol and exercise inputs
lib/                    Templates, progress, review scheduling, feedback and animation
public/workers/         Worker, data adapters, chart rendering and checks
scripts/assets.mjs      Stages Monaco, Pyodide and verified Python packages
scripts/prepare.mjs     Builds scenes and comparison targets with Pyodide
scripts/sql-assets.mjs  Stages SQLite and SQL highlighting, generates targets
tests/                  Reference answers, edge cases, feedback and revision tests
```

Ava, Ben and Mia are fictional. They have Math, Science and English marks. Groupby and Hue use two classroom teams. Missing values temporarily hides Ben’s Science score. The Merge lesson splits and reorders columns from the same records. With only three marks per subject, the distribution charts illustrate plotting techniques and do not support broad statistical conclusions.

## Lesson authoring

The build reads the course outline and the corresponding JSON files. Existing examples include [slicing](content/lessons/python/slicing.json), [broadcasting](content/lessons/numpy/broadcasting.json), [grouping](content/lessons/pandas/groupby.json) and [heatmaps](content/lessons/seaborn/heatmap.json).

1. Add the title to its module in `course.json`. Create `content/lessons/<module>/<id>.json` with a unique lowercase ID derived from the title by replacing spaces with hyphens.
2. Select a visual type. Use `grid` for scalars, lists, arrays, Series and DataFrames, `chart` for a Matplotlib figure, or `array-add` for broadcasting. Choose the input variable with `source`. Optional `extraSource` adds a second input.
3. Include a setup snippet for the grid or chart. Placeholders such as `{{matrix}}`, `{{names}}` and `{{records}}` expand from the shared dataset. Each of 3–5 steps contains a title, short explanation, runnable snippet and callout. Step settings can override the lesson’s animation or source.
4. Add the challenge prompt, starter, hint, success feedback and check. Grid snippets assign `result`. Chart snippets draw a figure. The expression check is trusted course code evaluated in Python with access to the exercise namespace, reference data and artist helpers. Only use lesson content you trust. Add a working answer to `tests/answers.json` so the build can generate the target result. The browser receives the rendered target data. Add a prediction to `content/warmups.json` with `code`, `prompt`, three `choices`, a zero-based `answer` and an explanation in `why`.
5. Run the asset and test commands. The checks compare initial scenes with real Pyodide runs, exercise every challenge with both a failing starter and a passing solution, and verify animation coverage.

Existing visual types need no new page code. A new visual model may require a renderer or worker adapter. The production build stages the locked Pyodide packages and the pinned Seaborn wheel from PyPI. After the build all required resources are served from the app’s own origin. The chart libraries load on first use. Caveat is included under its [SIL Open Font License](public/Caveat-LICENSE.txt).

## Add a SQL lesson

1. Put its ID in [the SQL catalog](content/sql/course.json). Create a matching JSON file using [LEFT JOIN](content/sql/lessons/left-join.json) as a template. Choose a database and input tables from [databases.json](content/sql/databases.json). The first column of each table is its primary key. The extra row is reserved for the second validation run.
2. Write three guided steps, each with an explanation, operation label, SQL and `links`. There is one link entry per output row and one key per input. For example, `[2, null]` marks an unmatched customer and `[1, [101, 103]]` highlights both purchases in a group. Use a deterministic sort for traces.
3. Add dialect guidance, a compatible `mysqlExample` if needed, a challenge, a runnable incorrect starter, hint, required keywords and an ordering rule. Put the reference answer in [sql-answers.json](tests/sql-answers.json) and independently calculated rows in [sql.test.mjs](tests/sql.test.mjs).
4. Regenerate assets and run the checks above. Confirm source highlighting, missing matches, grade feedback and keyboard navigation in the browser. Existing SQL lesson patterns need no new route or renderer.

## Edit a statistics lesson

1. Start with [the mean lesson](content/statistics/lessons/mean.json) and the [catalog](content/statistics/course.json). Keep published IDs stable so saved progress remains readable. Give each scatter plot one study time per score.
2. Write an explanation, practical use, formula, experiment and prediction with three distinct options. Use the zero-based index of the correct answer. Write a Python prompt, failing starter and hint. Keep the question independent of editable marks.
3. Check the live and alternate cases against [the reference answers](tests/statistics-answers.json). Add new calculations to [math.ts](lib/statistics/math.ts) and update the topic type, controls, summaries, exercise input display and reference tests for a new statistic. The route and shared plots can be reused.
4. Run the verification commands above. Try a wrong answer, a correct answer, changed data, keyboard controls and a narrow screen.

## Add a guided project

1. Register a stable ID in [the project catalog](content/projects/course.json). Copy [the retail brief](content/projects/retail-sales.json) and [its table](content/projects/data/retail-sales.json). Keep columns unique, row widths consistent and any training and test groups separate. Use synthetic data or document the source and reuse rights.
2. Write a problem, data dictionary, objectives, default chart and final interpretation. Give each task a failing starter, a hint and two numerical targets. Compute the second target using the row selection in [exercise](lib/projects/types.ts). Choose data that makes the two targets distinct.
3. Add independent working code to [project-answers.json](tests/project-answers.json). Update the catalog and dataset expectations in [the test suite](tests/projects.test.mjs). Verify correct, incorrect and constant answers, then test the view on both wide and narrow screens.

## Edit an ML lesson

Keep the ID in [the catalog](content/ml/course.json) stable. Each [lesson](content/ml/lessons/precision.json) contains a short explanation, an experiment, an application, a three-choice prediction with a zero-based answer and a Python task. Reuse [the model worker](lib/ml/compute.ts) for existing calculations. New calculations need typed inputs, a live result, alternate checks with distinct targets, [a reference answer](tests/ml-answers.json) and [fixture tests](tests/ml.test.mjs). Test both ends of each control and check that students can use the keyboard and read the same values in the table.
