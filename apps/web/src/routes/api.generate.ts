import { createFileRoute } from "@tanstack/react-router";
import {
  configurationResponse,
  generateResponse,
} from "../lib/generation.server";

export const Route = createFileRoute("/api/generate")({
  server: {
    handlers: {
      GET: configurationResponse,
      POST: ({ request }) => generateResponse(request),
    },
  },
});
