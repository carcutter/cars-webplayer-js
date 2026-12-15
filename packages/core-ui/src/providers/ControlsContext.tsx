import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import type { AnalyticsDisplayEventProps } from "@car-cutter/analytics";
import {
  EVENT_ITEM_CHANGE,
  EVENT_EXTEND_MODE_OFF,
  EVENT_EXTEND_MODE_ON,
  EVENT_GALLERY_CLOSE,
  EVENT_GALLERY_OPEN,
  EVENT_HOTSPOTS_OFF,
  EVENT_HOTSPOTS_ON,
  type MediaItem as CompositionItem,
} from "@car-cutter/core";

import { RESIZE_TRANSITION_DURATION } from "../const/browser";
import { MAX_ZOOM, ZOOM_STEP } from "../const/zoom";
import { useIntegration } from "../hooks/useIntegration";
import type { CustomizableItem } from "../types/customizable_item";
import { getItemKey, isSameList } from "../utils/item";
import { clamp } from "../utils/math";

import { useCompositionContext } from "./CompositionContext";
import { useCustomizationContext } from "./CustomizationContext";
import { useGlobalContext } from "./GlobalContext";

type ItemInteraction = null | "ready" | "running";

type SpecialCommand = "instant" | "first_to_last" | "last_to_first";

type DetailsFields = { src?: string; title?: string; text?: string };

type RequireAtLeastOne<T, Keys extends keyof T = keyof T> = Pick<
  T,
  Exclude<keyof T, Keys>
> &
  {
    [K in Keys]-?: Required<Pick<T, K>> & Partial<Pick<T, Exclude<Keys, K>>>;
  }[Keys];

type Details = RequireAtLeastOne<DetailsFields, "src" | "title" | "text">;

type ContextType = {
  items: CustomizableItem[];

  setItemInteraction: (index: number, value: ItemInteraction) => void;
  slidable: boolean;

  carrouselItemIndex: number;
  setCarrouselItemIndex: (index: number) => void;
  itemIndexCommand: number | null;
  setItemIndexCommand: (index: number | null) => void;
  masterItemIndex: number;
  specialCommand: SpecialCommand | null;
  isRunningSpecialCommand: boolean;
  finishSpecialCommand: () => void;
  prevItem: () => void;
  nextItem: () => void;
  scrollToItemIndex: (index: number) => void;

  displayedCategoryId: string;
  displayedCategoryName: string;
  changeCategory: (categoryId: string) => void;

  enableHotspotsControl: boolean;
  showHotspots: boolean;
  currentItemHotspotsVisible: boolean;
  toggleHotspots: () => void;

  showGalleryControls: boolean;
  showGallery: boolean;
  toggleGallery: () => void;

  shownDetails: Details | null;
  isShowingDetails: boolean;
  setShownDetails: (shownDetails: Details | null) => void;
  resetShownDetails: () => void;

  showZoomControls: boolean;
  zoom: number;
  isZooming: boolean;
  setZoom: (zoom: number) => void;
  resetZoom: () => void;
  canZoomIn: boolean;
  zoomIn: () => void;
  canZoomOut: boolean;
  zoomOut: () => void;

  resetView: () => void;

  extendMode: boolean;
  enableExtendMode: () => void;
  disableExtendMode: () => void;
  toggleExtendMode: () => void;
  extendTransition: boolean;
  fakeFullScreen: boolean;
};

const ControlsContext = createContext<ContextType | null>(null);

export const useControlsContext = () => {
  const ctx = useContext(ControlsContext);

  if (!ctx) {
    throw new Error(
      "useControlsContext must be used within a ControlsContextProvider"
    );
  }

  return ctx;
};

