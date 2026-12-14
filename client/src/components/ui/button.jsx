import * as React from "react"
import { cn } from "@/lib/utils"

const buttonVariants = ({ variant = "default", size = "default", className } = {}) => {
  const base = "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45 btn-motion";

  const variants = {
    default:     "bg-orange text-ink font-semibold hover:bg-[var(--orange-hover)] btn-primary-lift",
    destructive: "bg-transparent border border-[rgba(209,52,21,0.45)] text-[var(--err-ink)] hover:bg-[rgba(209,52,21,0.10)]",
    outline:     "bg-transparent border border-[var(--line-3)] text-soft hover:bg-[rgba(238,236,230,0.06)] hover:border-[var(--soft)]",
    secondary:   "bg-soft text-ink font-semibold hover:opacity-90",
    ghost:       "bg-transparent text-muted hover:text-soft hover:bg-[rgba(238,236,230,0.05)]",
    link:        "text-soft underline-offset-4 hover:underline",
  };

  const sizes = {
    default: "h-10 px-4 py-2",
    sm:      "h-8 rounded-md px-3 text-xs",
    lg:      "h-11 rounded-md px-6",
    icon:    "h-9 w-9",
  };

  return cn(base, variants[variant] ?? variants.default, sizes[size] ?? sizes.default, className);
};

const Button = React.forwardRef(({ className, variant = "default", size = "default", asChild = false, children, ...props }, ref) => {
  const classes = buttonVariants({ variant, size, className });
  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(children, {
      ...props,
      className: cn(classes, children.props.className),
    });
  }
  return (
    <button
      className={classes}
      ref={ref}
      {...props}
    >
      {children}
    </button>
  );
});
Button.displayName = "Button";

export { Button, buttonVariants };
