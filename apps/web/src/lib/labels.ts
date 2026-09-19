const acronyms = new Set([
  "id",
  "url",
  "uri",
  "api",
  "http",
  "https",
  "json",
  "uuid",
  "sku",
  "iso",
  "ip",
  "cpu",
  "gpu",
  "css",
  "html",
  "sql",
  "utc",
  "pr",
  "cdn",
  "eu",
  "us",
]);

const droppableSuffixes = new Set([
  "at",
  "url",
  "uri",
  "id",
  "date",
  "time",
  "timestamp",
  "ts",
  "str",
]);

export type LabelForm = "raw" | "sentence" | "short";
export type LabelCandidates = Record<LabelForm, string>;

function words(key: string): string[] {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/([a-zA-Z])(\d)/g, "$1 $2")
    .split(/[\s_\-./]+/)
    .filter(Boolean);
}

function sentenceCase(parts: string[]): string {
  return parts
    .map((part, index) => {
      const lower = part.toLowerCase();
      if (acronyms.has(lower)) return lower.toUpperCase();
      if (/^\d+$/.test(part)) return part;
      return index === 0
        ? lower.charAt(0).toUpperCase() + lower.slice(1)
        : lower;
    })
    .join(" ");
}

export function labelCandidates(key: string): Partial<LabelCandidates> {
  const parts = words(key);
  if (parts.length === 0) return { raw: key };
  const sentence = sentenceCase(parts);
  const candidates: Partial<LabelCandidates> = { raw: key };
  if (sentence !== key) candidates.sentence = sentence;
  const last = parts.at(-1)?.toLowerCase();
  if (parts.length > 1 && last && droppableSuffixes.has(last)) {
    const short = sentenceCase(parts.slice(0, -1));
    if (short !== sentence && short !== key) candidates.short = short;
  }
  return candidates;
}

export function defaultLabel(key: string): string {
  const candidates = labelCandidates(key);
  return candidates.sentence ?? candidates.raw ?? key;
}
