import { DIMENSION_LABEL } from "./benefits";
import { DIMENSIONS, type Benefit, type Dimension } from "../shared/types";

export interface Ring {
  dimension: Dimension;
  total: number;
  noticed: number;
  /** At least one benefit of this area has opened (day N is at least its earliest windowStartDay). */
  open: boolean;
  /** 0 to 1: noticed divided by total. */
  fraction: number;
  /** "2 of 3", or "not yet open". */
  label: string;
}

/** One ring per area of life present in the returns, in schema order. Pure. */
export function lifeWheel(returns: Benefit[], noticedIds: ReadonlySet<string>, day: number): Ring[] {
  return DIMENSIONS.flatMap((dimension) => {
    const here = returns.filter((b) => b.dimension === dimension);
    if (here.length === 0) return [];
    const noticed = here.filter((b) => noticedIds.has(b.id)).length;
    const open = here.some((b) => day >= b.windowStartDay);
    return [
      {
        dimension,
        total: here.length,
        noticed,
        open,
        fraction: noticed / here.length,
        label: open ? `${noticed} of ${here.length}` : "not yet open",
      },
    ];
  });
}

/** Short area name for the sentence under the wheel: lowercase label. */
const short = (d: Dimension): string => DIMENSION_LABEL[d].toLowerCase();

/** "Paying off: body, sleep. Not yet: social, joy." from the rings. Paying off = at least one benefit noticed. */
export function wheelSummary(rings: Ring[]): string {
  if (rings.length === 0) return "";
  const paying = rings.filter((r) => r.noticed > 0).map((r) => short(r.dimension));
  const not = rings.filter((r) => r.noticed === 0).map((r) => short(r.dimension));
  const first = `Paying off: ${paying.length > 0 ? paying.join(", ") : "nothing yet"}.`;
  return not.length > 0 ? `${first} Not yet: ${not.join(", ")}.` : `${first} Every area has something noticed.`;
}
