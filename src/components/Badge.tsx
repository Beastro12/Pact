import { TAG_MEANING } from "../lib/benefits";
import type { ClaimTag, SupportLine } from "../shared/types";

/** The claim tag as a coloured label. The text is always shown, so colour is never the only signal. */
export function Badge({ tag }: { tag: ClaimTag }) {
  return (
    <span class={`badge badge-${tag}`} title={TAG_MEANING[tag]}>
      {tag}
    </span>
  );
}

/** A link the owner may tap. Opening it is the browser's doing, not a request the app makes. https only. */
export function SafeLink({ href, children }: { href: string; children: preact.ComponentChildren }) {
  if (!/^https:\/\//.test(href)) return <span>{children}</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

export function SupportLines({ lines }: { lines: SupportLine[] }) {
  if (lines.length === 0) return null;
  return (
    <div class="card" data-testid="support-line">
      <h2>Support</h2>
      {lines.map((l) => (
        <div key={l.url}>
          <p>
            <SafeLink href={l.url}>{l.name}</SafeLink>
            {l.phone && <span>, phone {l.phone}</span>}
          </p>
          {l.hours && (
            <p class="muted">
              Hours: {l.hours} <Badge tag={l.hoursTag} />
            </p>
          )}
          {!l.hours && (
            <p class="muted">
              Opening hours not confirmed <Badge tag={l.hoursTag} />
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
