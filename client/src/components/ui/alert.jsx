import * as React from "react"
import { cn } from "@/lib/utils"

const alertVariants = {
  default:     "bg-surface border border-line text-soft",
  destructive: "bg-[rgba(209,52,21,0.12)] border border-[rgba(209,52,21,0.30)] text-[var(--err-ink)]",
  success:     "bg-[rgba(0,133,115,0.12)] border border-[rgba(0,133,115,0.30)] text-[var(--ok-ink)]",
};

const Alert = React.forwardRef(({ className, variant = "default", ...props }, ref) => (
  <div
    ref={ref}
    role="alert"
    className={cn("relative w-full rounded-lg p-4 text-sm", alertVariants[variant] ?? alertVariants.default, className)}
    {...props}
  />
))
Alert.displayName = "Alert"

const AlertDescription = React.forwardRef(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("text-sm [&_p]:leading-relaxed", className)} {...props} />
))
AlertDescription.displayName = "AlertDescription"

export { Alert, AlertDescription }
