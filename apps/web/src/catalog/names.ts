export const componentNames = [
  "stack",
  "grid",
  "card",
  "groups",
  "table",
  "details",
  "value",
  "badge",
  "datetime",
  "link",
  "avatar",
] as const;
export type ComponentName = (typeof componentNames)[number];
