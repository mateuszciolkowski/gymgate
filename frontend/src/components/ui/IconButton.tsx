import { memo, type ButtonHTMLAttributes, type ReactNode } from "react";
import { buttonVariantStyle, type ButtonVariant } from "./buttonStyles";

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> {
  /** Accessible name (required: the button has no text). */
  label: string;
  variant?: ButtonVariant;
  /** Visual size in px; the hit area is always at least 44x44 (`.hit-44`, #168). */
  size?: number;
  children: ReactNode;
}

/** Icon-only button: keeps its visual size, the hit area is 44x44. */
export const IconButton = memo(function IconButton({
  label,
  variant = "secondary",
  size = 36,
  className = "",
  style,
  type = "button",
  children,
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={`gg-icon gg-icon-btn gg-look-radius-md${variant === "secondary" ? " gg-look-btn2" : ""} hit-44 flex items-center justify-center flex-shrink-0 cursor-pointer transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed select-none ${className}`}
      style={{
        width: size,
        height: size,
        // The secondary look comes from .gg-look-btn2, so a skin can restyle it without !important.
        ...(variant === "secondary" ? null : buttonVariantStyle(variant)),
        ...style,
      }}
      {...props}
    >
      {children}
    </button>
  );
});
