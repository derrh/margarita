import { Data } from "effect";

export class InputError extends Data.TaggedError("InputError")<{
  message: string;
}> {}
export class EvaluationError extends Data.TaggedError("EvaluationError")<{
  message: string;
}> {}
export class TransportError extends Data.TaggedError("TransportError")<{
  message: string;
}> {}
