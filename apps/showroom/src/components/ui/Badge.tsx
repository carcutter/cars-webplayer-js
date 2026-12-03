import { cn } from "../../utils/style";

type Variant = "secondary" | "outline";

type Props = React.ComponentPropsWithoutRef<"span"> & { variant?: Variant };

const variantClassNames: Record<Variant, string> = {
  secondary: "bg-secondary text-secondary-foreground",
  outline: "border-border text-foreground",
};

const Badge: React.FC<Props> = ({
  className,
  variant = "secondary",
  ...props
}) => (
  <span
    className={cn(
      "inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap [&>svg]:size-3",
      variantClassNames[variant],
      className
    )}
    {...props}
  />
);

export { Badge };
