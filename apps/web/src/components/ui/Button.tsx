import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";
export type ButtonSize = "sm" | "md";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-[#1746A2] text-white hover:bg-[#103578] shadow-xs",
  secondary: "border border-[#E2E6ED] bg-white text-[#17202E] hover:border-[#1746A2] hover:bg-slate-50",
  danger: "border border-rose-200 bg-rose-50/50 text-rose-600 hover:bg-rose-50",
  ghost: "text-[#5A6577] hover:bg-slate-100 hover:text-[#17202E]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-[36px] px-3 py-1.5 text-xs rounded-xl",
  md: "min-h-[44px] px-4 py-2 text-sm rounded-[8px]",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
