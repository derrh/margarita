import { Effect } from "effect";
import { EvaluationError } from "./errors";
import type { Answer, Evaluation } from "./experiment";
import { isObject } from "./json";
import type { Evaluator } from "./planner";

function pick(preferences: string[], available: string[]): string {
  const choice = preferences.find((name) => available.includes(name));
  if (!choice) throw new Error("No demo choices available.");
  return choice;
}

function componentPreferences(state: unknown): string[] {
  const value = isObject(state) ? state.value : undefined;
  const depth =
    isObject(state) && isObject(state.node) ? Number(state.node.depth) : 0;
  if (Array.isArray(value)) {
    const uniform = value.every(isObject);
    if (uniform && value.length > 6) return ["table", "details"];
    if (uniform) return ["grid", "table", "details"];
    return ["stack", "details"];
  }
  if (isObject(value))
    return depth === 0 ? ["stack", "card", "details"] : ["card", "details"];
  return ["datetime", "avatar", "link", "badge", "value"];
}

function childPreferences(state: unknown, id: string): string[] {
  const index = Number(id.slice("child_".length));
  const parent = isObject(state) ? state.value : undefined;
  const child =
    Array.isArray(parent) || isObject(parent)
      ? Object.values(parent)[index]
      : undefined;
  const short =
    typeof child === "boolean" ||
    (typeof child === "string" && child.length <= 24 && !/[\n:]/.test(child));
  return short
    ? ["datetime", "avatar", "link", "badge", "value"]
    : ["datetime", "avatar", "link", "value", "badge"];
}

function demoAnswers(evaluation: Evaluation) {
  const answers: Record<string, Answer> = {};
  for (const [id, question] of Object.entries(evaluation.questions)) {
    if (question.type === "noul") {
      answers[id] = { type: "noul", noul: 0.9 };
      continue;
    }
    const keys = Object.keys(question.criteria);
    const choice = pick(
      id === "component"
        ? componentPreferences(evaluation.state)
        : childPreferences(evaluation.state, id),
      keys,
    );
    answers[id] = {
      type: "choice",
      choice,
      confidence: 1,
      probabilities: Object.fromEntries(
        keys.map((key) => [key, key === choice ? 1 : 0]),
      ),
    };
  }
  return { answers, usage: { input_tokens: 0, output_tokens: 0 } };
}
export const demoEvaluator: Evaluator = (evaluation) =>
  Effect.gen(function* () {
    yield* Effect.sleep(300);
    return yield* Effect.try({
      try: () => demoAnswers(evaluation),
      catch: (error) =>
        new EvaluationError({
          message:
            error instanceof Error
              ? error.message
              : "No demo choices available.",
        }),
    });
  });