const ControlsContextProvider: React.FC<React.PropsWithChildren> = ({
  children,
}) => {
  const {
    infiniteCarrousel,
    extendBehavior,
    integration,
    emitEvent,
    emitAnalyticsEvent,
    isFullScreen,
    requestFullscreen: _requestFullscreen,
    exitFullscreen: _exitFullscreen,
  } = useGlobalContext();

  const { customMediaList } = useCustomizationContext();

  const { categories, items: compositionItems } = useCompositionContext();

  const items = useMemo(() => {
    const compositionWithCustomItems = new Array<CustomizableItem>(
      ...compositionItems
    );

    // Firstly, position positive indexes in ascending order (if it was descending, adding index A will shift to the right all "higher" indexes)
    // Then, position negative indexes in descending order (if it was ascending, adding index A will shift to the left all "lower" indexes)
    const sortedCustomMediaList = customMediaList.slice().sort((a, b) => {
      if (a.index < 0 && b.index < 0) {
        return b.index - a.index;
      }
      if (a.index < 0) {
        return 1;
      }
      if (b.index < 0) {
        return -1;
      }
      return a.index - b.index;
    });

    for (const customMedia of sortedCustomMediaList) {
      let position = customMedia.index;
      if (position < 0) {
        position = compositionWithCustomItems.length + position + 1;
      }
      compositionWithCustomItems.splice(position, 0, {
        type: "custom",
        ...customMedia,
      });
    }

    return compositionWithCustomItems;
  }, [compositionItems, customMediaList]);

  const [itemInteractionListState, setItemInteractionList] = useState<
    ItemInteraction[]
  >(() => items.map(() => null));

  const setItemInteraction = useCallback(
    (index: number, value: ItemInteraction) => {
      setItemInteractionList(prev =>
        prev.map((prevValue, i) => (i === index ? value : prevValue))
      );
    },
    []
  );

  const [carrouselItemIndexState, setCarrouselItemIndex] = useState(0);
  const [itemIndexCommandState, setItemIndexCommand] = useState<number | null>(
    null
  );
  const [specialCommandState, setSpecialCommand] =
    useState<SpecialCommand | null>(null);
  const [perSlideHotspotsState, setPerSlideHotspots] = useState<
    Record<number, boolean>
  >({});
  const [shownDetailsState, setShownDetails] = useState<Details | null>(null);
  const [zoomState, _setZoom] = useState(1);

  // -- Items changed
  // The state above refers to the items by their index. When they change
  // (another composition, categories filter, custom medias), it is moved to
  // the new items in this very render: an index past their end would crash it
  // and the carrousel. Their keys, rather than the array, tell a change: it is
  // rebuilt each time a custom media registers again, its items the same
  const itemKeys = useMemo(() => items.map(getItemKey), [items]);
  const [keysOfState, setKeysOfState] = useState(itemKeys);

  let itemInteractionList = itemInteractionListState;
  let carrouselItemIndex = carrouselItemIndexState;
  let itemIndexCommand = itemIndexCommandState;
  let specialCommand = specialCommandState;
  let perSlideHotspots = perSlideHotspotsState;
  let shownDetails = shownDetailsState;
  let zoom = zoomState;

  const { effectiveMaxItemsShown } = useIntegration();

  // The last position of the carrousel, as nextItem computes it
  const getMaxValidIndex = (itemCount: number) => {
    if (effectiveMaxItemsShown <= 1) {
      return Math.max(itemCount - 1, 0);
    }
    // The extra empty slide when maxItemsShown has a fractional part and the
    // infinite carrousel is disabled
    const totalSlides =
      itemCount +
      (integration && !infiniteCarrousel && effectiveMaxItemsShown % 1 !== 0
        ? 1
        : 0);
    return Math.max(0, totalSlides - Math.ceil(effectiveMaxItemsShown));
  };

  if (!isSameList(keysOfState, itemKeys)) {
    // The item shown stays shown if it is still there, else the first one.
    // With several items shown, the carrousel goes no further than the
    // position showing the last ones
    const shownIndex = itemIndexCommand ?? carrouselItemIndex;
    const shownKey = keysOfState[shownIndex];
    const keptIndex = Math.min(
      itemKeys[shownIndex] === shownKey
        ? shownIndex
        : Math.max(itemKeys.indexOf(shownKey), 0),
      getMaxValidIndex(itemKeys.length)
    );

    // An element whose index and key are kept is not remounted, so does not
    // set its interaction again
    itemInteractionList = itemKeys.map((key, index) =>
      keysOfState[index] === key
        ? (itemInteractionListState[index] ?? null)
        : null
    );
    carrouselItemIndex = keptIndex;
    // No command left running: the carrousel would never finish it
    itemIndexCommand = null;
    specialCommand = null;
    perSlideHotspots = {};
    shownDetails = null;
    zoom = 1;

    setKeysOfState(itemKeys);
    setItemInteractionList(itemInteractionList);
    setCarrouselItemIndex(carrouselItemIndex);
    setItemIndexCommand(itemIndexCommand);
    setSpecialCommand(specialCommand);
    setPerSlideHotspots(perSlideHotspots);
    setShownDetails(shownDetails);
    _setZoom(zoom);
  }

  const masterItemIndex = itemIndexCommand ?? carrouselItemIndex;
  const currentItem = items[masterItemIndex];
  const currentItemInteraction = itemInteractionList[masterItemIndex];

  const isRunningSpecialCommand = !!specialCommand;
  const finishSpecialCommand = useCallback(() => setSpecialCommand(null), []);

  const scrollToItemIndex = useCallback(
    (index: number) => {
      // Check if everything is ready between carrousel and command
      const min = Math.min(carrouselItemIndex, index);
      const max = Math.max(carrouselItemIndex, index);

      // We allow 2 not ready items
      const shouldBeInstant =
        itemInteractionList.slice(min, max + 1).filter(value => value === null)
          .length > 2;

      if (shouldBeInstant) {
        setSpecialCommand("instant");
      }

      setItemIndexCommand(index);
    },
    [carrouselItemIndex, itemInteractionList]
  );

  // -- Categories
  const displayedCategoryId = useMemo(() => {
    let usedItem: CompositionItem;

    if (currentItem.type === "custom") {
      // Find the first non-custom item before the custom item
      // If there is no item before, find the first non-custom item after
      const neighborItem =
        items
          .slice(0, masterItemIndex)
          .reverse()
          .find(item => item.type !== "custom") ??
        items.slice(masterItemIndex + 1).find(item => item.type !== "custom");

      if (!neighborItem) {
        throw new Error("No non-custom item found");
      }

      usedItem = neighborItem;
    } else {
      usedItem = currentItem;
    }

    for (const category of categories) {
      if (category.items.includes(usedItem)) {
        return category.id;
      }
    }

    throw new Error("Current item not found in any category");
  }, [categories, currentItem, items, masterItemIndex]);
  const displayedCategoryName = useMemo(
    () =>
      categories.find(({ id }) => id === displayedCategoryId)?.title ??
      "Unnamed Category",
    [categories, displayedCategoryId]
  );
  const categorySize = useMemo(() => items.length, [items]);
  const changeCategory = useCallback(
    (categoryId: string) => {
      const target = categories.find(({ id }) => id === categoryId)?.items[0];

      if (target === undefined) {
        throw new Error("Failed to find target category");
      }

      const targetIndex = items.findIndex(item => item === target);

      scrollToItemIndex(targetIndex);
    },
    [categories, items, scrollToItemIndex]
  );

  const prevItem = useCallback(() => {
    // Command still running
    if (isRunningSpecialCommand || itemIndexCommand !== null) {
      return;
    }

    const target = carrouselItemIndex - 1;
    // Check if we not need to cycle
    if (target >= 0) {
      setItemIndexCommand(target);
    } else if (infiniteCarrousel) {
      setSpecialCommand("first_to_last");
      // For multiple items shown, target the last valid position
      const visibleItemsCount = Math.ceil(effectiveMaxItemsShown);
      // Account for the extra empty slide when maxItemsShown has fractional part and infinite carousel is disabled
      const totalSlides =
        items.length +
        (integration && !infiniteCarrousel && effectiveMaxItemsShown % 1 !== 0
          ? 1
          : 0);
      const lastValidIndex =
        effectiveMaxItemsShown > 1
          ? Math.max(0, totalSlides - visibleItemsCount)
          : items.length - 1;
      setItemIndexCommand(lastValidIndex);
    }
    emitAnalyticsEvent({
      type: "interaction",
      current: {
        category_id: displayedCategoryId,
        category_name: displayedCategoryName,
        item_type: currentItem.type,
        item_position: carrouselItemIndex,
      },
      action: {
        name: "Item Navigation",
        field: "item_navigation",
        value: "prev",
      },
    });
  }, [
    isRunningSpecialCommand,
    itemIndexCommand,
    carrouselItemIndex,
    infiniteCarrousel,
    emitAnalyticsEvent,
    displayedCategoryId,
    displayedCategoryName,
    currentItem.type,
    effectiveMaxItemsShown,
    items.length,
    integration,
  ]);
  const nextItem = useCallback(() => {
    // Command still running
    if (isRunningSpecialCommand || itemIndexCommand !== null) {
      return;
    }

    const target = carrouselItemIndex + 1;
    const visibleItemsCount = Math.ceil(effectiveMaxItemsShown);
    // Account for the extra empty slide when maxItemsShown has fractional part and infinite carousel is disabled
    const totalSlides =
      items.length +
      (integration && !infiniteCarrousel && effectiveMaxItemsShown % 1 !== 0
        ? 1
        : 0);
    const maxValidIndex =
      effectiveMaxItemsShown > 1
        ? Math.max(0, totalSlides - visibleItemsCount)
        : items.length - 1;

    // Check if we not need to cycle
    if (target <= maxValidIndex) {
      setItemIndexCommand(target);
    } else if (infiniteCarrousel) {
      setSpecialCommand("last_to_first");
      setItemIndexCommand(0);
    }
    emitAnalyticsEvent({
      type: "interaction",
      current: {
        category_id: displayedCategoryId,
        category_name: displayedCategoryName,
        item_type: currentItem.type,
        item_position: carrouselItemIndex,
      },
      action: {
        name: "Item Navigation",
        field: "item_navigation",
        value: "next",
      },
    });
  }, [
    isRunningSpecialCommand,
    itemIndexCommand,
    carrouselItemIndex,
    effectiveMaxItemsShown,
    items.length,
    integration,
    infiniteCarrousel,
    emitAnalyticsEvent,
    displayedCategoryId,
    displayedCategoryName,
    currentItem.type,
  ]);

  useEffect(() => {
    emitEvent(EVENT_ITEM_CHANGE, {
      index: masterItemIndex,
      item: currentItem,
    });
  }, [currentItem, emitEvent, masterItemIndex]);

  // Analytics - Page
  useEffect(() => {
    if (isRunningSpecialCommand || itemIndexCommand !== null) {
      return;
    }

    const pageEvent: AnalyticsDisplayEventProps = {
      type: "display",
      item: {
        category_id: displayedCategoryId,
        category_name: displayedCategoryName,
        item_type: currentItem.type,
        item_position: carrouselItemIndex,
        items_count: categorySize,
      },
    };
    const timeout = setTimeout(() => emitAnalyticsEvent(pageEvent), 0);
    return () => clearTimeout(timeout);
  }, [
    displayedCategoryId,
    displayedCategoryName,
    categorySize,
    currentItem.type,
    carrouselItemIndex,
    emitAnalyticsEvent,
    isRunningSpecialCommand,
    itemIndexCommand,
  ]);

  // -- Hotspots
  const enableHotspotsControl = useMemo(() => {
    // In integration mode and NOT fullscreen, check if ANY item in the carousel has hotspots
    if (integration && !isFullScreen) {
      return items.some(item => {
        switch (item.type) {
          case "image":
            return !!item.hotspots?.length;
          case "360":
            return item.images.some(img => !!img.hotspots?.length);
          case "next360":
            return item.images.some(img => !!img.hotspots?.length);
          default:
            return false;
        }
      });
    }

    // Normal mode OR fullscreen mode: only check current item
    switch (currentItem.type) {
      case "image":
        return !!currentItem.hotspots?.length;
      case "360":
        return (
          currentItemInteraction === "running" &&
          currentItem.images.some(img => !!img.hotspots?.length)
        );
      case "next360":
        return (
          currentItemInteraction === "running" &&
          currentItem.images.some(img => !!img.hotspots?.length)
        );
      default:
        return false;
    }
  }, [currentItem, currentItemInteraction, integration, items, isFullScreen]);

  // Global hotspot state (for integration mode)
  const [showHotspots, setShowHotspots] = useState(true);

  // Get the effective hotspot state for the current item
  const currentItemHotspotsVisible = useMemo(() => {
    if (integration && isFullScreen) {
      // In fullscreen mode, use per-slide state
      return perSlideHotspots[masterItemIndex] ?? true;
    }
    // In normal mode or integration non-fullscreen, use global state
    return showHotspots;
  }, [
    integration,
    isFullScreen,
    perSlideHotspots,
    masterItemIndex,
    showHotspots,
  ]);

  const toggleHotspots = useCallback(() => {
    if (integration && isFullScreen) {
      // In fullscreen mode, toggle per-slide hotspots
      const currentState = perSlideHotspots[masterItemIndex] ?? true;
      const newValue = !currentState;
      setPerSlideHotspots(prev => ({
        ...prev,
        [masterItemIndex]: newValue,
      }));
      emitEvent(newValue ? EVENT_HOTSPOTS_ON : EVENT_HOTSPOTS_OFF);
      emitAnalyticsEvent({
        type: "interaction",
        current: {
          category_id: displayedCategoryId,
          category_name: displayedCategoryName,
          item_type: currentItem.type,
          item_position: carrouselItemIndex,
        },
        action: {
          name: "Hotspots Toggled",
          field: "hotspots_toggle_state",
          value: newValue,
        },
      });
    } else {
      // In normal mode or integration non-fullscreen, toggle global hotspots
      const newValue = !showHotspots;
      setShowHotspots(newValue);
      emitEvent(newValue ? EVENT_HOTSPOTS_ON : EVENT_HOTSPOTS_OFF);
      emitAnalyticsEvent({
        type: "interaction",
        current: {
          category_id: displayedCategoryId,
          category_name: displayedCategoryName,
          item_type: currentItem.type,
          item_position: carrouselItemIndex,
        },
        action: {
          name: "Hotspots Toggled",
          field: "hotspots_toggle_state",
          value: newValue,
        },
      });
    }
  }, [
    integration,
    isFullScreen,
    perSlideHotspots,
    masterItemIndex,
    emitEvent,
    emitAnalyticsEvent,
    displayedCategoryId,
    displayedCategoryName,
    currentItem.type,
    carrouselItemIndex,
    showHotspots,
  ]);

  // -- Gallery
  const showGalleryControls = useMemo(() => {
    switch (currentItem.type) {
      case "video":
        return currentItemInteraction !== "running";
      default:
        return true;
    }
  }, [currentItem, currentItemInteraction]);

  const [showGallery, setShowGallery] = useState(false);
  const toggleGallery = useCallback(() => {
    const newValue = !showGallery;

    setShowGallery(newValue);
    emitEvent(newValue ? EVENT_GALLERY_OPEN : EVENT_GALLERY_CLOSE);
    emitAnalyticsEvent({
      type: "interaction",
      current: {
        category_id: displayedCategoryId,
        category_name: displayedCategoryName,
        item_type: currentItem.type,
        item_position: carrouselItemIndex,
      },
      action: {
        name: "Gallery Toggled",
        field: "gallery_toggle_state",
        value: newValue,
      },
    });
  }, [
    showGallery,
    emitEvent,
    emitAnalyticsEvent,
    displayedCategoryId,
    displayedCategoryName,
    currentItem.type,
    carrouselItemIndex,
  ]);

  const resetShownDetails = useCallback(() => setShownDetails(null), []);
  const isShowingDetails = !!shownDetails;

  const showZoomControls = useMemo(() => {
    switch (currentItem.type) {
      case "image":
        return true;
      case "interior-360":
        return currentItemInteraction === "running";
      case "360":
      case "next360":
        return currentItemInteraction === "running";
      default:
        return false;
    }
  }, [currentItem.type, currentItemInteraction]);
  const setZoom = useCallback(
    (setter: React.SetStateAction<number>) => {
      const zoomLevel = typeof setter === "function" ? setter(zoom) : setter;
      if (zoom === zoomLevel) {
        return;
      }
      _setZoom(zoomLevel);
      emitAnalyticsEvent({
        type: "interaction",
        current: {
          category_id: displayedCategoryId,
          category_name: displayedCategoryName,
          item_type: currentItem.type,
          item_position: carrouselItemIndex,
        },
        action: {
          name: "Zoom Changed",
          field: "zoom_level",
          value: zoomLevel,
        },
      });
    },
    [
      zoom,
      emitAnalyticsEvent,
      displayedCategoryId,
      displayedCategoryName,
      currentItem.type,
      carrouselItemIndex,
    ]
  );
  const isZooming = zoom !== 1;
  const canZoomIn = zoom < MAX_ZOOM;
  const canZoomOut = zoom > 1;

  const shiftZoom = useCallback(
    (shift: number) => {
      setZoom(prev => clamp(prev + shift, 1, MAX_ZOOM));
    },
    [setZoom]
  );
  const resetZoom = useCallback(() => setZoom(1), [setZoom]);
  const zoomIn = useCallback(() => shiftZoom(ZOOM_STEP), [shiftZoom]);
  const zoomOut = useCallback(() => shiftZoom(-ZOOM_STEP), [shiftZoom]);

  // -- Side effects
  const resetView = useCallback(() => {
    resetZoom();
    resetShownDetails();
  }, [resetZoom, resetShownDetails]);

  // -- Extend mode

  const [extendMode, setExtendMode] = useState(false);
  const [extendTransitionTimeout, setExtendTransitionTimeout] =
    useState<ReturnType<typeof setTimeout>>();
  const [fakeFullScreen, setFakeFullScreen] = useState(false);

  const changeExtendMode = useCallback(
    (newValue: boolean) => {
      resetView();
      setExtendMode(newValue);
      emitEvent(newValue ? EVENT_EXTEND_MODE_ON : EVENT_EXTEND_MODE_OFF);
      emitAnalyticsEvent({
        type: "interaction",
        current: {
          category_id: displayedCategoryId,
          category_name: displayedCategoryName,
          item_type: currentItem.type,
          item_position: carrouselItemIndex,
        },
        action: {
          name: "Fake Fullscreen Toggled",
          field: "fake_fullscreen_toggle_state",
          value: newValue,
        },
      });
    },
    [
      resetView,
      emitEvent,
      emitAnalyticsEvent,
      displayedCategoryId,
      displayedCategoryName,
      currentItem.type,
      carrouselItemIndex,
    ]
  );

  // The extend transition allows to freeze the UI while resizing to avoid layer shifts & flickering
  const triggerExtendTransition = useCallback(() => {
    clearTimeout(extendTransitionTimeout);
    const timeout = setTimeout(() => {
      setExtendTransitionTimeout(undefined);
    }, RESIZE_TRANSITION_DURATION);

    setExtendTransitionTimeout(timeout);
  }, [extendTransitionTimeout]);

  const requestFullscreen = useCallback(async () => {
    const success = await _requestFullscreen();
    if (success) {
      emitAnalyticsEvent({
        type: "interaction",
        current: {
          category_id: displayedCategoryId,
          category_name: displayedCategoryName,
          item_type: currentItem.type,
          item_position: carrouselItemIndex,
        },
        action: {
          name: "Fullscreen Toggled",
          field: "fullscreen_toggle_state",
          value: true,
        },
      });
    }
    return success;
  }, [
    _requestFullscreen,
    emitAnalyticsEvent,
    displayedCategoryId,
    displayedCategoryName,
    currentItem.type,
    carrouselItemIndex,
  ]);

  const exitFullscreen = useCallback(async () => {
    const success = await _exitFullscreen();
    if (success) {
      emitAnalyticsEvent({
        type: "interaction",
        current: {
          category_id: displayedCategoryId,
          category_name: displayedCategoryName,
          item_type: currentItem.type,
          item_position: carrouselItemIndex,
        },
        action: {
          name: "Fullscreen Toggled",
          field: "fullscreen_toggle_state",
          value: false,
        },
      });
    }
    return success;
  }, [
    _exitFullscreen,
    emitAnalyticsEvent,
    displayedCategoryId,
    displayedCategoryName,
    currentItem.type,
    carrouselItemIndex,
  ]);

  const enableExtendMode = useCallback(() => {
    triggerExtendTransition();

    if (extendBehavior !== "full_screen") {
      changeExtendMode(true);
      return;
    }

    // Falls back to the extend mode if the fullscreen request fails (mainly
    // Safari iOS)
    void requestFullscreen().then(requestSucceed => {
      setFakeFullScreen(!requestSucceed);

      if (!requestSucceed) {
        changeExtendMode(true);
      }
    });
  }, [
    extendBehavior,
    changeExtendMode,
    requestFullscreen,
    triggerExtendTransition,
  ]);

  const disableExtendMode = useCallback(() => {
    triggerExtendTransition();

    if (extendBehavior !== "full_screen") {
      changeExtendMode(false);
      return;
    }

    setFakeFullScreen(false);

    // Falls back to leaving the extend mode if the fullscreen exit fails
    // (mainly Safari iOS)
    void exitFullscreen().then(exitSucceed => {
      if (!exitSucceed) {
        changeExtendMode(false);
      }
    });
  }, [
    extendBehavior,
    changeExtendMode,
    exitFullscreen,
    triggerExtendTransition,
  ]);

  const toggleExtendMode = useCallback(() => {
    if (extendMode) {
      disableExtendMode();
    } else {
      enableExtendMode();
    }
  }, [disableExtendMode, enableExtendMode, extendMode]);

  // Listen to fullscreen changes (mandatory to get the full screen close with ESC)
  useEffect(() => {
    if (extendBehavior !== "full_screen") {
      return;
    }

    // In case of Safari iOS, we cannot rely on the fullscreenchange event
    if (fakeFullScreen && extendMode) {
      return;
    }

    // Already handled
    if (isFullScreen === extendMode) {
      return;
    }

    triggerExtendTransition();

    changeExtendMode(isFullScreen);
  }, [
    extendBehavior,
    changeExtendMode,
    extendMode,
    fakeFullScreen,
    isFullScreen,
    triggerExtendTransition,
  ]);

  return (
    <ControlsContext.Provider
      value={{
        items,

        setItemInteraction,
        slidable: items.length > 1,

        carrouselItemIndex,
        setCarrouselItemIndex,
        itemIndexCommand,
        setItemIndexCommand,
        masterItemIndex,
        specialCommand,
        isRunningSpecialCommand,
        finishSpecialCommand,
        prevItem,
        nextItem,
        scrollToItemIndex,

        displayedCategoryId,
        displayedCategoryName,
        changeCategory,

        enableHotspotsControl,
        showHotspots,
        currentItemHotspotsVisible,
        toggleHotspots,

        showGalleryControls,
        showGallery,
        toggleGallery,

        shownDetails,
        isShowingDetails,
        setShownDetails,
        resetShownDetails,

        showZoomControls,
        zoom,
        isZooming,
        setZoom,
        resetZoom,
        canZoomIn,
        zoomIn,
        canZoomOut,
        zoomOut,

        resetView,

        extendMode,
        enableExtendMode,
        disableExtendMode,
        toggleExtendMode,
        extendTransition: !!extendTransitionTimeout,
        fakeFullScreen,
      }}
    >
      {children}
    </ControlsContext.Provider>
  );
};

export default ControlsContextProvider;
