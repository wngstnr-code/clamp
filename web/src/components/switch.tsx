/** The Switch of the design system (1 · Foundations): a 48x28 track, brand when on, with a label. */
export function Switch({
  on,
  onChange,
  label,
  disabled = false,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  label: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="flex items-center gap-3 text-left text-[15px] font-semibold disabled:opacity-60"
    >
      <span className={`flex h-7 w-12 shrink-0 rounded-full p-[3px] transition-colors ${on ? "justify-end bg-brand" : "justify-start bg-line"}`}>
        <span className="size-[22px] rounded-full bg-white shadow-sm" />
      </span>
      {label}
    </button>
  );
}
