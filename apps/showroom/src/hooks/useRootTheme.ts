import { useLayoutEffect } from "react";

/** On the root: the dialogs, rendered in the body, take the colour and radius too */
export const useRootTheme = (
  themeClassNames: string[],
  style: React.CSSProperties | undefined
) => {
  const className = themeClassNames.join(" ");

  useLayoutEffect(() => {
    const root = document.documentElement;
    const added = className.split(" ").filter(Boolean);
    root.classList.add(...added);

    const styleEntries = Object.entries(style ?? {}) as [string, string][];
    styleEntries.forEach(([property, value]) =>
      root.style.setProperty(property, value)
    );

    return () => {
      root.classList.remove(...added);
      styleEntries.forEach(([property]) => root.style.removeProperty(property));
    };
  }, [className, style]);
};
