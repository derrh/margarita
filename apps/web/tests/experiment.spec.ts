import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { Effect } from "effect";
import { eligibleAtomics } from "../src/catalog";
import { formatBytes } from "../src/catalog/bytes";
import { isIsoDate } from "../src/catalog/datetime";
import { partitions } from "../src/catalog/groups";
import { formatMoney } from "../src/catalog/money";
import {
  type Answer,
  type JsonValue,
  limits,
  type StreamEvent,
  type TreeNode,
} from "../src/lib/experiment";
import { parseResult } from "../src/lib/jev.server";
import { parseValue } from "../src/lib/json";
import { defaultLabel, labelCandidates } from "../src/lib/labels";
import { type Evaluator, growTree } from "../src/lib/planner";
import { sample } from "../src/lib/sample";
import { consumeStream } from "../src/lib/stream";

test("demo grows parent-first through the production Workers stream", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Run demo", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Growing the tree");
  await expect(page.locator('[data-node-id="node-0"]')).toBeVisible();
  await expect(page.getByTestId("pending-node").first()).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Tree complete", {
    timeout: 15_000,
  });
  const canvas = page.locator(".preview-canvas");
  await expect(canvas).toContainText("Checkout failures");
  await expect(canvas).toContainText("Design review at 14:00");
  await expect(canvas.locator('[data-component="badge"]')).toContainText([
    "MERGED",
  ]);
  await expect(
    canvas.locator('time[datetime="2026-09-18T15:42:10Z"]'),
  ).toHaveText("Sep 18, 2026, 3:42 PM");
  await expect(
    canvas.getByRole("link", { name: "https://github.com/derrh/margherita" }),
  ).toHaveAttribute("target", "_blank");
  await expect(canvas.locator(".card-header .avatar img")).toHaveCount(1);
  await expect(
    canvas.locator('section[data-component="card"][aria-label="Margherita"]'),
  ).toBeVisible();
  const owner = canvas.locator(
    'section[data-component="card"][aria-label="derrh"]',
  );
  await expect(owner).toBeVisible();
  await expect(owner.locator(".leaf-field")).toHaveCount(1);
  await expect(canvas.locator('[data-role="title"]')).toHaveCount(0);
  await expect(canvas.locator('[data-role="secondary"]')).toContainText([
    "Sep 18, 2026, 3:42 PM",
  ]);
  await expect(
    canvas.locator('section[data-component="groups"][aria-label="Incidents"]'),
  ).toBeVisible();
  await expect(
    canvas.locator(
      'section[data-component="grid"][aria-label="Pull requests"]',
    ),
  ).toBeVisible();
  await expect(canvas.locator(".leaf-label").first()).toHaveText("Repository");
  await expect(
    canvas.locator('.value-list[data-list="bullets"] li'),
  ).toHaveCount(2);
  await expect(canvas.getByText("Item 1")).toHaveCount(0);
  await expect(canvas.locator(".leaf-hero .leaf-value")).toHaveText("18,420");
  const critical = canvas.locator(
    'section[data-component="grid"][aria-label="Critical"]',
  );
  await expect(critical).toContainText("Checkout failures");
  await expect(critical).toContainText("Slow search responses");
  await expect(critical).not.toContainText("Login latency");
  await expect(
    canvas.locator('section[data-component="grid"][aria-label="Minor"]'),
  ).toContainText("Email delays");
  await expect(canvas.getByText("card", { exact: true })).toHaveCount(0);
  await expect(canvas.locator("h2")).toHaveCount(0);
  await expect(canvas.locator("h3").first()).toHaveText("Margherita");
  await expect(canvas.locator('.generated-grid[data-columns="2"]')).toHaveCount(
    3,
  );
  await expect(
    canvas.locator('.generated-grid .card[data-density="compact"]'),
  ).toHaveCount(6);
  await expect(
    canvas.locator('section[aria-label="Margherita"] > .card'),
  ).toHaveAttribute("data-density", "comfortable");
  await expect(page.getByTestId("pending-node")).toHaveCount(0);
  await page.getByText("Decision inspector", { exact: false }).click();
  await page.getByRole("button", { name: "node-0 stack" }).click();
  await page.getByText("Request state & questions", { exact: true }).click();
  await expect(
    page.locator(".decision-detail details[open] pre"),
  ).toContainText('"input"');
  await expect(
    page.locator(".decision-detail details[open] pre"),
  ).toContainText('"ancestors": []');
});

