import { Effect } from "effect";
import { EvaluationError } from "./errors";
import type { Answer, Evaluation } from "./experiment";
import type { Evaluator } from "./planner";

function demoAnswers(evaluation: Evaluation) {
  const grouping = evaluation.questions.children;
  const groupKey =
    grouping?.type === "choice"
      ? Object.keys(grouping.criteria).find((key) => key !== "records")
      : undefined;
  const answers: Record<string, Answer> = {};
  for (const [id, question] of Object.entries(evaluation.questions)) {
    if (question.type === "noul") {
      answers[id] = { type: "noul", noul: 0.9 };
      continue;
    }
    const keys = Object.keys(question.criteria);
    const choice =
      id === "component"
        ? groupKey && "grid" in question.criteria
          ? "grid"
          : "card"
        : (groupKey ?? keys[0]);
    if (!choice) throw new Error("No demo choices available.");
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
