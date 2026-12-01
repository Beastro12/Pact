interface Props {
  label: string;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  min?: number;
  max?: number;
}

/** 1 to 5 (by default) single-choice control. Tapping the chosen value again clears it (the scales are optional). */
export function Segmented({ label, value, onChange, min = 1, max = 5 }: Props) {
  const options: number[] = [];
  for (let i = min; i <= max; i++) options.push(i);
  return (
    <div class="field">
      <span class="field-label" id={`seg-${label}`}>
        {label}
      </span>
      <div class="segmented" role="radiogroup" aria-labelledby={`seg-${label}`}>
        {options.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            class={value === n ? "seg on" : "seg"}
            onClick={() => onChange(value === n ? undefined : n)}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
