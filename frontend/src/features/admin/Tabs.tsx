interface Props<T extends string> {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
}

export function Tabs<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <div role="group" aria-label={label} className="gg-tabs flex mb-5">
      {options.map(([key, name]) => (
        <button key={key} type="button" aria-pressed={key === value} onClick={() => onChange(key)} className="gg-tab flex-1 min-h-9 px-2 text-[13px] font-bold cursor-pointer transition-all">
          {name}
        </button>
      ))}
    </div>
  );
}
