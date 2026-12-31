import { city } from "./city";
import { gear } from "./gear";
import { police } from "./guns";
import { house } from "./house";
import { people } from "./people";
import type { ModelDef } from "./types";

export const PROPS = new Set([...house, ...city].map((m) => m.name));
export const MODELS: Record<string, ModelDef> = Object.fromEntries([...house, ...city, ...people, ...police, ...gear].map((m) => [m.name, m]));