test("stop preserves the partial tree and a new run replaces it", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Run demo", exact: true }).click();
  await expect(page.locator('[data-node-id="node-0"]')).toBeVisible();
  await page.getByRole("button", { name: "Stop generation" }).click();
  await expect(page.getByRole("status")).toContainText("Generation stopped");
  await page
    .getByLabel("JSON input")
    .fill(JSON.stringify({ hello: "world", nested: { a: [1] }, on: false }));
  await page.getByRole("button", { name: "Run demo", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Tree complete");
  await expect(page.getByTestId("generated-node")).toHaveCount(3);
  await expect(page.getByTestId("leaf-field")).toHaveCount(3);
  await expect(page.locator(".preview-canvas")).toContainText("world");
  await expect(page.locator(".preview-canvas")).toContainText("false");
  await expect(page.locator(".preview-canvas")).not.toContainText(
    "Checkout failures",
  );
});

test("accepts any JSON value, including a bare string", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("JSON input").fill('"just a string"');
  await page.getByRole("button", { name: "Run demo", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Tree complete");
  await expect(page.getByTestId("leaf-field")).toHaveCount(1);
  await expect(page.getByTestId("leaf-field")).toContainText("just a string");
});

test("rejects bad JSON and missing input before starting", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page.getByLabel("JSON input").fill("[");
  await page.getByRole("button", { name: "Run demo", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("valid JSON");
  const response = await request.post("/api/generate", {
    data: { mode: "demo" },
  });
  expect(response.status()).toBe(400);
  expect(await response.json()).toEqual({
    error: "Send the JSON to render as input.",
  });
  let deep: JsonValue = 1;
  for (let level = 0; level <= limits.inputDepth; level++) deep = [deep];
  expect(() => Effect.runSync(parseValue(deep))).toThrow("nesting");
  expect(Effect.runSync(parseValue(null))).toBeNull();
});

test("rejects oversized and cross-origin requests", async ({ request }) => {
  const oversized = await request.post("/api/generate", {
    data: { mode: "demo", input: { data: "x".repeat(limits.bytes) } },
  });
  expect(oversized.status()).toBe(400);
  const crossOrigin = await request.post("/api/generate", {
    headers: { Origin: "https://other.example" },
    data: { mode: "demo", input: sample },
  });
  expect(crossOrigin.status()).toBe(403);
});

test("shows a live API error without pretending it generated a tree", async ({
  page,
}) => {
  await page.route("**/api/generate", async (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({ json: { configured: true } });
    return route.fulfill({
      status: 503,
      json: { error: "Jev is unavailable. Try again." },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Generate with Jev" }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "Jev is unavailable. Try again.",
  );
  await expect(
    page.getByRole("button", { name: "Generate with Jev" }),
  ).toBeEnabled();
});

const expanding: Evaluator = (evaluation) =>
  Effect.sync(() => {
    const answers: Record<string, Answer> = {};
    for (const [id, question] of Object.entries(evaluation.questions)) {
      if (question.type === "noul") {
        answers[id] = { type: "noul", noul: 0.9 };
        continue;
      }
      const keys = Object.keys(question.criteria);
      const choice =
        id === "component"
          ? ["stack", "table", "details", "badge", "value"].find((name) =>
              keys.includes(name),
            )
          : keys.at(-1);
      if (!choice) throw new Error("Missing choices");
      answers[id] = {
        type: "choice",
        choice,
        confidence: 1,
        probabilities: Object.fromEntries(
          keys.map((key) => [key, key === choice ? 1 : 0]),
        ),
      };
    }
    return { answers, usage: { input_tokens: 1, output_tokens: 1 } };
  });

async function collect(input: JsonValue, evaluate = expanding) {
  const events: StreamEvent[] = [];
  for await (const event of growTree({
    input,
    evaluate,
    signal: new AbortController().signal,
  }))
    events.push(event);
  return events;
}

function decidedNodes(events: StreamEvent[]) {
  const latest = new Map<string, TreeNode>();
  for (const event of events)
    if (event.type === "node") latest.set(event.node.id, event.node);
  return [...latest.values()].filter((node) => node.status !== "pending");
}

type Path = (string | number)[];

function expectExactCoverage(
  input: JsonValue,
  nodes: ReturnType<typeof decidedNodes>,
) {
  const leaves = nodes.filter((node) => !node.decision.expanded);
  const primitivePaths: Path[] = [];
  const walk = (value: JsonValue, path: Path) => {
    if (value !== null && typeof value === "object") {
      const entries = Array.isArray(value)
        ? value.map((item, index): [number, JsonValue] => [index, item])
        : Object.entries(value);
      if (entries.length > 0) {
        for (const [key, child] of entries) walk(child, [...path, key]);
        return;
      }
    }
    primitivePaths.push(path);
  };
  walk(input, []);
  const owns = (leaf: (typeof leaves)[number], path: Path) => {
    const prefix = leaf.path;
    if (prefix.length > path.length) return false;
    if (!prefix.every((segment, index) => segment === path[index]))
      return false;
    if (!leaf.members) return true;
    const next = path[prefix.length];
    return typeof next === "number" && leaf.members.includes(next);
  };
  for (const primitive of primitivePaths) {
    const owners = leaves.filter((leaf) => owns(leaf, primitive));
    expect(owners, `owners of ${JSON.stringify(primitive)}`).toHaveLength(1);
  }
}

test("planner preserves its event, prompt, and binding contract", async () => {
  const input: JsonValue = {
    title: "Checkout",
    open: true,
    updatedAt: "2026-09-18T10:00:00Z",
    url: "https://example.com/checkout",
    rows: [
      { id: 1, kind: "issue" },
      { id: 2, kind: "meeting" },
    ],
    nested: { count: 2, tags: [] },
  };
  const events = (await collect(input)).map((event) => {
    if (event.type === "node" && event.node.status === "ready")
      return { ...event, node: { ...event.node, durationMs: 0 } };
    if (event.type === "done") return { ...event, durationMs: 0 };
    return event;
  });
  const fixture = new URL("./fixtures/planner-contract.json", import.meta.url);
  if (process.env.UPDATE_FIXTURES || !existsSync(fixture))
    writeFileSync(fixture, `${JSON.stringify(events, null, 2)}\n`);
  const baseline: unknown = JSON.parse(readFileSync(fixture, "utf8"));
  expect(events).toEqual(baseline);
});

test("expansion covers every input path exactly once and obeys budgets", async () => {
  const input: JsonValue = {
    teams: Array.from({ length: 6 }, (_, team) => ({
      name: `Team ${team}`,
      members: Array.from({ length: 4 }, (_, member) => ({
        login: `user-${team}-${member}`,
        active: member % 2 === 0,
        joined: `2026-01-0${(member % 9) + 1}`,
        profile: { bio: "x".repeat(member), links: ["https://a.example"] },
      })),
    })),
    empty: {},
    nothing: null,
  };
  const events = await collect(input);
  const nodes = decidedNodes(events);
  const done = events.at(-1);
  expect(done?.type).toBe("done");
  if (done?.type !== "done") return;
  expect(done.calls).toBe(
    nodes.filter((node) => node.status === "ready" && !node.reusedFrom).length,
  );
  expect(done.calls).toBeLessThanOrEqual(limits.calls);
  expect(Math.max(...nodes.map((node) => node.depth))).toBeLessThanOrEqual(
    limits.depth,
  );

  expectExactCoverage(input, nodes);

  for (const node of nodes) {
    if (node.parentId === null) continue;
    const parent = nodes.find((candidate) => candidate.id === node.parentId);
    expect(parent?.status).toBe("ready");
    expect(node.path.slice(0, -1)).toEqual(parent?.path);
    if (node.status === "derived") expect(node.decidedBy).toBe(parent?.id);
    if (node.status === "ready")
      expect(node.evaluation.state).toMatchObject({
        input,
        ancestors: expect.arrayContaining([
          expect.objectContaining({ id: parent?.id }),
        ]),
      });
  }
});

test("roles: the title child becomes the heading and hidden children stay in the tree", async () => {
  const input: JsonValue = {
    object: "customer",
    name: "Basil & Co.",
    email: "billing@basil.example",
    id: "cus_Q4rH8s",
  };
  const opinionated: Evaluator = (evaluation) =>
    Effect.sync(() => {
      const answers: Record<string, Answer> = {};
      for (const [id, question] of Object.entries(evaluation.questions)) {
        if (question.type !== "choice") continue;
        const keys = Object.keys(question.criteria);
        const choice =
          id === "component"
            ? "card"
            : id === "title"
              ? "child_1"
              : id === "role_0"
                ? "hidden"
                : id === "role_3"
                  ? "secondary"
                  : id.startsWith("role_")
                    ? "primary"
                    : id === "preset_density"
                      ? "compact"
                      : keys[0];
        if (!choice || !keys.includes(choice)) throw new Error(`bad ${id}`);
        answers[id] = {
          type: "choice",
          choice,
          confidence: 1,
          probabilities: Object.fromEntries(
            keys.map((key) => [key, key === choice ? 1 : 0]),
          ),
        };
      }
      return { answers, usage: { input_tokens: 1, output_tokens: 1 } };
    });
  const nodes = decidedNodes(await collect(input, opinionated));
  expect(
    nodes.map((node) => [node.path.at(-1) ?? "$", node.decision.role]),
  ).toEqual([
    ["$", "primary"],
    ["object", "hidden"],
    ["name", "title"],
    ["email", "primary"],
    ["id", "secondary"],
  ]);
  const root = nodes[0];
  expect(root?.decision.presets).toEqual({
    density: "compact",
    secondaries: "footer",
  });
  expect(nodes.map((node) => node.label)).toEqual([
    "Root",
    "Object",
    "Name",
    "Email",
    "ID",
  ]);
  expect(nodes[1]?.decision.presets).toEqual({});
  if (root?.status === "ready") {
    expect(Object.keys(root.evaluation.questions)).toEqual([
      "component",
      "child_0",
      "role_0",
      "child_1",
      "role_1",
      "child_2",
      "role_2",
      "child_3",
      "role_3",
      "preset_density",
      "preset_secondaries",
      "preset_columns",
      "title",
      "hero",
    ]);
    expect(root.evaluation.questions.preset_density?.instructions).toMatch(
      /^Assuming this node is a stack or grid or card:/,
    );
    expect(root.evaluation.questions.title).toMatchObject({
      criteria: expect.objectContaining({ none: expect.any(String) }),
    });
  }
});

const incidents: JsonValue = [
  { id: "a", team: "Platform", status: "Blocked", detail: { p: 1 } },
  { id: "b", team: "Platform", status: "Done", detail: { p: 2 } },
  { id: "c", team: "Product", status: "Blocked", detail: { p: 3 } },
  { id: "d", team: "Support", status: "Done", detail: { p: 4 } },
  { id: "e", team: "Support", status: "Done", detail: { p: 5 } },
];

test("partitions offer only complete scalar properties with 2..n-1 values", () => {
  const found = partitions(incidents);
  expect(found.map((partition) => partition.key)).toEqual(["team", "status"]);
  expect(found[0]?.groups.map((group) => [group.label, group.members])).toEqual(
    [
      ["Platform", [0, 1]],
      ["Product", [2]],
      ["Support", [3, 4]],
    ],
  );
  expect(found[0]?.description).toBe(
    'Group by "team": Platform (2), Product (1), Support (2).',
  );
  expect(partitions([{ a: 1 }, { a: 2 }])).toEqual([]);
  expect(partitions([{ a: 1 }, { a: 1 }, { b: 1 }])).toEqual([]);
  const lines = [
    { description: "Pro", quantity: 1, amount: 99000, tier: "pro" },
    { description: "Seats", quantity: 4, amount: 24000, tier: "addon" },
    { description: "Support", quantity: 1, amount: 5000, tier: "addon" },
  ];
  expect(partitions(lines).map((partition) => partition.key)).toEqual(["tier"]);
  const ranked = partitions([
    { level: 1, kind: "a" },
    { level: 2, kind: "b" },
    { level: 1, kind: "b" },
    { level: 3, kind: "a" },
  ]);
  expect(ranked.map((partition) => partition.key)).toEqual(["kind", "level"]);
  expect(eligibleAtomics(128000)).toEqual(["value", "number"]);
  expect(eligibleAtomics(42)).toEqual(["value", "badge"]);
});

test("grouping owns array members exactly once and nests through group nodes", async () => {
  const grouping: Evaluator = (evaluation) =>
    Effect.sync(() => {
      const answers: Record<string, Answer> = {};
      for (const [id, question] of Object.entries(evaluation.questions)) {
        if (question.type !== "choice") continue;
        const keys = Object.keys(question.criteria);
        const choice =
          id === "component"
            ? ["groups", "stack", "table", "details", "value"].find((name) =>
                keys.includes(name),
              )
            : id === "preset_groupBy"
              ? keys.includes("by_1")
                ? "by_1"
                : "by_0"
              : keys[0];
        if (!choice) throw new Error(`no choice for ${id}`);
        answers[id] = {
          type: "choice",
          choice,
          confidence: 1,
          probabilities: Object.fromEntries(
            keys.map((key) => [key, key === choice ? 1 : 0]),
          ),
        };
      }
      return { answers, usage: { input_tokens: 1, output_tokens: 1 } };
    });
  const nodes = decidedNodes(await collect(incidents, grouping));
  const root = nodes[0];
  expect(root?.decision).toMatchObject({
    component: "groups",
    presets: { groupBy: "by_1" },
  });
  const groupNodes = nodes.filter((node) => node.parentId === root?.id);
  expect(groupNodes.map((node) => [node.label, node.members])).toEqual([
    ["Blocked", [0, 2]],
    ["Done", [1, 3, 4]],
  ]);
  const [blocked, done] = groupNodes;
  expect(blocked?.status).toBe("ready");
  if (blocked?.status === "ready") {
    expect(blocked.evaluation.state).toMatchObject({
      value: [
        expect.objectContaining({ id: "a" }),
        expect.objectContaining({ id: "c" }),
      ],
    });
    expect(blocked.evaluation.questions).not.toHaveProperty("preset_groupBy");
    expect(blocked.decision.component).toBe("stack");
  }
  expect(
    nodes.filter((node) => node.parentId === blocked?.id).map((n) => n.path),
  ).toEqual([[0], [2]]);
  if (done?.status === "ready") {
    const groupBy = done.evaluation.questions.preset_groupBy;
    expect(groupBy?.type === "choice" ? groupBy.criteria : null).toEqual({
      by_0: 'Group by "team": Platform (1), Support (2).',
    });
    expect(done.decision.component).toBe("groups");
  }
  const support = nodes.find((node) => node.label === "Support");
  expect(support?.members).toEqual([3, 4]);
  expect(support?.path).toEqual([]);
  expectExactCoverage(incidents, nodes);
});

test("demo picks grid columns from the child count", async ({ request }) => {
  const input = Array.from({ length: 5 }, (_, i) => ({
    n: i,
    label: `Item ${i}`,
  }));
  const response = await request.post("/api/generate", {
    data: { mode: "demo", input: [input, input.slice(0, 2)] },
  });
  const events = (await response.text())
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as StreamEvent);
  const grids = events.flatMap((event) =>
    event.type === "node" &&
    event.node.status === "ready" &&
    event.node.decision.component === "grid"
      ? [[event.node.path, event.node.decision.presets.columns]]
      : [],
  );
  expect(grids).toEqual(
    expect.arrayContaining([
      [[0], "3"],
      [[1], "2"],
    ]),
  );
});

test("label candidates split keys and offer a short form only for type suffixes", () => {
  expect(labelCandidates("hosted_invoice_url")).toEqual({
    raw: "hosted_invoice_url",
    sentence: "Hosted invoice URL",
    short: "Hosted invoice",
  });
  expect(labelCandidates("updatedAt")).toEqual({
    raw: "updatedAt",
    sentence: "Updated at",
    short: "Updated",
  });
  expect(labelCandidates("changedFiles")).toEqual({
    raw: "changedFiles",
    sentence: "Changed files",
  });
  expect(labelCandidates("id")).toEqual({ raw: "id", sentence: "ID" });
  expect(labelCandidates("last4")).toEqual({
    raw: "last4",
    sentence: "Last 4",
  });
  expect(labelCandidates("Status")).toEqual({ raw: "Status" });
  expect(defaultLabel("postal_code")).toBe("Postal code");
});

test("uniform arrays reuse the first element's answers and bind leniently", async () => {
  const input: JsonValue = [
    { name: "a", when: "2026-09-18T10:00:00Z", flag: true },
    { name: "b", when: "not a date", flag: false },
    { name: "c", when: "2026-09-19", flag: true },
  ];
  let calls = 0;
  const uniform: Evaluator = (evaluation) =>
    Effect.sync(() => {
      calls++;
      const answers: Record<string, Answer> = {};
      for (const [id, question] of Object.entries(evaluation.questions)) {
        if (question.type !== "choice") continue;
        const keys = Object.keys(question.criteria);
        const choice =
          id === "component"
            ? ["stack", "card", "value"].find((name) => keys.includes(name))
            : id === "preset_elements"
              ? "uniform"
              : id.startsWith("child_") && keys.includes("datetime")
                ? "datetime"
                : id.startsWith("role_")
                  ? "primary"
                  : keys[0];
        if (!choice) throw new Error(`no choice for ${id}`);
        answers[id] = {
          type: "choice",
          choice,
          confidence: 1,
          probabilities: Object.fromEntries(
            keys.map((key) => [key, key === choice ? 1 : 0]),
          ),
        };
      }
      return { answers, usage: { input_tokens: 1, output_tokens: 1 } };
    });
  const events = await collect(input, uniform);
  const nodes = decidedNodes(events);
  expect(calls).toBe(2);
  expect(events.at(-1)).toMatchObject({ type: "done", calls: 2 });
  const elements = nodes.filter((node) => node.parentId === "node-0");
  expect(elements.map((node) => node.status)).toEqual([
    "ready",
    "ready",
    "ready",
  ]);
  const [first, second, third] = elements;
  if (
    first?.status !== "ready" ||
    second?.status !== "ready" ||
    third?.status !== "ready"
  )
    throw new Error("expected ready elements");
  expect(first.reusedFrom).toBeUndefined();
  expect(second.reusedFrom).toBe(first.id);
  expect(third.reusedFrom).toBe(first.id);
  expect(second.durationMs).toBe(0);
  const whenOf = (parent: string) =>
    nodes.find(
      (node) => node.parentId === parent && node.path.at(-1) === "when",
    )?.decision.component;
  expect(whenOf(first.id)).toBe("datetime");
  expect(whenOf(second.id)).toBe("value");
  expect(whenOf(third.id)).toBe("datetime");
  expectExactCoverage(input, nodes);
});

test("arrays never ask a title question", async () => {
  const nodes = decidedNodes(await collect(["a", "b"]));
  const root = nodes[0];
  if (root?.status === "ready")
    expect(root.evaluation.questions).not.toHaveProperty("title");
});

test("too many immediate children forces a lossless leaf", async () => {
  const input: JsonValue = Object.fromEntries(
    Array.from({ length: limits.children + 1 }, (_, i) => [`key${i}`, i]),
  );
  const events = await collect(input);
  const [root] = decidedNodes(events);
  expect(root?.status).toBe("ready");
  expect(root?.decision).toEqual({
    component: "details",
    expanded: false,
    role: "primary",
    presets: {},
  });
  if (root?.status === "ready")
    expect(Object.keys(root.evaluation.questions)).toEqual(["component"]);
  expect(events.at(-1)).toMatchObject({ type: "done", limited: true });
});

test("cancellation prevents the next evaluation", async () => {
  const controller = new AbortController();
  let calls = 0;
  const iterator = growTree({
    input: sample,
    signal: controller.signal,
    evaluate: (evaluation) => {
      calls++;
      return expanding(evaluation);
    },
  });
  await iterator.next();
  await iterator.next();
  controller.abort();
  await expect(iterator.next()).rejects.toThrow();
  expect(calls).toBe(1);
});

test("atomic eligibility validates dates and URLs strictly", () => {
  expect(isIsoDate("2026-09-18")).toBe(true);
  expect(isIsoDate("2026-09-18T10:00Z")).toBe(true);
  expect(isIsoDate("2026-09-18T10:00:00.250+02:00")).toBe(true);
  expect(isIsoDate("2026-02-30")).toBe(false);
  expect(isIsoDate("18 Sep 2026")).toBe(false);
  expect(isIsoDate("2026")).toBe(false);
  expect(eligibleAtomics("https://cdn.example/me.png")).toEqual([
    "value",
    "badge",
    "link",
    "avatar",
  ]);
  expect(eligibleAtomics("http://example.com/page")).toEqual([
    "value",
    "badge",
    "link",
  ]);
  expect(eligibleAtomics("javascript:alert(1)")).toEqual(["value", "badge"]);
  expect(eligibleAtomics("line\nbreak")).toEqual(["value"]);
  expect(eligibleAtomics(null)).toEqual(["value"]);
});

test("semantic leaves are offered only when the key and value agree", () => {
  const invoice = { currency: "usd", amount_due: 128000, pop: 0.35 };
  expect(
    eligibleAtomics(128000, { key: "amount_due", parent: invoice }),
  ).toEqual(["value", "number", "money", "moneyMinor"]);
  expect(eligibleAtomics(12.5, { key: "price" })).toEqual(["value", "money"]);
  expect(eligibleAtomics(128000, { key: "requests" })).toEqual([
    "value",
    "number",
  ]);
  expect(eligibleAtomics(0.35, { key: "pop" })).toEqual([
    "value",
    "percent",
    "percent100",
  ]);
  expect(eligibleAtomics(35, { key: "error_rate" })).toEqual([
    "value",
    "badge",
    "percent100",
  ]);
  expect(eligibleAtomics(0.35, { key: "weight" })).toEqual(["value"]);
  expect(eligibleAtomics(1758196800, { key: "dt" })).toEqual([
    "value",
    "number",
    "epochDate",
  ]);
  expect(eligibleAtomics(1758196800000, { key: "created_at" })).toEqual([
    "value",
    "number",
    "epochMillis",
  ]);
  expect(eligibleAtomics(1758196800, { key: "visitors" })).toEqual([
    "value",
    "number",
  ]);
  expect(eligibleAtomics(4976000, { key: "size_bytes" })).toEqual([
    "value",
    "number",
    "bytes",
  ]);
  expect(formatMoney(1280, "USD")).toBe("$1,280.00");
  expect(formatMoney(1280, "EUR")).toBe("€1,280.00");
  expect(formatMoney(1280, undefined)).toBe("1,280.00");
  expect(formatMoney(5, "XXX")).toMatch(/5\.00/);
  expect(formatBytes(4976000)).toBe("4.7 MB");
  expect(formatBytes(2048)).toBe("2 KB");
  expect(formatBytes(512)).toBe("512 B");
});

test("table columns take a format, a role, and a row label from the decision", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("JSON input").fill(
    JSON.stringify(
      Array.from({ length: 7 }, (_, i) => ({
        id: `inc-${i}`,
        object: "incident",
        startedAt: `2026-09-1${i}T09:14:00Z`,
        amount: 99000 + i,
        pop: 0.35,
        size_bytes: 4976000,
        nested: { a: i },
      })),
    ),
  );
  await page.getByRole("button", { name: "Run demo", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Tree complete");
  const table = page.locator(".preview-canvas table");
  await expect(table).toBeVisible();
  await expect(table.locator("thead th").first()).toHaveText("id");
  await expect(table.locator('tbody th[scope="row"]').first()).toHaveText(
    "inc-0",
  );
  await expect(table.locator("thead th", { hasText: "object" })).toHaveCount(0);
  await expect(page.locator(".preview-canvas .hidden-note")).toHaveText(
    "1 column hidden",
  );
  await expect(page.locator(".preview-canvas .hidden-note")).toHaveAttribute(
    "title",
    "object",
  );
  await expect(
    table.locator('td time[datetime="2026-09-10T09:14:00Z"]'),
  ).toHaveText("Sep 10, 2026, 9:14 AM");
  await expect(table.locator('td[data-role="secondary"] time')).toHaveCount(7);
  await expect(table.locator('td data[value="99000"]')).toHaveText("990.00");
  await expect(table.locator('td data[value="0.35"]').first()).toHaveText(
    "35%",
  );
  await expect(table.locator('td data[value="4976000"]').first()).toHaveText(
    "4.7 MB",
  );
  await expect(table.locator("td", { hasText: '{"a":0}' })).toHaveCount(1);
});

test("details cells format unambiguous values in code", async ({ page }) => {
  await page.goto("/");
  await page
    .getByLabel("JSON input")
    .fill(
      JSON.stringify(
        Object.fromEntries(
          Array.from({ length: 33 }, (_, i) => [
            i === 0 ? "startedAt" : i === 1 ? "amount" : `k${i}`,
            i === 0 ? "2026-09-18T09:14:00Z" : i === 1 ? 99000 : i,
          ]),
        ),
      ),
    );
  await page.getByRole("button", { name: "Run demo", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Tree complete");
  const details = page.locator(".preview-canvas .details-list");
  await expect(details).toBeVisible();
  await expect(details.locator("time")).toHaveText("Sep 18, 2026, 9:14 AM");
  await expect(details.locator("dd", { hasText: /^99000$/ })).toHaveCount(1);
});

test("demo formats money, epochs, percentages, and sizes with the raw value in reach", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("JSON input").fill(
    JSON.stringify({
      currency: "usd",
      amount_due: 128000,
      created: 1758196800,
      pop: 0.35,
      size_bytes: 4976000,
      requests: 18420,
    }),
  );
  await page.getByRole("button", { name: "Run demo", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Tree complete");
  const canvas = page.locator(".preview-canvas");
  await expect(canvas.locator('data[value="128000"]')).toHaveText("$1,280.00");
  await expect(canvas.locator('time[title="1758196800"]')).toHaveText(
    "Sep 18, 2025, 12:00 PM",
  );
  await expect(canvas.locator('data[value="0.35"]')).toHaveText("35%");
  await expect(canvas.locator('data[value="4976000"]')).toHaveText("4.7 MB");
  await expect(canvas.locator('data[value="18420"]')).toHaveText("18,420");
  await expect(canvas.locator(".leaf-hero data")).toHaveText("$1,280.00");
});

test("stream decoder handles split UTF-8 and detects truncated output", async () => {
  const event: StreamEvent = {
    type: "node",
    node: {
      id: "n",
      parentId: null,
      depth: 0,
      label: "Café",
      path: ["café"],
      status: "pending",
    },
  };
  const bytes = new TextEncoder().encode(
    `${JSON.stringify(event)}\n${JSON.stringify({ type: "done", durationMs: 1, calls: 0, limited: false })}\n`,
  );
  const received: StreamEvent[] = [];
  await Effect.runPromise(
    consumeStream(
      new Response(
        new ReadableStream({
          start(controller) {
            for (const byte of bytes)
              controller.enqueue(new Uint8Array([byte]));
            controller.close();
          },
        }),
      ),
      (event) => received.push(event),
    ),
  );
  expect(received[0]).toEqual(event);
  await expect(
    Effect.runPromise(
      consumeStream(new Response(`${JSON.stringify(event)}\n`), () => {}),
    ),
  ).rejects.toThrow("connection ended");
});

test("Jev response validation rejects unsupported choices and missing answers", () => {
  const evaluation = {
    state: "sample",
    questions: {
      component: {
        type: "choice",
        instructions: "Choose",
        criteria: { card: "A card" },
      },
    },
  } satisfies Parameters<typeof parseResult>[1];
  expect(() =>
    Effect.runSync(
      parseResult(
        { answers: {}, usage: { input_tokens: 1, output_tokens: 1 } },
        evaluation,
      ),
    ),
  ).toThrow("omitted");
  expect(() =>
    Effect.runSync(
      parseResult(
        {
          answers: {
            component: {
              type: "choice",
              choice: "script",
              confidence: 1,
              probabilities: { script: 1 },
            },
          },
          usage: { input_tokens: 1, output_tokens: 1 },
        },
        evaluation,
      ),
    ),
  ).toThrow("invalid choice");
});

test("leaf rows, avatars, and secondary roles are styled", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("JSON input").fill(
    JSON.stringify({
      user: {
        name: "Sam",
        avatar: "https://avatars.githubusercontent.com/u/1?v=4",
        email: "sam@example.com",
        created_at: "2026-09-18T10:00:00Z",
        object: "user",
      },
    }),
  );
  await page.getByRole("button", { name: "Run demo", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Tree complete");
  const field = page.locator(".leaf-list:not(.leaf-meta) .leaf-field").first();
  const styles = await field.evaluate((element) => {
    const computed = getComputedStyle(element);
    const label = element.querySelector(".leaf-label");
    const value = element.querySelector(".leaf-value");
    return {
      display: computed.display,
      columns: computed.gridTemplateColumns.split(" ").length,
      labelRight: label?.getBoundingClientRect().right ?? 0,
      valueLeft: value?.getBoundingClientRect().left ?? 0,
    };
  });
  expect(styles.display).toBe("grid");
  expect(styles.columns).toBe(2);
  expect(styles.valueLeft - styles.labelRight).toBeGreaterThanOrEqual(12);
  const avatar = page.locator(".card-header .avatar").first();
  const box = await avatar.boundingBox();
  expect(box?.width).toBeLessThanOrEqual(48);
  await expect(page.locator(".leaf-meta .leaf-field")).toHaveCount(1);
  await expect(page.locator(".hidden-note")).toHaveText("1 property hidden");
});

test("secondaries fall back to rows when nothing primary sits above them", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("JSON input").fill(
    JSON.stringify({
      repo: {
        name: "Margherita",
        html_url: "https://github.com/derrh/margherita",
        created_at: "2026-09-17T16:12:04Z",
        pushed_at: "2026-09-18T22:08:41Z",
        node_id: "R_kgDO",
      },
    }),
  );
  await page.getByRole("button", { name: "Run demo", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Tree complete");
  const card = page.locator('section[data-component="card"]');
  await expect(card.locator(".leaf-meta")).toHaveCount(0);
  await expect(card.locator(".leaf-rows .leaf-field")).toHaveCount(4);
});

test("mobile layout contains long values without horizontal page overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByLabel("JSON input").fill(
    JSON.stringify({
      text: "value".repeat(100),
      url: `https://example.com/${"path/".repeat(40)}`,
    }),
  );
  await page.getByRole("button", { name: "Run demo", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Tree complete");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
