import { Effect, Schema } from "effect";
import { TransportError } from "./errors";
import { type StreamEvent, StreamEventSchema } from "./experiment";

export const parseEvent = (text: string) =>
  Schema.decodeUnknown(Schema.parseJson(StreamEventSchema))(text).pipe(
    Effect.mapError(
      () =>
        new TransportError({
          message: "The server sent an invalid tree event. Try again.",
        }),
    ),
  );

function readChunk(reader: ReadableStreamDefaultReader<Uint8Array>) {
  return Effect.tryPromise({
    try: () => reader.read(),
    catch: () =>
      new TransportError({
        message: "The connection failed. The partial tree is preserved.",
      }),
  });
}

function releaseReader(reader: ReadableStreamDefaultReader<Uint8Array>) {
  return Effect.promise(async () => {
    try {
      await reader.cancel();
    } catch {
    } finally {
      reader.releaseLock();
    }
  });
}

export function consumeStream(
  response: Response,
  onEvent: (event: StreamEvent) => void,
): Effect.Effect<void, TransportError> {
  if (!response.body)
    return Effect.fail(
      new TransportError({ message: "The server didn't return a stream." }),
    );
  const body = response.body;
  return Effect.acquireUseRelease(
    Effect.try({
      try: () => body.getReader(),
      catch: () =>
        new TransportError({
          message: "The response stream is already in use.",
        }),
    }),
    (reader) =>
      Effect.gen(function* () {
        const decoder = new TextDecoder();
        let buffer = "";
        let completed = false;
        const emit = (line: string) =>
          Effect.gen(function* () {
            if (!line.trim()) return;
            const event = yield* parseEvent(line);
            if (event.type === "error")
              return yield* Effect.fail(
                new TransportError({ message: event.message }),
              );
            if (event.type === "done") completed = true;
            onEvent(event);
          });
        while (true) {
          const chunk = yield* readChunk(reader);
          buffer += chunk.done
            ? decoder.decode()
            : decoder.decode(chunk.value, { stream: true });
          let newline = buffer.indexOf("\n");
          while (newline !== -1) {
            if (newline > 1_000_000)
              return yield* Effect.fail(
                new TransportError({
                  message: "The server event was too large.",
                }),
              );
            yield* emit(buffer.slice(0, newline));
            buffer = buffer.slice(newline + 1);
            newline = buffer.indexOf("\n");
          }
          if (buffer.length > 1_000_000)
            return yield* Effect.fail(
              new TransportError({
                message: "The server event was too large.",
              }),
            );
          if (chunk.done) break;
        }
        yield* emit(buffer);
        if (!completed)
          return yield* Effect.fail(
            new TransportError({
              message:
                "The connection ended before generation finished. The partial tree is preserved.",
            }),
          );
      }),
    releaseReader,
  );
}
