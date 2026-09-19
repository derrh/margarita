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
    if (uniform && value.length > 6) return ["groups", "table", "details"];
    if (uniform) return ["groups", "grid", "table", "details"];
    return ["stack", "details"];
  }
  if (isObject(value))
    return depth === 0 ? ["stack", "card", "details"] : ["card", "details"];
  return ["datetime", "avatar", "link", "badge", "value"];
}

function childAt(state: unknown, index: number) {
  const parent = isObject(state) ? state.value : undefined;
  const entries =
    Array.isArray(parent) || isObject(parent) ? Object.entries(parent) : [];
  return entries[index] ?? ["", undefined];
}

const titleKeys = ["title", "name", "login", "full_name", "description"];
const hiddenKeys = /^(object|cod|type|_.*)$/;
const secondaryKeys = /(^id$|_id$|Id$|_at$|At$|url|Url|href)/;

function titlePreferences(state: unknown, keys: string[]): string[] {
  const ranked = keys
    .filter((key) => key !== "none")
    .map((key) => {
      const [name] = childAt(state, Number(key.slice("child_".length)));
      const rank = titleKeys.indexOf(name);
      return { key, rank: rank === -1 ? Number.MAX_SAFE_INTEGER : rank };
    })
    .filter((entry) => entry.rank !== Number.MAX_SAFE_INTEGER)
    .sort((a, b) => a.rank - b.rank)
    .map((entry) => entry.key);
  return [...ranked, "none"];
}

function rolePreferences(state: unknown, id: string): string[] {
  const [name] = childAt(state, Number(id.slice("role_".length)));
  if (hiddenKeys.test(name)) return ["hidden", "secondary", "primary"];
  if (secondaryKeys.test(name)) return ["secondary", "primary"];
  return ["primary"];
}

const heroKeys = /(amount|total|value|count|requests|price|score|revenue)/i;

function heroPreferences(state: unknown, keys: string[]): string[] {
  const ranked = keys
    .filter((key) => key !== "none")
    .filter((key) => {
      const [name, value] = childAt(state, Number(key.slice("child_".length)));
      return typeof value === "number" && heroKeys.test(name);
    });
  return [...ranked, "none"];
}

function labelPreferences(keys: string[]): string[] {
  return keys.includes("short")
    ? ["short", "sentence", "raw"]
    : ["sentence", "raw"];
}

function columnName(state: unknown, id: string): string {
  const index = Number(/\d+/.exec(id)?.[0] ?? -1);
  const rows = isObject(state) && Array.isArray(state.value) ? state.value : [];
  const columns = [
    ...new Set(rows.flatMap((row) => (isObject(row) ? Object.keys(row) : []))),
  ];
  return columns[index] ?? "";
}

function presetPreferences(state: unknown, id: string): string[] {
  const node = isObject(state) && isObject(state.node) ? state.node : {};
  const ancestors =
    isObject(state) && Array.isArray(state.ancestors) ? state.ancestors : [];
  const parent = ancestors.at(-1);
  const children =
    isObject(state) && Array.isArray(state.children) ? state.children : [];
  if (id === "preset_density") {
    const nested =
      Number(node.depth) >= 2 ||
      (isObject(parent) && parent.component === "grid");
    return nested ? ["compact", "comfortable"] : ["comfortable", "compact"];
  }
  if (id === "preset_groupBy") return ["by_0"];
  if (id === "preset_rowLabel") return ["column_0", "none"];
  if (/^preset_column_\d+_format$/.test(id))
    return [
      "datetime",
      "epochDate",
      "epochMillis",
      "moneyMinor",
      "money",
      "percent",
      "percent100",
      "bytes",
      "number",
      "link",
      "badge",
      "value",
    ];
  if (/^preset_column_\d+_role$/.test(id)) {
    const columnKey = columnName(state, id);
    if (hiddenKeys.test(columnKey)) return ["hidden", "secondary", "primary"];
    if (secondaryKeys.test(columnKey)) return ["secondary", "primary"];
    return ["primary"];
  }
  if (id === "preset_secondaries") return ["footer"];
  if (id === "preset_list") return ["chips", "bullets"];
  if (id === "preset_elements") return ["uniform"];
  if (id === "preset_columns") {
    const count = children.length;
    return count <= 1 ? ["1", "2"] : count >= 5 ? ["3", "2"] : ["2", "3"];
  }
  return [];
}

function childPreferences(state: unknown, id: string): string[] {
  const [, child] = childAt(state, Number(id.slice("child_".length)));
  const short =
    typeof child === "boolean" ||
    (typeof child === "string" && child.length <= 24 && !/[\n:]/.test(child));
  const semantic = [
    "datetime",
    "epochDate",
    "epochMillis",
    "moneyMinor",
    "money",
    "percent",
    "percent100",
    "bytes",
    "number",
    "avatar",
    "link",
  ];
  return short
    ? [...semantic, "badge", "value"]
    : [...semantic, "value", "badge"];
}

function demoAnswers(evaluation: Evaluation) {
  const answers: Record<string, Answer> = {};
  for (const [id, question] of Object.entries(evaluation.questions)) {
    if (question.type === "noul") {
      answers[id] = { type: "noul", noul: 0.9 };
      continue;
    }
    const keys = Object.keys(question.criteria);
    const preferences =
      id === "component"
        ? componentPreferences(evaluation.state)
        : id === "title"
          ? titlePreferences(evaluation.state, keys)
          : id === "hero"
            ? heroPreferences(evaluation.state, keys)
            : id.startsWith("label_")
              ? labelPreferences(keys)
              : id.startsWith("role_")
                ? rolePreferences(evaluation.state, id)
                : id.startsWith("preset_")
                  ? presetPreferences(evaluation.state, id)
                  : childPreferences(evaluation.state, id);
    const choice = pick(preferences, keys);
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
