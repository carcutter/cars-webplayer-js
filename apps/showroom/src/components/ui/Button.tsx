import { forwardRef } from "react";

import { cn } from "../../utils/style";

type Variant = "default" | "outline" | "secondary" | "ghost" | "link";
/**
 * "collapsible": a square icon button in a container (`@container`) narrower
 * than 42rem, its label kept for screen readers
 */
type Size = "default" | "sm" | "icon" | "icon-sm" | "collapsible";

export type ButtonProps = React.ComponentPropsWithoutRef<"button"> & {
  variant?: Variant;
  size?: Size;
};

const variantClassNames: Record<Variant, string> = {
  default: "bg-primary text-primary-foreground hover:bg-primary/80",
  outline: "border-border bg-background hover:bg-muted hover:text-foreground",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
  ghost: "hover:bg-muted hover:text-foreground",
  link: "text-primary underline-offset-4 hover:underline",
};

const sizeClassNames: Record<Size, string> = {
  default:
    "h-8 gap-1.5 px-2.5 has-[>svg:first-child]:pl-2 has-[>svg:last-child]:pr-2 rounded-ui-lg",
  sm: "h-7 gap-1 px-2.5 text-[0.8rem] has-[>svg:first-child]:pl-1.5 has-[>svg:last-child]:pr-1.5 rounded-ui-md [&_svg]:size-3.5",
  icon: "size-8 rounded-ui-lg",
  collapsible:
    "h-8 gap-1.5 rounded-ui-lg @max-2xl:w-8 @max-2xl:px-0 @2xl:px-2.5 @2xl:has-[>svg:first-child]:pl-2 @2xl:has-[>svg:last-child]:pr-2",
  "icon-sm": "size-7 rounded-ui-md",
};

export const getButtonClassName = ({
  variant = "default",
  size = "default",
}: Pick<ButtonProps, "variant" | "size"> = {}) =>
  cn(
    "inline-flex shrink-0 items-center justify-center border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none",
    "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-px disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    variantClassNames[variant],
    sizeClassNames[size]
  );

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(getButtonClassName({ variant, size }), className)}
      {...props}
    />
  )
);
Button.displayName = "Button";

export { Button };
