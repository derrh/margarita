import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { Effect } from "effect";
import { type Answer, limits, type StreamEvent } from "../src/lib/experiment";
import { parseResult } from "../src/lib/jev.server";
import { type Evaluator, growTree } from "../src/lib/planner";
import { type DataRecord, parseRecords } from "../src/lib/records";
import { sample } from "../src/lib/sample";
import { consumeStream } from "../src/lib/stream";

test("demo grows parent-first through the production Workers stream", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Run demo", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Growing the tree");
  await expect(page.locator('[data-node-id="node-0"]')).toBeVisible();
  await expect(page.getByTestId("pending-node")).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Tree complete");
  await expect(page.getByTestId("generated-node")).toHaveCount(4);
  await expect(page.locator(".preview-canvas")).toContainText(
    "Checkout failures",
  );
  await expect(page.locator(".preview-canvas")).toContainText("Design review");
  await page.getByText("Decision inspector", { exact: false }).click();
  await page.getByRole("button", { name: "node-0 grid" }).click();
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
    .getByLabel("JSON records")
    .fill(
      JSON.stringify([
        { id: "new", nested: { hello: "world" }, enabled: false },
      ]),
    );
  await page.getByRole("button", { name: "Run demo", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Tree complete");
  await expect(page.getByTestId("generated-node")).toHaveCount(1);
  await expect(page.locator(".preview-canvas")).toContainText(
    '{"hello":"world"}',
  );
  await expect(page.locator(".preview-canvas")).toContainText("false");
  await expect(page.locator(".preview-canvas")).not.toContainText(
    "Checkout failures",
  );
});

test("rejects bad JSON and duplicate IDs before starting", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page.getByLabel("JSON records").fill("[");
  await page.getByRole("button", { name: "Run demo", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("valid JSON");
  const response = await request.post("/api/generate", {
    data: { mode: "demo", records: [{ id: "x" }, { id: "x" }] },
  });
  expect(response.status()).toBe(400);
  expect(await response.json()).toEqual({
    error: "Duplicate id: x. Give each object a unique id.",
  });
  expect(Effect.runSync(parseRecords([{ id: 1 }, { id: "1" }]))).toHaveLength(
    2,
  );
  expect(() => Effect.runSync(parseRecords([{ id: "" }]))).toThrow("nonempty");
});

test("rejects oversized and cross-origin requests", async ({ request }) => {
  const oversized = await request.post("/api/generate", {
    data: {
      mode: "demo",
      records: [{ id: "x", data: "x".repeat(limits.bytes) }],
    },
  });
  expect(oversized.status()).toBe(400);
  const crossOrigin = await request.post("/api/generate", {
    headers: { Origin: "https://other.example" },
    data: { mode: "demo", records: sample },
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

const branching: Evaluator = (evaluation) =>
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
          ? "stack" in question.criteria
            ? "stack"
            : "table"
          : (keys.find((key) => key !== "records") ?? keys[0]);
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

test("planner preserves its event, prompt, and binding contract", async () => {
  const records: DataRecord[] = [
    { id: 1, kind: "issue", title: "Checkout", nested: { count: 2 } },
    { id: "1", kind: "issue", title: "Search", active: false },
    { id: "meeting", kind: "meeting", title: "Review", time: "14:00" },
  ];
  const events: StreamEvent[] = [];
  for await (const event of growTree({
    records,
    evaluate: branching,
    signal: new AbortController().signal,
  })) {
    if (event.type === "node" && event.node.status === "ready") {
      events.push({ ...event, node: { ...event.node, durationMs: 0 } });
    } else if (event.type === "done") {
      events.push({ ...event, durationMs: 0 });
    } else events.push(event);
  }
  const baseline: unknown = JSON.parse(
    readFileSync(
      new URL("./fixtures/planner-contract.json", import.meta.url),
      "utf8",
    ),
  );
  expect(events).toEqual(baseline);
});

test("recursive partitions preserve every record exactly once and obey budgets", async () => {
  const records: DataRecord[] = Array.from({ length: 24 }, (_, i) => ({
    id: i,
    team: i % 2,
    region: i % 3,
    service: i % 4,
    message: `record ${i}`,
  }));
  const events: StreamEvent[] = [];
  for await (const event of growTree({
    records,
    evaluate: branching,
    signal: new AbortController().signal,
  }))
    events.push(event);
  const nodes = events.flatMap((event) =>
    event.type === "node" && event.node.status === "ready" ? [event.node] : [],
  );
  expect(nodes.length).toBeLessThanOrEqual(limits.nodes);
  expect(Math.max(...nodes.map((node) => node.depth))).toBeLessThanOrEqual(
    limits.depth,
  );
  const leaves = nodes.filter((node) => node.decision.children === "none");
  expect(leaves.flatMap((node) => node.recordIds).sort()).toEqual(
    records.map((record) => record.id).sort(),
  );
  for (const node of nodes.filter((node) => node.parentId !== null)) {
    const parent = nodes.find((candidate) => candidate.id === node.parentId);
    expect(parent).toBeDefined();
    expect(parent?.recordIds.length).toBeGreaterThan(node.recordIds.length);
    expect(node.evaluation.state).toMatchObject({
      input: records,
      ancestors: expect.arrayContaining([
        expect.objectContaining({ id: parent?.id }),
      ]),
    });
  }
  expect(events.at(-1)?.type).toBe("done");
});

test("cancellation prevents the next evaluation", async () => {
  const controller = new AbortController();
  let calls = 0;
  const iterator = growTree({
    records: sample,
    signal: controller.signal,
    evaluate: (evaluation) => {
      calls++;
      return branching(evaluation);
    },
  });
  await iterator.next();
  await iterator.next();
  controller.abort();
  await expect(iterator.next()).rejects.toThrow();
  expect(calls).toBe(1);
});

test("stream decoder handles split UTF-8 and detects truncated output", async () => {
  const event: StreamEvent = {
    type: "node",
    node: {
      id: "n",
      parentId: null,
      depth: 0,
      label: "Café",
      recordIds: ["x"],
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

test("mobile layout contains long values without horizontal page overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page
    .getByLabel("JSON records")
    .fill(JSON.stringify([{ id: "long", text: "value".repeat(100) }]));
  await page.getByRole("button", { name: "Run demo", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Tree complete");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
