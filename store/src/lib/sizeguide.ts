import { MEASURES } from "@/data/size-measures";
import type { Size } from "./types";

/** The general guide is per single age: a range has none, so the guide hides it. */
export const measuresFor = (size: Pick<Size, "name" | "maxName" | "unitName">) =>
  size.name === size.maxName ? (MEASURES[`${size.name}-${size.unitName}`] ?? null) : null;
