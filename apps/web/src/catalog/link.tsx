import { displayValue, httpUrl } from "../lib/json";
import type { AtomicDefinition } from "./definition";

export const link: AtomicDefinition = {
  name: "link",
  kind: "atomic",
  describe: "A clickable link to this URL.",
  eligible: ({ value }) => httpUrl(value) !== undefined,
  render: ({ value }) => {
    const url = httpUrl(value);
    return url ? (
      <a href={url.href} target="_blank" rel="noreferrer noopener">
        {displayValue(value)}
      </a>
    ) : (
      displayValue(value)
    );
  },
};
