import { forwardRef } from "react";

import { cn } from "../../utils/style";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const fieldClassName =
  "h-8 w-full min-w-0 rounded-ui-lg border border-input bg-transparent px-2.5 py-1 text-sm text-foreground transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50";

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        fieldClassName,
        "placeholder:text-muted-foreground",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";

export { Input };
