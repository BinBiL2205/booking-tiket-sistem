import type { ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className = "" }: CardProps) {
  return (
    <div className={`rounded-2xl border border-[#E2E6ED] bg-white p-5 shadow-xs ${className}`}>
      {children}
    </div>
  );
}
