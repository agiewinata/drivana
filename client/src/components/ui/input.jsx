import * as React from "react"
import { cn } from "@/lib/utils"

export const fieldClass = "flex h-10 w-full rounded-md border border-[var(--line-2)] bg-field px-3 py-2 text-sm text-soft placeholder:text-faint transition-colors duration-[180ms] hover:border-[var(--line-3)] focus:border-orange focus:outline-none disabled:cursor-not-allowed disabled:opacity-50";

const Input = React.forwardRef(({ className, type, ...props }, ref) => (
  <input
    type={type}
    className={cn(fieldClass, className)}
    ref={ref}
    {...props}
  />
))
Input.displayName = "Input"

export { Input }
