import { Effect, Either } from "effect";
import { readLimitedJson } from "./body";
import { demoEvaluator } from "./demo";
import { InputError } from "./errors";
import { limits, type StreamEvent } from "./experiment";
import { jevEvaluator } from "./jev.server";
import { isObject, parseValue } from "./json";
import { growTree } from "./planner";

function parseRequest(request: Request) {
  return Effect.gen(function* () {
    const value = yield* readLimitedJson(request.body, limits.bytes);
    if (!isObject(value) || (value.mode !== "live" && value.mode !== "demo")) {
      return yield* Effect.fail(
        new InputError({ message: "Choose live or demo mode." }),
      );
    }
    if (!Object.hasOwn(value, "input"))
      return yield* Effect.fail(
        new InputError({ message: "Send the JSON to render as input." }),
      );
    const input = yield* parseValue(value.input);
    return { input, mode: value.mode };
  });
}

function requestError(request: Request): Response | undefined {
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json(
      { error: "Cross-origin requests are not supported." },
      { status: 403 },
    );
  }
  if (!request.headers.get("Content-Type")?.startsWith("application/json")) {
    return Response.json({ error: "Send application/json." }, { status: 415 });
  }
}

function treeResponse(
  iterator: AsyncGenerator<StreamEvent>,
  signal: AbortSignal,
  abort: AbortController,
) {
  const encoder = new TextEncoder();
  const encode = (event: StreamEvent) =>
    encoder.encode(`${JSON.stringify(event)}\n`);
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const event = await iterator.next();
        if (abort.signal.aborted) return;
        if (event.done) controller.close();
        else controller.enqueue(encode(event.value));
      } catch (error) {
        if (abort.signal.aborted) return;
        controller.enqueue(
          encode({
            type: "error",
            message: signal.aborted
              ? "Generation timed out. The partial tree is preserved; try a smaller input."
              : error instanceof Error
                ? error.message
                : "Generation failed. Try again.",
          }),
        );
        controller.close();
      }
    },
    async cancel() {
      abort.abort();
      await iterator.return(undefined);
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-store, no-transform",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function generateResponse(request: Request): Promise<Response> {
  const invalid = requestError(request);
  if (invalid) return invalid;
  const input = await Effect.runPromise(Effect.either(parseRequest(request)), {
    signal: request.signal,
  });
  if (Either.isLeft(input)) {
    return Response.json({ error: input.left.message }, { status: 400 });
  }
  const { input: value, mode } = input.right;
  const key = process.env.TYPESAFE_API_KEY;
  if (mode === "live" && !key) {
    return Response.json(
      {
        error:
          "Add TYPESAFE_API_KEY to apps/web/.dev.vars, then restart the dev server. You can run the demo without a key.",
      },
      { status: 503 },
    );
  }
  const abort = new AbortController();
  const signal = AbortSignal.any([
    request.signal,
    abort.signal,
    AbortSignal.timeout(180_000),
  ]);
  const iterator = growTree({
    input: value,
    evaluate: mode === "live" && key ? jevEvaluator(key) : demoEvaluator,
    signal,
  });
  return treeResponse(iterator, signal, abort);
}

export function configurationResponse(): Response {
  return Response.json(
    { configured: Boolean(process.env.TYPESAFE_API_KEY) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
