interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** When the placeholder alone does not name the field. */
  label?: string;
}

/** Search box with a magnifier and a clear button, 48 px high. 16 px text, so iOS does not zoom in on focus. */
export function SearchField({ value, onChange, placeholder, label = placeholder }: SearchFieldProps) {
  return (
    <div className="gg-input gg-look-row flex items-center gap-2.5 rounded-xl pl-3.5 pr-1 h-12 shrink-0">
      <svg className="gg-icon shrink-0" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--gg-text-muted)" }} aria-hidden="true">
        <circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>
      </svg>
      <input
        type="text"
        enterKeyHint="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="flex-1 min-w-0 border-none outline-none bg-transparent text-[16px]"
        style={{ color: "var(--gg-text)", fontFamily: "'DM Sans', sans-serif" }}
      />
      {value && (
        <button
          type="button"
          aria-label="Wyczyść wyszukiwanie"
          onClick={() => onChange("")}
          className="w-11 h-11 shrink-0 flex items-center justify-center border-none bg-transparent cursor-pointer"
          style={{ color: "var(--gg-text-muted)" }}
        >
          <svg className="gg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      )}
    </div>
  );
}
