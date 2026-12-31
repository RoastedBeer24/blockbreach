import { arsenal } from "./arsenal";
import { city } from "./city";
import { drinks } from "./drinks";
import { entry } from "./entry";
import { gear } from "./gear";
import { police } from "./guns";
import { home } from "./home";
import { house } from "./house";
import { motel } from "./motel";
import { people } from "./people";
import { small } from "./small";
import type { ModelDef } from "./types";

export const PROPS = new Set([...house, ...city, ...home, ...small, ...motel].map((m) => m.name));
export const MODELS: Record<string, ModelDef> = Object.fromEntries([...house, ...city, ...home, ...small, ...motel, ...people, ...police, ...arsenal, ...gear, ...entry, ...drinks].map((m) => [m.name, m]));
