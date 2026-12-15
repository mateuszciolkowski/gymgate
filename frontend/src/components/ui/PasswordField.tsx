import { forwardRef, useState } from "react";
import { PasswordToggle } from "./PasswordToggle";
import { TextField, type TextFieldProps } from "./TextField";

/** TextField for passwords with a show/hide eye (#205). Counterpart of PasswordField in mobile/src/ui/FormField.tsx. */
export const PasswordField = forwardRef<HTMLInputElement, Omit<TextFieldProps, "type">>(function PasswordField(
  { style, disabled, ...props },
  ref,
) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <TextField
        ref={ref}
        type={shown ? "text" : "password"}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        disabled={disabled}
        style={{ paddingRight: 48, ...style }}
        {...props}
      />
      <PasswordToggle shown={shown} onToggle={() => setShown((s) => !s)} disabled={disabled} />
    </div>
  );
});
