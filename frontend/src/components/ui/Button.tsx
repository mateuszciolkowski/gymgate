import { memo, type ButtonHTMLAttributes, type ReactNode } from "react";
import { buttonVariantStyle, type ButtonVariant } from "./buttonStyles";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  loadingText?: string;
  icon?: ReactNode;
  fullWidth?: boolean;
  children: ReactNode;
}

export const Button = memo(function Button({
  variant = "primary",
  size = "md",
  loading = false,
  loadingText,
  icon,
  fullWidth = false,
  disabled = false,
  className = "",
  style,
  children,
  ...props
}: ButtonProps) {
  // Radius, case, tracking and font come from the theme's button tokens (.gg-btn in index.css, ADR 032).
  const getPaddingAndFont = () => {
    switch (size) {
      case "sm":
        return { padding: "9px 16px", fontSize: 13, minHeight: 38 };
      case "lg":
        return { padding: "15px 22px", fontSize: 15, minHeight: 52 };
      case "md":
      default:
        return { padding: "12px 18px", fontSize: 14, minHeight: 44 };
    }
  };

  const sizeStyle = getPaddingAndFont();
  const variantStyle = buttonVariantStyle(variant, loading);

  return (
    <button
      disabled={disabled || loading}
      className={`gg-btn gg-btn-${size} font-bold flex items-center justify-center gap-2 cursor-pointer transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed select-none ${
        fullWidth ? "w-full" : ""
      } ${className}`}
      style={{
        ...sizeStyle,
        ...variantStyle,
        ...style,
      }}
      {...props}
    >
      {loading ? (
        <>
          <div
            className="w-4 h-4 rounded-full border-2 border-t-transparent animate-spin"
            style={{ borderColor: "currentColor", borderTopColor: "transparent" }}
          />
          {loadingText ? <span>{loadingText}</span> : children}
        </>
      ) : (
        <>
          {icon && <span className="flex-shrink-0 flex items-center">{icon}</span>}
          <span>{children}</span>
        </>
      )}
    </button>
  );
});
