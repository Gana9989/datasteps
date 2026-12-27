# DataSteps

[Open the course](https://datasteps-learn.vercel.app/) · [Practice without saving](https://datasteps-learn.vercel.app/?practice=1) · Designed by [ganasai](https://www.linkedin.com/in/jogi-gana-sai-surya-b6bb36315/)

All 29 lessons are available. The course uses 88 animated examples and 29 automatically checked challenges to teach Python, NumPy, pandas, Matplotlib and Seaborn.

## Try the course

Choose a lesson from the course outline or search with Ctrl / Cmd + K. The first visit opens Variables. Later visits restore the last lesson and step. The course uses the browser’s local storage for progress and theme. For a practice run on a shared device, add `?practice=1` to the address. This starts a fresh session and leaves saved lesson progress untouched. Refreshing ends that practice run. Each device and website address has its own progress.

- Play animates the calculation. Step advances one frame. The reset icon next to Step returns to the whole diagram. Select a cell to inspect it and use the zoom controls to enlarge small labels.
- Next step and Back move between explanations. Select the flag to jump to the challenge.
- Run code or Ctrl / Cmd + Enter executes the editor in a fresh Python namespace. Stop interrupts the worker. Computation has a 20-second limit, with a separate wait for package downloads.
- Run & check evaluates the actual values, tables or plotted elements. Some tasks also require practicing a specific operation. Correct answers mark the lesson as complete. The checker is for self-study.
- Playground keeps a separate draft for each lesson during this visit. The diagrams follow the selected lesson’s input names, dimensions and operations. The guided examples are designed for small data. The console shows printed text and exceptions.

## A five-minute routine

1. Open **Today** and predict the result of a short example. Choose again if you miss it. There is a warm-up for each of the 29 lessons.
2. Select **Start coding** for a four-minute exercise. You get a topic that is due for review or a lesson you can try next. The timer pauses when the page is hidden. You can keep coding after five minutes.
3. Run your code. Choose **Compare** after an incorrect result to see what changed, from a single mark or table heading to an entire chart. Python errors include advice for fixing the code.
4. Open **Today → Smart revision** to retry missed topics first. A correct coding answer schedules a review for tomorrow. Further successful reviews extend the interval to 3, 7, 14 and then 30 days. Practicing early preserves the next due date.

The plan changes at local midnight. Daily progress and the review queue stay in this browser alongside course progress. Code drafts last for the current visit. Practice mode keeps these changes in memory only.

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
npm run check
npm test
npm run build
```

Use the Next.js project root on Vercel with the default npm build command. The current live site was deployed manually from the static export. The export in `out/` also works on a static HTTP host at the root of an origin. Serve over HTTP or HTTPS so the browser can load the worker. For example, run `python -m http.server 51748 --bind 127.0.0.1 --directory out` and visit http://127.0.0.1:51748/.

On Windows with Python installed, run **Open DataSteps.cmd** after building. The launcher serves the built folder locally and opens it in the default browser. Keep its window open during use.

## Structure

```text
app/                    Next.js page, layout and responsive styles
components/             Course outline, step guide, canvas, editor and SVG art
content/course.json     Module order and lesson titles
content/warmups.json   Daily prediction choices and explanations
content/datasets/       Shared student marks and team assignments
content/lessons/        29 individual JSON files
lib/                    Templates, progress, review scheduling, feedback and animation
public/workers/         Worker, data adapters, chart rendering and checks
scripts/assets.mjs      Stages Monaco, Pyodide and verified Python packages
scripts/prepare.mjs     Builds scenes and comparison targets with Pyodide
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
