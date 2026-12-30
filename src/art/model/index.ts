import { city } from "./city";
import { guns } from "./guns";
import { house } from "./house";
import { people } from "./people";
import type { ModelDef } from "./types";

export const PROPS = new Set([...house, ...city].map((m) => m.name));
export const MODELS: Record<string, ModelDef> = Object.fromEntries([...house, ...city, ...people, ...guns].map((m) => [m.name, m]));
