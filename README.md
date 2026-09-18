# Margherita

A study in near-realtime UI generation with Jev. Paste JSON records and watch an interface grow from the root, with each node choosing its component, visible properties, and children.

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

Paste an array of objects with unique string or numeric `id` properties, then select **Generate with Jev**. This sends the records to TypeSafe. **Run demo** exercises the same recursive planner and stream with deterministic local decisions and no AI calls. The supplied records are illustrative.

Open **Decision inspector** to select a node and see its inherited context, exact request, probabilities, bindings, duration, and token usage. **Stop generation** cancels the stream and pending upstream request while preserving the partial tree. A new run replaces that tree.

## How the tree grows

`POST /api/generate` streams newline-delimited events through a TanStack Start server route. Ordinary React state updates render each event immediately. The experiment does not require async client components or React Server Components.

The root receives all records. Each node gets the original input, its scoped records, its ancestors, and the tree so far. One Jev request asks independent questions about the component, visible fields, and hypothetical child grouping. Child-grouping answers are used only for containers; field answers are used only for leaves.

- Stack and grid nodes choose between one child per record and grouping by an existing scalar property. Code supplies only partitions that shrink each child's scope and preserve every record exactly once.
- Card, Table, and property-list nodes bind directly to their scoped records. Field inclusion uses a provisional Noul cutoff of 0.5. If no fields pass, all fields are shown. IDs are always visible. Nested values render as JSON; the model never rewrites data.
- Each pending node appears before its request starts. Its chosen component appears before children are evaluated, depth-first. Demo adds 300 ms per decision to make growth easy to observe; live mode has no artificial delay.

The first experiment supports 24 records, 48 KB of input, 40 distinct top-level properties, 32 nodes, and four tree levels. Node budgets can restrict available groupings. Reaching a limit forces a leaf, so data isn't silently dropped. Generation times out after three minutes; each Jev call has a 30-second timeout. Service errors preserve the partial tree and require an explicit retry.

The local catalog adapts shadcn Card, Table, Badge, and Skeleton markup to CSS, with stack/grid layouts and a property list. json-render remains a possible next step for a larger catalog, actions, or richer bindings; a small direct renderer keeps this experiment focused on Jev decisions.

This is a local experiment without authentication. Before provisioning a production TypeSafe secret, restrict access to the app so a public endpoint cannot spend that account's API quota. Provision production secrets separately from `.dev.vars`.

## Code structure

The app uses Effect for validated input, typed failures, cancellation, timeouts, and stream-reader cleanup. React and the HTTP route run those effects at their boundaries. Tree traversal remains an async generator so each pull emits one event and children are visited in order.

- `lib/experiment.ts` defines shared event and Jev schemas. TypeScript types come from those schemas.
- `lib/records.ts` validates input and binds original values. `lib/sample.ts` supplies the demo input.
- `lib/node-plan.ts` builds questions and turns answers into component, field, and grouping decisions. `lib/planner.ts` owns traversal and budgets.
- `lib/jev.server.ts` calls TypeSafe. `lib/demo.ts` supplies deterministic decisions through the same evaluator contract.
- `lib/generation.server.ts` owns HTTP validation and streamed responses. `lib/body.ts` reads bounded JSON bodies; `lib/stream.ts` decodes browser events and releases the reader on completion, failure, or interruption.
- `hooks/use-experiment.ts` owns the run state and cancellation. `routes/index.tsx` composes the input, preview, and inspector panels; `components/generated-tree.tsx` renders the chosen components.

## Verify changes

```sh
pnpm check
pnpm audit --audit-level=low
pnpm build
pnpm typecheck
pnpm --filter @margherita/web exec playwright install chromium
pnpm test
```

Build before type-checking to generate TanStack's route tree. Tests start the production Workers preview and cover streamed growth, stopping and restarting, validation, mobile overflow, record coverage, recursion limits, truncated streams, and malformed Jev answers. Normal tests use the explicit demo mode or substitute only the external evaluator; they do not spend API quota.

Run `pnpm format` to apply formatting and import ordering.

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
