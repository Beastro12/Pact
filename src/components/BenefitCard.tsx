import { DIMENSION_ICON, DIMENSION_LABEL } from "../lib/benefits";
import { ROUNDTRIP_NOT_CHECKED } from "../lib/roundtrip";
import type { Benefit } from "../shared/types";
import { Badge, SafeLink } from "./Badge";

export function DimensionLabel({ dimension }: { dimension: Benefit["dimension"] }) {
  return (
    <span class="dim">
      <span aria-hidden="true">{DIMENSION_ICON[dimension]}</span> {DIMENSION_LABEL[dimension]}
    </span>
  );
}

export function windowLabel(b: Pick<Benefit, "windowStartDay" | "windowEndDay">): string {
  return b.windowStartDay === b.windowEndDay ? `day ${b.windowStartDay}` : `day ${b.windowStartDay}–${b.windowEndDay}`;
}

/** Header line of a benefit: area, text, window, tag, source. All text is rendered as text, never HTML. */
export function BenefitHead({ b }: { b: Benefit }) {
  return (
    <>
      <p class="dim-row">
        <DimensionLabel dimension={b.dimension} /> <span class="muted">{windowLabel(b)}</span> <Badge tag={b.tag} />
      </p>
      <p class="benefit-text">{b.text}</p>
      {b.source && (
        <p class="hint">
          Source: <SafeLink href={b.source.url}>{b.source.title}</SafeLink>
        </p>
      )}
      {b.origin === "roundtrip" && (
        <p class="hint" data-testid="roundtrip-note">
          {ROUNDTRIP_NOT_CHECKED}
        </p>
      )}
    </>
  );
}

export function BenefitAnswers({ b }: { b: Benefit }) {
  return (
    <dl class="answers">
      <dt>How it feels</dt>
      <dd>{b.howItFeels}</dd>
      <dt>What to look for</dt>
      <dd>{b.lookFor}</dd>
      <dt>How to help it show up</dt>
      <dd>{b.helpIt}</dd>
      <dt>What it adds</dt>
      <dd>{b.whatItAdds}</dd>
    </dl>
  );
}
