import { Effect, Either } from "effect";
import type { EvaluationError } from "./errors";
import {
  type Evaluation,
  type EvaluationResult,
  limits,
  type NodeContext,
  type StreamEvent,
  type TreeNode,
} from "./experiment";
import { bindDecision, type Group, planNode } from "./node-plan";
import type { DataRecord } from "./records";

export type Evaluator = (
  evaluation: Evaluation,
) => Effect.Effect<EvaluationResult, EvaluationError>;

export async function* growTree({
  records,
  evaluate,
  signal,
}: {
  records: DataRecord[];
  evaluate: Evaluator;
  signal: AbortSignal;
}): AsyncGenerator<StreamEvent> {
  const started = Date.now();
  const tree: TreeNode[] = [];
  let calls = 0;
  let limited = false;

  async function* visit(
    group: Group,
    parentId: string | null,
    depth: number,
    ancestors: TreeNode[],
    budget: number,
  ): AsyncGenerator<StreamEvent> {
    signal.throwIfAborted();
    const context: NodeContext = {
      id: `node-${tree.length}`,
      parentId,
      depth,
      label: group.label,
      recordIds: group.records.map((record) => record.id),
    };
    const pending: TreeNode = { ...context, status: "pending" };
    const position = tree.length;
    tree.push(pending);
    yield { type: "node", node: pending };
    const plan = planNode({ records, group, context, ancestors, tree, budget });
    const decision = Effect.gen(function* () {
      const requestStarted = Date.now();
      const result = yield* evaluate(plan.evaluation);
      const binding = yield* bindDecision(plan, result);
      return { result, binding, durationMs: Date.now() - requestStarted };
    });
    const outcome = await Effect.runPromise(Effect.either(decision), {
      signal,
    });
    signal.throwIfAborted();
    if (Either.isLeft(outcome)) throw outcome.left;
    calls++;
    const { result, binding, durationMs } = outcome.right;
    const node: TreeNode = {
      ...context,
      status: "ready",
      durationMs,
      decision: binding.decision,
      evaluation: plan.evaluation,
      result,
    };
    tree[position] = node;
    yield { type: "node", node };
    if (binding.groups.length > 0) {
      const childBudget = Math.floor((budget - 1) / binding.groups.length);
      for (const child of binding.groups)
        yield* visit(
          child,
          node.id,
          depth + 1,
          [...ancestors, node],
          childBudget,
        );
    } else if (group.records.length > 1 && !plan.canBranch) limited = true;
  }
  yield* visit({ label: "Overview", records }, null, 0, [], limits.nodes);
  yield { type: "done", durationMs: Date.now() - started, calls, limited };
}
