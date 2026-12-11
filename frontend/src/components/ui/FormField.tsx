import { memo, useId, type ReactNode } from "react";
import { FieldContext } from "./fieldContext";

export interface FormFieldProps {
  label?: string;
  optional?: boolean;
  hint?: string;
  error?: string | null;
  children: ReactNode;
  className?: string;
}

export const FormField = memo(function FormField({
  label,
  optional = false,
  hint,
  error,
  children,
  className = "mb-4",
}: FormFieldProps) {
  const id = useId();
  const ids = { id, hintId: `${id}-hint`, errorId: `${id}-error`, hasHint: Boolean(hint) && !error, hasError: Boolean(error) };
  return (
    <FieldContext.Provider value={ids}>
    <div className={className}>
      {label && (
        <label htmlFor={id} className="block text-[12px] font-bold uppercase tracking-[0.06em] mb-2" style={{ color: "var(--gg-text-sub)" }}>
          {label}{" "}
          {optional && (
            <span style={{ color: "var(--gg-text-muted)", textTransform: "none", fontWeight: 400 }}>
              (opcjonalnie)
            </span>
          )}
        </label>
      )}

      {children}

      {hint && !error && (
        <p id={ids.hintId} className="text-[11px] m-0 mt-1.5 leading-snug" style={{ color: "var(--gg-text-muted)" }}>
          {hint}
        </p>
      )}

      {error && (
        <p id={ids.errorId} role="alert" className="text-[12px] m-0 mt-1.5 font-medium" style={{ color: "var(--gg-error)" }}>
          {error}
        </p>
      )}
    </div>
    </FieldContext.Provider>
  );
});
