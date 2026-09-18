import { Avatar } from "../components/ui";
import type { JsonValue } from "../lib/experiment";
import { displayValue, httpUrl } from "../lib/json";
import type { AtomicDefinition } from "./definition";

const imageExtension = /\.(png|jpe?g|gif|webp|svg|avif)$/i;
const avatarHosts = new Set([
  "avatars.githubusercontent.com",
  "www.gravatar.com",
  "gravatar.com",
  "secure.gravatar.com",
]);

export function isImageUrl(value: JsonValue): value is string {
  const url = httpUrl(value);
  return (
    url !== undefined &&
    (imageExtension.test(url.pathname) || avatarHosts.has(url.hostname))
  );
}

export function initialsOf(label: string): string {
  const words = label.split(/[\s_\-./]+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

export const avatar: AtomicDefinition = {
  name: "avatar",
  kind: "atomic",
  describe: "A circular image with the label as fallback initials.",
  eligible: ({ value }) => isImageUrl(value),
  render: ({ node, value }) => {
    const url = httpUrl(value);
    return url ? (
      <Avatar
        src={url.href}
        alt={node.label}
        fallback={initialsOf(node.label)}
      />
    ) : (
      displayValue(value)
    );
  },
};
