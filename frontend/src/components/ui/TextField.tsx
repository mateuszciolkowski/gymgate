import { forwardRef, type InputHTMLAttributes } from "react";

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

/** The single text input of the PWA: 14 px DM Sans, 12 px radius, 1.5 px border. Counterpart of TextField in mobile/src/ui/FormField.tsx. */
export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { invalid = false, className = "", style, type = "text", ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      type={type}
      aria-invalid={invalid || undefined}
      className={`w-full outline-none transition-all disabled:opacity-50 ${className}`}
      style={{
        padding: "13px 14px",
        borderRadius: "var(--gg-radius-md)",
        fontSize: 14,
        color: "var(--gg-text)",
        background: "var(--gg-surface2)",
        border: `1.5px solid ${invalid ? "var(--gg-error)" : "var(--gg-border)"}`,
        fontFamily: "'DM Sans', sans-serif",
        boxSizing: "border-box",
        ...style,
      }}
      {...props}
    />
  );
});
