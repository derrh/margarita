import { Effect } from "effect";
import { InputError } from "./errors";

function inputError(error: unknown): InputError {
  return new InputError({
    message:
      error instanceof SyntaxError
        ? "Invalid JSON."
        : error instanceof Error
          ? error.message
          : "Invalid input.",
  });
}

export function readLimitedJson(
  body: ReadableStream<Uint8Array> | null,
  maxBytes: number,
): Effect.Effect<unknown, InputError> {
  if (!body)
    return Effect.fail(
      new InputError({ message: "The request body is empty." }),
    );
  return Effect.acquireUseRelease(
    Effect.sync(() => body.getReader()),
    (reader) =>
      Effect.gen(function* () {
        const decoder = new TextDecoder();
        let length = 0;
        let text = "";
        while (true) {
          const chunk = yield* Effect.tryPromise({
            try: () => reader.read(),
            catch: inputError,
          });
          if (chunk.done) break;
          length += chunk.value.byteLength;
          if (length > maxBytes)
            return yield* Effect.fail(
              new InputError({
                message: `Request exceeds the ${maxBytes / 1000} KB limit.`,
              }),
            );
          text += decoder.decode(chunk.value, { stream: true });
        }
        return yield* Effect.try({
          try: (): unknown => JSON.parse(text + decoder.decode()),
          catch: inputError,
        });
      }),
    (reader) =>
      Effect.promise(async () => {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
      }),
  );
}
