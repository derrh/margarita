import { Effect, Schema } from "effect";
import { readLimitedJson } from "./body";
import { EvaluationError } from "./errors";
import {
  type Answer,
  type Evaluation,
  type EvaluationResult,
  EvaluationResultSchema,
  ProbabilitySchema,
} from "./experiment";
import type { Evaluator } from "./planner";
import { isObject } from "./records";

const probability = Schema.is(ProbabilitySchema);
const isUsage = Schema.is(EvaluationResultSchema.fields.usage);

function parseResultValue(
  value: unknown,
  evaluation: Evaluation,
): EvaluationResult {
  if (!isObject(value) || !isObject(value.answers) || !isObject(value.usage))
    throw new Error("Jev returned an invalid response.");
  const answers: Record<string, Answer> = {};
  for (const [id, question] of Object.entries(evaluation.questions)) {
    const answer = value.answers[id];
    if (!isObject(answer) || answer.type !== question.type)
      throw new Error(`Jev omitted the ${id} answer.`);
    if (question.type === "noul") {
      if (!probability(answer.noul))
        throw new Error("Jev returned an invalid yes/no probability.");
      answers[id] = { type: "noul", noul: answer.noul };
    } else {
      if (
        typeof answer.choice !== "string" ||
        !Object.hasOwn(question.criteria, answer.choice) ||
        !isObject(answer.probabilities) ||
        !probability(answer.confidence)
      )
        throw new Error("Jev returned an invalid choice.");
      const probabilities: Record<string, number> = {};
      for (const key of Object.keys(question.criteria)) {
        const value = answer.probabilities[key];
        if (!probability(value))
          throw new Error("Jev returned an invalid choice distribution.");
        probabilities[key] = value;
      }
      answers[id] = {
        type: "choice",
        choice: answer.choice,
        confidence: answer.confidence,
        probabilities,
      };
    }
  }
  if (
    !isUsage(value.usage) ||
    !Number.isSafeInteger(value.usage.input_tokens) ||
    !Number.isSafeInteger(value.usage.output_tokens)
  )
    throw new Error("Jev returned invalid usage information.");
  const { input_tokens, output_tokens } = value.usage;
  return { answers, usage: { input_tokens, output_tokens } };
}

export function parseResult(
  value: unknown,
  evaluation: Evaluation,
): Effect.Effect<EvaluationResult, EvaluationError> {
  return Effect.try({
    try: () => parseResultValue(value, evaluation),
    catch: (error) =>
      new EvaluationError({
        message:
          error instanceof Error
            ? error.message
            : "Jev returned an invalid response.",
      }),
  });
}

function statusError(status: number): EvaluationError {
  if (status === 401)
    return new EvaluationError({
      message:
        "Jev rejected the API key. Check TYPESAFE_API_KEY on the server.",
    });
  if (status === 429 || status === 529)
    return new EvaluationError({
      message:
        "Jev is busy or rate limited. Wait a moment, then generate again.",
    });
  return new EvaluationError({
    message: `Jev returned HTTP ${status}. The partial tree is preserved; try again.`,
  });
}

export function jevEvaluator(apiKey: string): Evaluator {
  return (evaluation) =>
    Effect.scoped(
      Effect.gen(function* () {
        const abort = new AbortController();
        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
        const response = yield* Effect.tryPromise({
          try: (signal) =>
            fetch("https://api.typesafe.ai/v1/systemone", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ model: "jev-latest", ...evaluation }),
              signal: AbortSignal.any([signal, abort.signal]),
            }),
          catch: () =>
            new EvaluationError({
              message:
                "Couldn't reach Jev within 30 seconds. Check your connection and try again.",
            }),
        });
        if (!response.ok) {
          yield* Effect.promise(async () => {
            await response.body?.cancel().catch(() => {});
          });
          return yield* Effect.fail(statusError(response.status));
        }
        const value = yield* readLimitedJson(response.body, 256_000).pipe(
          Effect.mapError(
            (error) => new EvaluationError({ message: error.message }),
          ),
        );
        return yield* parseResult(value, evaluation);
      }),
    ).pipe(
      Effect.timeoutFail({
        duration: 30_000,
        onTimeout: () =>
          new EvaluationError({
            message:
              "Couldn't reach Jev within 30 seconds. Check your connection and try again.",
          }),
      }),
    );
}
