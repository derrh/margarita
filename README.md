# Margherita

A study in near-realtime UI generation with Jev. Paste any JSON and watch an interface grow from the root, with each node choosing its component and whether its children get nodes of their own.

[CI workflow](.github/workflows/ci.yml)

## Develop locally

Use Node 24 and pnpm 10.34.5.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL printed by Vite. The app runs in the Cloudflare Workers runtime through the Cloudflare Vite plugin.

## Run the experiment

Put your TypeSafe key in `apps/web/.dev.vars` before starting the dev server:

```dotenv
TYPESAFE_API_KEY=your-key-here
```

This file is gitignored. Restart the server after changing it. The browser receives only a configured/not-configured flag; Jev requests and authentication run on the server.

Paste any JSON value (an object, an array, or a bare string), then select **Generate with Jev**. This sends the JSON to TypeSafe. **Run demo** exercises the same recursive planner and stream with deterministic local decisions and no AI calls. The supplied sample is illustrative.

Open **Decision inspector** to select a node and see its path, inherited context, exact request, probabilities, duration, and token usage. Nodes whose presentation was decided in their parent's request link back to that parent. **Stop generation** cancels the stream and pending upstream request while preserving the partial tree. A new run replaces that tree.

## How the tree grows

`POST /api/generate` streams newline-delimited events through a TanStack Start server route. Ordinary React state updates render each event immediately. The experiment does not require async client components or React Server Components.

Each node owns one path into the input, starting with the root at `$`. A node receives the original input, the value at its path, its ancestors, and the tree so far. One Jev request asks independent questions: which component to use; for each child, how its label should read, how it should look, and how important it is (primary, secondary, hidden); which child, if any, is the title or the hero value; and a few presets per component such as density, grid columns, how secondaries are arranged, how a list of plain values is shown, how an array is grouped, and whether uniform array elements should share one presentation. Child and preset answers are used only for the chosen component.

Every menu is built in code. Labels default to sentence case and Jev is asked only when a shorter form exists; the raw key stays in a tooltip and in the inspector. When Jev chooses `uniform` for an array, the first element's answers are reused for its siblings without further calls, and the inspector marks those nodes as reused.

- Stack, grid, and Card nodes are containers. Every immediate property or element becomes a child node, so coverage follows the structure of the input and nothing is dropped or duplicated. Primitive children (strings, numbers, booleans, null, and empty containers) are decided in the parent's request and appear immediately; object and array children get a request of their own.
- Table (for arrays of objects) and property-list nodes are lossless leaves that render the value in place, with nested values as JSON. A table asks Jev, per column, which format to use, whether the column is primary, secondary, or hidden, and which column names the rows; cells with exactly one plausible format are formatted in code either way. The model never rewrites data.
- Primitive leaves render as text, a Badge, a link, an Avatar, or a formatted value: ISO 8601 and Unix-epoch dates, currency amounts in major or minor units (using a sibling `currency` when present), percentages, byte sizes, and large numbers with separators. Each formatter is eligible only when the property name and the value agree, and the original value stays in a tooltip. Only `http(s)` URLs are eligible for links; only image URLs are eligible for avatars.
- After a container's decision, all its children appear at once: primitives already rendered, composites as pending placeholders that fill in depth-first. Demo adds 300 ms per decision to make growth easy to observe; live mode has no artificial delay.

Jev calls scale with the number of objects and arrays, not with the number of values. The experiment supports 48 KB of input nested up to 12 levels, 48 Jev calls per run, 9 tree levels, and 32 immediate children per container. A node that cannot expand within those limits becomes a lossless leaf, so data isn't silently dropped. Generation times out after three minutes; each Jev call has a 30-second timeout. Service errors preserve the partial tree and require an explicit retry.

The local catalog adapts shadcn Card, Table, Badge, Avatar, and Skeleton markup to CSS, with stack/grid layouts and a property list. Grouping array elements by a shared property, which the record-array version offered, is deferred: it would need array scopes to carry an index subset alongside the path.

This is a local experiment without authentication. Before provisioning a production TypeSafe secret, restrict access to the app so a public endpoint cannot spend that account's API quota. Provision production secrets separately from `.dev.vars`.

## Code structure

The app uses Effect for validated input, typed failures, cancellation, timeouts, and stream-reader cleanup. React and the HTTP route run those effects at their boundaries. Tree traversal remains an async generator so each pull emits one event and children are visited in order.

