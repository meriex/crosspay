type Option = {
  value: string;
  label: string;
  disabled?: boolean;
  badge?: string;
};

export default function Segment({
  options,
  value,
  onChange,
}: {
  options: Option[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex rounded-xl bg-surface2 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${
            value === o.value
              ? "border border-[#a8d229] bg-[#a8d229]/20 text-fg shadow-sm"
              : "text-muted hover:text-fg"
          } ${o.disabled ? "cursor-not-allowed opacity-40" : ""}`}
        >
          <span className="flex items-center justify-center gap-1">
            {o.label}
            {o.badge && <span className="text-[10px] text-muted">{o.badge}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}
