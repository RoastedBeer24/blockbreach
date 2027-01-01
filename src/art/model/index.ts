import { arsenal } from "./arsenal";
import { modern } from "./modern";
import { icons } from "./icons";
import { city } from "./city";
import { clues } from "./clues";
import { cold } from "./cold";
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

export const PROPS = new Set([...house, ...city, ...home, ...small, ...motel, ...cold, ...clues].map((m) => m.name));
export const MODELS: Record<string, ModelDef> = Object.fromEntries([...house, ...city, ...home, ...small, ...motel, ...cold, ...clues, ...people, ...police, ...arsenal, ...modern, ...icons, ...gear, ...entry, ...drinks].map((m) => [m.name, m]));