- `lib/experiment.ts` defines shared event and Jev schemas. TypeScript types come from those schemas.
- `catalog/` defines each component in one file: its name, description for Jev, eligibility, child production (containers), and rendering. `catalog/index.ts` assembles them and checks that every name in `catalog/names.ts` has a definition. `lib/experiment.ts` derives the wire schema from those names.
- `lib/json.ts` validates input, resolves paths, and enumerates child scopes. `lib/sample.ts` supplies the demo input.
- `lib/node-plan.ts` asks the catalog which components are eligible, builds the questions, and turns answers into a decision plus per-child presentations. It has no component-specific logic. `lib/planner.ts` owns traversal, budgets, and the order children appear.
- `lib/jev.server.ts` calls TypeSafe. `lib/demo.ts` supplies deterministic decisions through the same evaluator contract.
- `lib/generation.server.ts` owns HTTP validation and streamed responses. `lib/body.ts` reads bounded JSON bodies; `lib/stream.ts` decodes browser events and releases the reader on completion, failure, or interruption.
- `hooks/use-experiment.ts` owns the run state and cancellation. `routes/index.tsx` composes the input, preview, and inspector panels; `components/generated-tree.tsx` resolves each node's value and dispatches to its catalog definition's `render`.

## Verify changes

```sh
pnpm check
pnpm audit --audit-level=low
pnpm build
pnpm typecheck
pnpm --filter @margherita/web exec playwright install chromium
pnpm test
```

Build before type-checking to generate TanStack's route tree. Tests start the production Workers preview and cover streamed growth, stopping and restarting, validation, mobile overflow, path coverage, recursion limits, date and URL eligibility, truncated streams, and malformed Jev answers. Set `UPDATE_FIXTURES=1` to regenerate the planner contract fixture after an intentional prompt change. Normal tests use the explicit demo mode or substitute only the external evaluator; they do not spend API quota.

Run `pnpm format` to apply formatting and import ordering.

[ROADMAP.md](ROADMAP.md) records the planned next steps.

## Workspace

- `apps/web`: TanStack Start, React, Vite, and the Cloudflare Worker configuration.
- `packages/*`: workspace location for shared packages when needed.
- `.github/workflows/ci.yml`: validation and production deployment.

## Deployment

Pull requests review dependency changes for known vulnerabilities, audit the dependency tree, and run formatting, lint, TypeScript, build, and browser checks. Every successful build is uploaded as an artifact. A separate job downloads it, runs the browser checks against that artifact, and performs a Wrangler deployment dry run without credentials.

Pushes to `main` deploy the verified artifact after both jobs pass. The workflow then checks the production response. You can also run the workflow manually on `main`. Daily scheduled runs audit and verify the current foundation without deploying.

Store the deployment token only in the GitHub `production` environment, which allows deployments from `main`. Do not store it as a repository secret. The deployment job disables dependency install scripts and dependency caching. Only the Wrangler deployment step receives the token.

| Setting | Kind | Purpose |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Secret | Cloudflare API token with Workers Scripts Edit and Account Settings Read for the deployment account |
| `CLOUDFLARE_ACCOUNT_ID` | Variable | Deployment account ID |
| `PRODUCTION_URL` | Variable | Worker URL used by the deployment check |

To deploy from your machine, authenticate with `pnpm --filter @margherita/web exec wrangler login`, then run `pnpm deploy`.

To roll back, run `pnpm --filter @margherita/web exec wrangler rollback`. Follow the Wrangler prompt to choose the previous deployment. Revert the corresponding Git commit before the next deployment.

The setup follows [Cloudflare's TanStack Start guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/tanstack-start/). It uses the default TanStack server entrypoint, Workers logs, and a committed pnpm lockfile. GitHub Actions are pinned to commit hashes. Dependabot checks package and action updates weekly.

## Dependency security

GitHub requires full commit hashes for actions and permits only the actions used by this workflow. Dependabot vulnerability alerts and security updates are enabled. Pull-request dependency review and `pnpm audit --audit-level=low` block known vulnerabilities, including development dependencies. Registry or audit failures fail the checks rather than silently passing them.

pnpm applies a seven-day minimum release age when resolving new versions, rejects publisher trust downgrades, and blocks exotic transitive sources such as arbitrary Git repositories and tarball URLs. Frozen installs preserve the reviewed lockfile. The release-age setting does not retroactively age out the existing lockfile.

Only the exact esbuild and workerd versions listed in `pnpm-workspace.yaml` may run install scripts. A new version with an install script needs an explicit review and allowlist update. Unreviewed install scripts fail installation.

Dependabot groups minor and patch npm updates, leaves major npm updates separate, and groups action updates so upload and download changes are tested together. Version updates have a seven-day cooldown. Security updates need prompt review and may require an explicit, version-specific release-age exception for an urgent fix. Never add a blanket exception.

These controls reduce exposure but do not prove that dependencies are benign. Build tools execute code, and Wrangler must receive the deployment token. Keep its Cloudflare permissions limited to the deployment account and rotate it after suspected exposure.

## License

[MIT](LICENSE), copyright 2026 Derrick Hathaway.
