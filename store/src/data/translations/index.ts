import { ar } from "./ar";
import { fr } from "./fr";

export type Dict = typeof fr;

export const dicts: Record<"fr" | "ar", Dict> = { fr, ar };
