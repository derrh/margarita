import { Schema } from "effect";

export const limits = {
  bytes: 48_000,
  inputDepth: 12,
  depth: 8,
  calls: 48,
  children: 32,
};
export type GenerationMode = "live" | "demo";
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };
export const JsonValueSchema: Schema.Schema<JsonValue> = Schema.suspend(() =>
  Schema.Union(
    Schema.String,
    Schema.Number.pipe(Schema.finite()),
    Schema.Boolean,
    Schema.Null,
    Schema.mutable(Schema.Array(JsonValueSchema)),
    Schema.Record({ key: Schema.String, value: JsonValueSchema }),
  ),
);
export const JsonPathSchema = Schema.mutable(
  Schema.Array(
    Schema.Union(
      Schema.String,
      Schema.Number.pipe(Schema.int(), Schema.nonNegative()),
    ),
  ),
);
export type JsonPath = typeof JsonPathSchema.Type;
export const ProbabilitySchema = Schema.Number.pipe(Schema.between(0, 1));
const Count = Schema.Number.pipe(Schema.int(), Schema.nonNegative());
const StringMap = Schema.Record({ key: Schema.String, value: Schema.String });

export const ContainerSchema = Schema.Literal("stack", "grid", "card");
export const CompositeLeafSchema = Schema.Literal("table", "details");
export const AtomicSchema = Schema.Literal(
  "value",
  "badge",
  "datetime",
  "link",
  "avatar",
);
export const ComponentSchema = Schema.Union(
  ContainerSchema,
  CompositeLeafSchema,
  AtomicSchema,
);
export type ContainerName = typeof ContainerSchema.Type;
export type AtomicName = typeof AtomicSchema.Type;
export type ComponentName = typeof ComponentSchema.Type;
export const isContainer = Schema.is(ContainerSchema);
export const isAtomicComponent = Schema.is(AtomicSchema);

export const NodeContextSchema = Schema.Struct({
  id: Schema.String,
  parentId: Schema.NullOr(Schema.String),
  depth: Count,
  label: Schema.String,
  path: JsonPathSchema,
});
export type NodeContext = typeof NodeContextSchema.Type;
export const DecisionSchema = Schema.Struct({
  component: ComponentSchema,
  expanded: Schema.Boolean,
});
export type Decision = typeof DecisionSchema.Type;
export const QuestionSchema = Schema.Union(
  Schema.Struct({
    type: Schema.Literal("choice"),
    instructions: Schema.String,
    criteria: StringMap,
  }),
  Schema.Struct({ type: Schema.Literal("noul"), instructions: Schema.String }),
);
export type Question = typeof QuestionSchema.Type;
export const AnswerSchema = Schema.Union(
  Schema.Struct({
    type: Schema.Literal("choice"),
    choice: Schema.String,
    probabilities: Schema.Record({
      key: Schema.String,
      value: ProbabilitySchema,
    }),
    confidence: ProbabilitySchema,
  }),
  Schema.Struct({ type: Schema.Literal("noul"), noul: ProbabilitySchema }),
);
export type Answer = typeof AnswerSchema.Type;
export const EvaluationSchema = Schema.Struct({
  state: JsonValueSchema,
  questions: Schema.Record({ key: Schema.String, value: QuestionSchema }),
});
export type Evaluation = typeof EvaluationSchema.Type;
export const EvaluationResultSchema = Schema.Struct({
  answers: Schema.Record({ key: Schema.String, value: AnswerSchema }),
  usage: Schema.Struct({ input_tokens: Count, output_tokens: Count }),
});
export type EvaluationResult = typeof EvaluationResultSchema.Type;
export const ReadyNodeSchema = Schema.Struct({
  ...NodeContextSchema.fields,
  status: Schema.Literal("ready"),
  decision: DecisionSchema,
  evaluation: EvaluationSchema,
  result: EvaluationResultSchema,
  durationMs: Schema.Number,
});
export type ReadyNode = typeof ReadyNodeSchema.Type;
export const DerivedNodeSchema = Schema.Struct({
  ...NodeContextSchema.fields,
  status: Schema.Literal("derived"),
  decision: DecisionSchema,
  decidedBy: Schema.String,
});
export type DerivedNode = typeof DerivedNodeSchema.Type;
export const TreeNodeSchema = Schema.Union(
  Schema.Struct({
    ...NodeContextSchema.fields,
    status: Schema.Literal("pending"),
  }),
  ReadyNodeSchema,
  DerivedNodeSchema,
);
export type TreeNode = typeof TreeNodeSchema.Type;
export type DecidedNode = ReadyNode | DerivedNode;
export const StreamEventSchema = Schema.Union(
  Schema.Struct({ type: Schema.Literal("node"), node: TreeNodeSchema }),
  Schema.Struct({
    type: Schema.Literal("done"),
    durationMs: Schema.Number,
    calls: Count,
    limited: Schema.Boolean,
  }),
  Schema.Struct({ type: Schema.Literal("error"), message: Schema.String }),
);
export type StreamEvent = typeof StreamEventSchema.Type;
