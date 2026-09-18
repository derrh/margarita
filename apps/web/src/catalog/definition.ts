import type { ReactNode } from "react";
import type { DecidedNode, JsonValue } from "../lib/experiment";
import type { Scope } from "../lib/json";
import type { ComponentName } from "./names";
import type { PresetAxis } from "./presets";

export type PlanContext = { canExpand: boolean };
export type Presets = Record<string, string>;
export type PresetSource =
  | PresetAxis
  | ((scope: Scope) => PresetAxis | undefined);

export type RenderProps = {
  node: DecidedNode;
  value: JsonValue;
  heading: string;
  presets: Record<string, string>;
  children: ReactNode;
};

type Base<Kind extends string> = {
  name: ComponentName;
  kind: Kind;
  describe: string;
  eligible(scope: Scope, context: PlanContext): boolean;
  presets?: Record<string, PresetSource>;
  render(props: RenderProps): ReactNode;
};

export type ContainerDefinition = Base<"container"> & {
  children(scope: Scope, presets: Presets): Scope[];
};
export type LeafDefinition = Base<"leaf">;
export type AtomicDefinition = Base<"atomic">;
export type Definition =
  | ContainerDefinition
  | LeafDefinition
  | AtomicDefinition;
