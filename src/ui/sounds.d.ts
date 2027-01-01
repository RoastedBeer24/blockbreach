// 무거운 자료의 묶음 (vite.config.ts). later가 있으면 누리집에서 뒤늦게 받는 것이다.
declare module "virtual:sounds" { const pack: Record<string, string[]>; export default pack; export const later: (() => Promise<Record<string, string[]>>) | null; }
declare module "virtual:voices" { const pack: Record<string, string>; export default pack; export const later: (() => Promise<Record<string, string>>) | null; }
declare module "virtual:music" { const pack: Record<string, string>; export default pack; export const later: (() => Promise<Record<string, string>>) | null; }
declare module "virtual:models" { const pack: Record<string, string>; export default pack; }
declare module "virtual:baked" { const pack: Record<string, string>; export default pack; }
