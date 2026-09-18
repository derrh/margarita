import { expect, test } from "@playwright/test";
import { Effect } from "effect";
import type { StreamEvent } from "../src/lib/experiment";
import { type Evaluator, growTree } from "../src/lib/planner";
import { consumeStream } from "../src/lib/stream";

test("interrupting a pending read cancels the response and releases its lock", async () => {
  let notifyRead = () => {};
  const reading = new Promise<void>((resolve) => {
    notifyRead = resolve;
  });
  let cancellations = 0;
  const body = new ReadableStream<Uint8Array>(
    {
      pull() {
        notifyRead();
      },
      cancel() {
        cancellations++;
      },
    },
    { highWaterMark: 0 },
  );
  const controller = new AbortController();
  const received: StreamEvent[] = [];
  const consumption = Effect.runPromise(
    consumeStream(new Response(body), (event) => received.push(event)),
    { signal: controller.signal },
  );
  const interrupted = expect(consumption).rejects.toThrow();

  await reading;
  expect(body.locked).toBe(true);
  controller.abort();
  await interrupted;

  expect(cancellations).toBe(1);
  expect(body.locked).toBe(false);
  expect(received).toEqual([]);
});

for (const { name, text, message } of [
  {
    name: "malformed events",
    text: '{"type":"node","node":{}}\n',
    message: "The server sent an invalid tree event. Try again.",
  },
  {
    name: "server error events",
    text: '{"type":"error","message":"Jev is unavailable."}\n',
    message: "Jev is unavailable.",
  },
  {
    name: "oversized terminated events",
    text: `${"x".repeat(1_000_001)}\n`,
    message: "The server event was too large.",
  },
  {
    name: "oversized unterminated events",
    text: "x".repeat(1_000_001),
    message: "The server event was too large.",
  },
]) {
  test(`stream failure cancels and unlocks the reader for ${name}`, async () => {
    let cancellations = 0;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(text));
      },
      cancel() {
        cancellations++;
      },
    });
    const received: StreamEvent[] = [];

    await expect(
      Effect.runPromise(
        consumeStream(new Response(body), (event) => received.push(event)),
      ),
    ).rejects.toThrow(message);

    expect(cancellations).toBe(1);
    expect(body.locked).toBe(false);
    expect(received).toEqual([]);
  });
}

test("truncated streams preserve delivered nodes and release the reader", async () => {
  const pending: StreamEvent = {
    type: "node",
    node: {
      id: "node-0",
      parentId: null,
      depth: 0,
      label: "Overview",
      recordIds: ["one"],
      status: "pending",
    },
  };
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(JSON.stringify(pending)));
      controller.close();
    },
  });
  const received: StreamEvent[] = [];

  await expect(
    Effect.runPromise(
      consumeStream(new Response(body), (event) => received.push(event)),
    ),
  ).rejects.toThrow("The connection ended before generation finished.");

  expect(received).toEqual([pending]);
  expect(body.locked).toBe(false);
});

test("aborting an in-flight evaluation runs its finalizer and emits no ready node", async () => {
  let notifyEvaluation = () => {};
  const evaluating = new Promise<void>((resolve) => {
    notifyEvaluation = resolve;
  });
  let finalizations = 0;
  let calls = 0;
  const evaluate: Evaluator = () =>
    Effect.gen(function* () {
      calls++;
      notifyEvaluation();
      return yield* Effect.never;
    }).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          finalizations++;
        }),
      ),
    );
  const controller = new AbortController();
  const iterator = growTree({
    records: [{ id: "one", value: 1 }],
    evaluate,
    signal: controller.signal,
  });

  expect(await iterator.next()).toMatchObject({
    done: false,
    value: { type: "node", node: { status: "pending" } },
  });
  const next = iterator.next();
  const interrupted = expect(next).rejects.toThrow();
  await evaluating;
  controller.abort();
  await interrupted;

  expect(calls).toBe(1);
  expect(finalizations).toBe(1);
  expect(await iterator.next()).toMatchObject({ done: true });
});
