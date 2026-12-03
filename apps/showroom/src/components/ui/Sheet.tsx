import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronDown } from "lucide-react";
import { forwardRef, useRef } from "react";
import { useTranslation } from "react-i18next";

import { useScrollEdges } from "../../hooks/useScrollEdges";
import { SWIPE_HANDLE_ATTRIBUTE, useSwipeDown } from "../../hooks/useSwipeDown";
import { cn } from "../../utils/style";

import { CloseButton, DialogOverlay } from "./Dialog";

const Sheet = DialogPrimitive.Root;
const SheetTrigger = DialogPrimitive.Trigger;
const SheetClose = DialogPrimitive.Close;

const isPhoneWidth = () => window.matchMedia("(max-width: 639px)").matches;

/**
 * A panel on the right from `sm`, a drawer at the bottom below, which
 * `onSwipeDismiss` lets the reader drag down by its handle or header
 */
const SheetContent = forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    onSwipeDismiss?: () => void;
  }
>(({ className, children, onSwipeDismiss, ...props }, ref) => {
  const swipeHandlers = useSwipeDown<HTMLDivElement>(
    onSwipeDismiss,
    isPhoneWidth
  );

  return (
    <DialogPrimitive.Portal>
      {/* Light, no blur: the player beside it is the live preview */}
      <DialogOverlay className="bg-black/5 supports-backdrop-filter:backdrop-blur-none" />
      <DialogPrimitive.Content
        ref={ref}
        className={cn(
          "fixed z-50 flex flex-col gap-4 bg-popover bg-clip-padding text-sm text-popover-foreground shadow-lg outline-none",
          "inset-x-0 bottom-0 max-h-[88svh] rounded-t-ui-xl border-t",
          "sm:inset-x-auto sm:inset-y-0 sm:right-0 sm:h-full sm:max-h-none sm:w-3/4 sm:max-w-110 sm:rounded-none sm:border-t-0 sm:border-l",
          // As shadcn's (base) sheet: a 2.5rem slide with a fade
          "duration-200 ease-in-out data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 max-sm:data-[state=closed]:slide-out-to-bottom-[2.5rem] max-sm:data-[state=open]:slide-in-from-bottom-[2.5rem]",
          "sm:data-[state=closed]:slide-out-to-right-[2.5rem] sm:data-[state=open]:slide-in-from-right-[2.5rem]",
          className
        )}
        {...swipeHandlers}
        {...props}
      >
        {/* The handle: a larger strip than the bar it shows, to grab */}
        <div
          aria-hidden="true"
          {...{ [SWIPE_HANDLE_ATTRIBUTE]: "" }}
          className="-mb-4 flex shrink-0 cursor-grab touch-none justify-center pt-3 pb-2 active:cursor-grabbing sm:hidden"
        >
          <div className="h-1.5 w-25 rounded-full bg-muted" />
        </div>
        {children}
        <CloseButton className="top-3 right-3 max-sm:hidden" />
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
});
SheetContent.displayName = DialogPrimitive.Content.displayName;

const SheetHeader: React.FC<React.ComponentPropsWithoutRef<"div">> = ({
  className,
  ...props
}) => (
  <div
    // Drags the drawer down on phones, as its handle does
    {...{ [SWIPE_HANDLE_ATTRIBUTE]: "" }}
    className={cn(
      "flex flex-col gap-0.5 px-4 pt-4 text-center max-sm:touch-none sm:pr-12 sm:text-left",
      className
    )}
    {...props}
  />
);

/**
 * The scrolling part of the sheet. Its content fades out at an edge it
 * continues past, so a row is never cut off by a hard line, and until it is
 * first scrolled a "Scroll for more" hint says there is more below.
 */
const SheetBody: React.FC<React.ComponentPropsWithoutRef<"div">> = ({
  className,
  ...props
}) => {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const { hiddenAbove, hiddenBelow } = useScrollEdges(ref);

  const showsHint = hiddenBelow && !hiddenAbove;

  const scrollDown = () => {
    const element = ref.current;

    if (!element) {
      return;
    }

    const reducesMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    element.scrollBy({
      top: element.clientHeight * 0.8,
      behavior: reducesMotion ? "auto" : "smooth",
    });
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={ref}
        className={cn(
          "flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain scroll-fade px-4 pt-1 pb-4",
          hiddenAbove && "scroll-fade-top",
          hiddenBelow && "scroll-fade-bottom",
          className
        )}
        {...props}
      />

      <button
        type="button"
        className={cn(
          "absolute bottom-2 left-1/2 inline-flex h-7 -translate-x-1/2 items-center gap-1 rounded-full border bg-background/90 pr-2.5 pl-3 text-xs font-medium whitespace-nowrap text-muted-foreground shadow-sm backdrop-blur-xs transition-[opacity,translate] duration-200 outline-none hover:text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          showsHint
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-1 opacity-0"
        )}
        // Out of the way when hidden: no focus, nothing read out
        tabIndex={showsHint ? undefined : -1}
        aria-hidden={!showsHint}
        onClick={scrollDown}
      >
        {t("common.hints.scrollForMore", "Scroll for more")}
        <ChevronDown className="size-3.5" />
      </button>
    </div>
  );
};

const SheetFooter: React.FC<React.ComponentPropsWithoutRef<"div">> = ({
  className,
  ...props
}) => (
  <div
    className={cn(
      "mt-auto flex flex-wrap items-center justify-end gap-2 border-t p-4",
      className
    )}
    {...props}
  />
);

const SheetTitle = forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn("text-base font-medium text-foreground", className)}
    {...props}
  />
));
SheetTitle.displayName = DialogPrimitive.Title.displayName;

const SheetDescription = forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
));
SheetDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
};
