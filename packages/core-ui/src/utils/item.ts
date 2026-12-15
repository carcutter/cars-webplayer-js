import type { CustomizableItem } from "../types/customizable_item";

/**
 * What tells an item apart, whatever its index: the source of its media. The
 * same items rebuilt (a new composition object, custom medias registered
 * again) have the same keys
 */
export const getItemKey = (item: CustomizableItem): string => {
  switch (item.type) {
    case "360":
    case "next360":
      return item.images[0]?.src ?? item.type;
    case "interior-360":
      return item.poster ?? "interior-360";
    case "image":
      return item.src;
    case "video":
      return item.poster ?? item.src;
    case "custom":
      // Its own position, given by the integrator: two custom medias apart
      return `custom:${item.index}:${item.thumbnailSrc ?? ""}`;
    default:
      return "unknown";
  }
};

export const isSameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value, index) => value === b[index]);
