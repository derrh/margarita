import { Effect, Either, Schema } from "effect";
import { useEffect, useReducer, useRef, useState } from "react";
import { TransportError } from "../lib/errors";
import type { GenerationMode, StreamEvent, TreeNode } from "../lib/experiment";
import { type DataRecord, parseInput } from "../lib/records";
import { sample } from "../lib/sample";
import { consumeStream } from "../lib/stream";

export type RunState =
  | { kind: "idle" }
  | { kind: "running" }
  | { kind: "stopped" }
  | { kind: "error"; message: string }
  | { kind: "done"; durationMs: number; calls: number; limited: boolean };

export type ExperimentState = {
  runId: number;
  records: readonly DataRecord[];
  nodes: readonly TreeNode[];
  mode: GenerationMode;
  run: RunState;
};

type Action =
  | {
      type: "start";
      runId: number;
      records: DataRecord[];
      mode: GenerationMode;
    }
  | { type: "event"; runId: number; event: StreamEvent }
  | { type: "failed"; runId: number; message: string }
  | { type: "invalid"; message: string }
  | { type: "stop" };

const initialState: ExperimentState = {
  runId: 0,
  records: [],
  nodes: [],
  mode: "live",
  run: { kind: "idle" },
};

function reducer(state: ExperimentState, action: Action): ExperimentState {
  switch (action.type) {
    case "start":
      return {
        runId: action.runId,
        records: action.records,
        mode: action.mode,
        nodes: [],
        run: { kind: "running" },
      };
    case "invalid":
      return { ...state, run: { kind: "error", message: action.message } };
    case "stop":
      return { ...state, run: { kind: "stopped" } };
    case "failed":
      if (action.runId !== state.runId) return state;
      return { ...state, run: { kind: "error", message: action.message } };
    case "event": {
      if (action.runId !== state.runId) return state;
      const event = action.event;
      switch (event.type) {
        case "node": {
          const exists = state.nodes.some((node) => node.id === event.node.id);
          const nodes = exists
            ? state.nodes.map((node) =>
                node.id === event.node.id ? event.node : node,
              )
            : [...state.nodes, event.node];
          return { ...state, nodes };
        }
        case "done":
          return {
            ...state,
            run: {
              kind: "done",
              durationMs: event.durationMs,
              calls: event.calls,
              limited: event.limited,
            },
          };
        case "error":
          return { ...state, run: { kind: "error", message: event.message } };
        default: {
          const exhaustive: never = event;
          return exhaustive;
        }
      }
    }
    default: {
      const exhaustive: never = action;
      return exhaustive;
    }
  }
}

const configurationSchema = Schema.Struct({ configured: Schema.Boolean });
const errorResponseSchema = Schema.Struct({ error: Schema.String });

function transportError(error: unknown): TransportError {
  return new TransportError({
    message:
      error instanceof Error ? error.message : "Generation failed. Try again.",
  });
}

function requestGeneration(records: DataRecord[], mode: GenerationMode) {
  return Effect.gen(function* () {
    const response = yield* Effect.tryPromise({
      try: (signal) =>
        fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode, records }),
          signal,
        }),
      catch: transportError,
    });
    if (response.ok) return response;
    const body: unknown = yield* Effect.tryPromise({
      try: () => response.json(),
      catch: transportError,
    });
    const decoded = Schema.decodeUnknownEither(errorResponseSchema)(body);
    return yield* Effect.fail(
      new TransportError({
        message: Either.isRight(decoded)
          ? decoded.right.error
          : `Request failed: HTTP ${response.status}.`,
      }),
    );
  });
}

export function useExperiment() {
  const [input, setInput] = useState(JSON.stringify(sample, null, 2));
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [state, dispatch] = useReducer(reducer, initialState);
  const active = useRef<AbortController | null>(null);
  const nextRunId = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    const configuration = Effect.gen(function* () {
      const value: unknown = yield* Effect.tryPromise({
        try: async (signal) => {
          const response = await fetch("/api/generate", { signal });
          return response.json();
        },
        catch: transportError,
      });
      return yield* Schema.decodeUnknown(configurationSchema)(value);
    });
    void Effect.runPromise(Effect.either(configuration), {
      signal: controller.signal,
    })
      .then((result) => {
        if (!controller.signal.aborted && Either.isRight(result))
          setConfigured(result.right.configured);
      })
      .catch(() => {});
    return () => {
      controller.abort();
      active.current?.abort();
    };
  }, []);

  async function generate(mode: GenerationMode) {
    const parsed = Effect.runSync(Effect.either(parseInput(input)));
    if (Either.isLeft(parsed)) {
      dispatch({ type: "invalid", message: parsed.left.message });
      return;
    }
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const runId = ++nextRunId.current;
    const records = parsed.right;
    dispatch({ type: "start", runId, records, mode });

    const isCurrent = () =>
      active.current === controller && !controller.signal.aborted;
    const generation = Effect.gen(function* () {
      const response = yield* requestGeneration(records, mode);
      yield* consumeStream(response, (event) => {
        if (isCurrent()) dispatch({ type: "event", runId, event });
      });
    });
    try {
      const result = await Effect.runPromise(Effect.either(generation), {
        signal: controller.signal,
      });
      if (isCurrent() && Either.isLeft(result))
        dispatch({ type: "failed", runId, message: result.left.message });
    } catch (error) {
      if (isCurrent())
        dispatch({
          type: "failed",
          runId,
          message: transportError(error).message,
        });
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  function stop() {
    active.current?.abort();
    active.current = null;
    dispatch({ type: "stop" });
  }

  return { input, setInput, configured, state, generate, stop };
}
