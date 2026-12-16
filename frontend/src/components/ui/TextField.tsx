import { forwardRef, useId, type InputHTMLAttributes } from "react";
import { useFieldIds } from "./fieldContext";

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

/**
 * The single text input of the PWA: 14 px DM Sans, 12 px radius, 1.5 px border. Counterpart of TextField in mobile/src/ui/FormField.tsx.
 * Inside a FormField it takes the label target id and points `aria-describedby` at the hint or error text (#204);
 * on its own it generates an id with `useId`.
 */
export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { invalid, className = "", style, type = "text", id, "aria-describedby": describedBy, ...props },
  ref,
) {
  const ownId = useId();
  const field = useFieldIds();
  const isInvalid = invalid ?? field?.hasError ?? false;
  const described =
    [describedBy, field?.hasError ? field.errorId : field?.hasHint ? field.hintId : undefined].filter(Boolean).join(" ") || undefined;
  return (
    <input
      ref={ref}
      id={id ?? field?.id ?? ownId}
      type={type}
      aria-invalid={isInvalid || undefined}
      aria-describedby={described}
      className={`gg-input gg-look-input w-full outline-none transition-all disabled:opacity-50 ${className}`}
      style={{
        padding: "13px 14px",
        fontSize: 14,
        color: "var(--gg-text)",
        fontFamily: "'DM Sans', sans-serif",
        boxSizing: "border-box",
        ...style,
      }}
      {...props}
    />
  );
});
