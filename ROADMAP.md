# Roadmap

Margherita renders arbitrary JSON by asking Jev one question set per object or array. Today Jev answers one kind of question: *what is this thing* (stack, grid, card, table, details, or a primitive leaf). The next steps let it answer *how should it look* and *how do siblings sit together*, which is where readability comes from.

One rule governs all of it: **Jev picks from a menu; the menu is designed in code and CSS.** Jev never writes labels, styles, or content. Its answers are indices into lists the code built, and every string on screen comes from the input via a path.

## 1. Colocate component definitions

Status: done.

Each component becomes one module that owns its name, its description for Jev, its eligibility, the questions it asks, how it produces child scopes (containers), and how it renders. `planner.ts` and `generated-tree.tsx` become generic dispatchers over the catalog. `ComponentSchema` is derived from the catalog so the wire contract follows it.

Done when: adding a component or a per-component question touches one file; the planner-contract fixture still passes (regenerated once, deliberately); all existing tests pass.

## 2. Per-child roles

Status: done. On the Stripe invoice, Jev titled `customer` "Basil & Co." and marked `id` secondary; it also marked `email` secondary and used `object: "invoice"` as the root title rather than hiding it. Composite children are always `primary` for now.

In the parent's request, ask one `choice` per child: `title | primary | secondary | hidden`.

- `title` replaces the container's label (cards get a real heading, list items get a name).
- `primary` renders at full weight; `secondary` is muted and smaller.
- `hidden` is omitted from the visible tree but remains in the inspector, so nothing is silently lost. Candidates: `object: "invoice"`, `cod: "200"`, internal IDs.

Applies to containers (stack, grid, card) and to `table` (which column is the row label). Cost: a few tokens per child in the same call; no extra Jev calls.

Done when: the Stripe invoice sample renders `customer` as a card titled "Basil & Co." with `email` primary and `id` secondary or hidden.

## 3. Container presets

Status: done. Axes live in `catalog/presets.ts`; components opt in with a `presets` map and the planner asks once per distinct axis. Live, Jev marked a dense pull-request table `compact` and left top-level cards `comfortable`; it chose tables over grids for the arrays tried, so the columns axis is exercised by the demo so far.

Small categorical questions on containers, each backed by a CSS preset:

- `grid`: `columns: 1 | 2 | 3`.
- `card`, `stack`: `density: comfortable | compact`.
- `table`: `density: comfortable | compact`.

Presets are the design system's job. Jev only chooses which applies. Keep the number of presets small (two or three per axis) so output stays consistent.

Done when: nested cards inside a grid render compact by default, and a grid of two children renders in two columns while a grid of five renders in three.

## 4. Grouping as a component

Status: done. `catalog/groups.tsx` owns partition discovery, a dynamic `groupBy` preset axis, and group child scopes; `Scope` and `NodeContext` carry `members`. Live, Jev chose `severity` for incidents and `team` for tasks when asked how to group, but preferred `table` over `groups` for both root-level arrays (p≈0.2). Making grouping win more often is a catalog-description question for the design pass.

Bring back "group array elements by a shared property", which the record-array version offered and the path-owned generalization dropped.

Code enumerates candidate partitions (by each scalar property with 2..n-1 distinct values, plus one-per-element). Jev picks one. Implemented as a container whose `children(scope)` returns virtual scopes carrying a path plus a member-index subset, so the planner never learns that grouping exists. Requires `Scope` to carry an optional `members` selector and the renderer to resolve it.

Done when: the incidents array in the sample can render as two groups by `severity` or `resolved`, and the coverage test still proves every path is owned exactly once.

## Design pass on the catalog (first round)

Status: done. An Impeccable critique scored the generated output 15/32 and found the leaf, avatar, and details CSS missing entirely (deleted by a cleanup in `38ead15`); restoring it and rendering roles was the P0. The pass also removed component tags from the reading surface, tied heading level and scale to depth, moved avatars into card headers, made nested cards tinted panels, tuned the table/grid/groups descriptions and partition menu, and added five Jev questions: label form, hero value, secondary layout, primitive list style, and sibling consistency (which reuses the first element's answers and saves N−1 calls). Critique snapshot: `.impeccable/critique/`.

Follow-ups landed since: secondaries fall back to rows when nothing primary sits above them; dates format for the reader's locale and time zone; table and details cells format unambiguous values in code; and tables ask Jev per column for a format, a role (primary, secondary, hidden), and which column labels the rows. Live, Jev hid `object`, formatted Stripe amounts as minor units and `dt` as an epoch, and chose `dt_txt` as the weather row label.

Still open from the critique: a collapsed-by-default option for deep containers, link text shortening, the `columns` orphan case, and re-running the critique for a new score. Money inside table rows cannot see a `currency` that lives on an ancestor rather than a sibling; a currency lookup that walks ancestors would fix `990.00` → `$990.00`.

## 5. Semantic leaves

Status: done, except `coordinates`. `number`, `money`/`moneyMinor`, `percent`/`percent100`, `epochDate`/`epochMillis`, and `bytes` live in `catalog/`, each eligible only when key and value agree (money also reads a sibling `currency`). Live, Jev chose `moneyMinor` for Stripe amounts, `epochDate` for `sunrise`/`sunset` at full confidence, `number` for a population, and kept `value` for identifiers. As with labels, the first run leaned `value` until the question said that formatting keeps the original in a tooltip; the goal's "never rewrite values" reads as a ban on formatting unless the question says otherwise.

`coordinates` is deferred: one node presenting two sibling paths (`lat`, `lon`) does not fit path ownership. It needs either a container that adopts sibling scopes, or a parent-level "merge these children" answer.

New primitive components with strict eligibility in code and the raw value preserved in a tooltip:

- `money` for integers under keys like `amount*`, `*_minor`, `price` with a sibling `currency`.
- `percent` for numbers in 0..1 under keys like `pop`, `rate`, `ratio`.
- `epochDate` for integers in a plausible Unix-seconds range under keys like `*_at`, `dt`, `sunrise`.
- `coordinates` for sibling `lat`/`lon` pairs (this one is a small container).

Done when: the OpenWeather sample shows formatted times and a percentage where it currently shows bare numbers.

## Design pass on the catalog (next rounds)

Independent of Jev. The presets above are only as good as the CSS behind them. A pass on the catalog should settle:

- Type scale and spacing rhythm for label/value rows, card headers, and table cells.
- How a badge, a date, and a link sit on one line.
- Card nesting: what a card inside a grid inside a card looks like at depth 3.
- Table density and column width rules for mixed text and numbers.
- Component descriptions as design guidance. Jev picks `table` for every uniform array so far; the table description should own its limits (cramped past ~6 columns, hides nesting) and `groups`/`grid` should say when they read better.
- Empty and pending states at every level.

Budget this alongside step 3; do not let Jev decisions substitute for it.

## Non-goals for now

- Free-text output from Jev (labels, copy, CSS).
- Cross-branch layout (moving a value out of its source subtree).
- Actions, forms, or interactivity beyond links.
