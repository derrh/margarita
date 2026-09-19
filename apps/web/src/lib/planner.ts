import { Effect, Either } from "effect";
import type { EvaluationError } from "./errors";
import {
  type Evaluation,
  type EvaluationResult,
  type JsonValue,
  limits,
  type NodeContext,
  type Role,
  type StreamEvent,
  type TreeNode,
} from "./experiment";
import { isComposite, type Scope } from "./json";
import { bindDecision, planNode } from "./node-plan";

export type Evaluator = (
  evaluation: Evaluation,
) => Effect.Effect<EvaluationResult, EvaluationError>;

type Reuse = { from: string; result: EvaluationResult };

export async function* growTree({
  input,
  evaluate,
  signal,
}: {
  input: JsonValue;
  evaluate: Evaluator;
  signal: AbortSignal;
}): AsyncGenerator<StreamEvent> {
  const started = Date.now();
  const tree: TreeNode[] = [];
  let calls = 0;
  let limited = false;

  function register(
    scope: Scope,
    parentId: string | null,
    depth: number,
  ): { context: NodeContext; position: number; pending: TreeNode } {
    const context: NodeContext = {
      id: `node-${tree.length}`,
      parentId,
      depth,
      label: scope.label,
      path: scope.path,
      ...(scope.members ? { members: scope.members } : {}),
    };
    const pending: TreeNode = { ...context, status: "pending" };
    tree.push(pending);
    return { context, position: tree.length - 1, pending };
  }

  async function* visit(
    scope: Scope,
    context: NodeContext,
    position: number,
    ancestors: TreeNode[],
    budget: number,
    role: Role,
    reuse: Reuse | undefined,
  ): AsyncGenerator<StreamEvent> {
    signal.throwIfAborted();
    const plan = planNode({
      input,
      scope,
      context,
      ancestors,
      tree,
      budget: Math.min(budget, limits.calls - calls),
      role,
    });
    const decision = Effect.gen(function* () {
      const requestStarted = Date.now();
      const result = reuse ? reuse.result : yield* evaluate(plan.evaluation);
      const binding = yield* bindDecision(
        plan,
        result,
        reuse ? "lenient" : "strict",
      );
      return {
        result,
        binding,
        durationMs: reuse ? 0 : Date.now() - requestStarted,
      };
    });
    const outcome = await Effect.runPromise(Effect.either(decision), {
      signal,
    });
    signal.throwIfAborted();
    if (Either.isLeft(outcome)) throw outcome.left;
    if (!reuse) calls++;
    const { result, binding, durationMs } = outcome.right;
    const node: TreeNode = {
      ...context,
      status: "ready",
      durationMs,
      decision: binding.decision,
      evaluation: plan.evaluation,
      result,
      ...(reuse ? { reusedFrom: reuse.from } : {}),
    };
    tree[position] = node;
    yield { type: "node", node };
    if (!binding.decision.expanded) {
      if (isComposite(scope.value) && !plan.canExpand) limited = true;
      return;
    }
    const pending: {
      scope: Scope;
      context: NodeContext;
      position: number;
    }[] = [];
    for (const child of binding.children) {
      signal.throwIfAborted();
      const registered = register(child.scope, node.id, node.depth + 1);
      if (child.atomic) {
        const derived: TreeNode = {
          ...registered.context,
          status: "derived",
          decision: {
            component: child.atomic,
            expanded: false,
            role: child.role,
            presets: {},
          },
          decidedBy: node.id,
        };
        tree[registered.position] = derived;
        yield { type: "node", node: derived };
      } else {
        pending.push({ scope: child.scope, ...registered });
        yield { type: "node", node: registered.pending };
      }
    }
    const uniform = binding.decision.presets.elements === "uniform";
    const childBudget = Math.floor(
      (budget - 1) / Math.max(uniform ? 1 : pending.length, 1),
    );
    let first: Reuse | undefined;
    for (const child of pending) {
      yield* visit(
        child.scope,
        child.context,
        child.position,
        [...ancestors, node],
        childBudget,
        "primary",
        uniform ? first : undefined,
      );
      const decided = tree[child.position];
      if (uniform && !first && decided?.status === "ready")
        first = { from: decided.id, result: decided.result };
    }
  }

  const root: Scope = { path: [], label: "Root", value: input };
  const { context, position, pending } = register(root, null, 0);
  yield { type: "node", node: pending };
  yield* visit(root, context, position, [], limits.calls, "primary", undefined);
  yield { type: "done", durationMs: Date.now() - started, calls, limited };
}
