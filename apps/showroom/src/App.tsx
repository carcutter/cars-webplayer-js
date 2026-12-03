import { CarFront, SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  WebPlayer,
  type Composition,
  WebPlayerCustomMedia,
  WebPlayerIcon,
  generateCompositionUrl,
} from "@car-cutter/react-webplayer";

import AppContextProvider, { useAppContext } from "./AppContext";
import ChangeVehicleDialog from "./components/molecules/ChangeVehicleDialog";
import CustomizationSheet from "./components/molecules/CustomizationSheet";
import ShareButton from "./components/molecules/ShareButton";
import ThemeToggle from "./components/molecules/ThemeToggle";
import { Badge } from "./components/ui/Badge";
import { Button } from "./components/ui/Button";
import { colorToClassName, isColor } from "./const/color";
import { radiusToClassName } from "./const/radius";
import {
  DEFAULT_CATEGORIES_FILTER,
  type CategoryFilterOption,
} from "./const/webplayer";
import { useFitWidth } from "./hooks/useFitWidth";
import { useRootTheme } from "./hooks/useRootTheme";
import { cn } from "./utils/style";

/** A name, not translated */
const PRODUCT_NAME = "Showroom";

const LOGO_SRC =
  "https://cloud.car-cutter.com/web-player/app/share/CarCutter.svg";

const DEFAULT_ASPECT_RATIO = 16 / 9;
const PLACEHOLDER_ASPECT_RATIO = 4 / 3;

/** "4:3" → 4 / 3 */
const parseAspectRatio = (aspectRatio: string | undefined) => {
  const [width, height] = (aspectRatio ?? "").split(":").map(Number);

  return width > 0 && height > 0 ? width / height : DEFAULT_ASPECT_RATIO;
};

const AppContent: React.FC = () => {
  const {
    customer,
    id,
    dealer,
    product,

    autoLoad360,
    autoLoadInterior360,
    categoriesFilter,
    setCategoriesFilter,
    extendBehavior,
    permanentGallery,
    hideCategoriesNav,
    forceTopNav,
    infiniteCarrousel,
    integration,
    mediaLoadStrategy,
    withCustomMedias,
    withCustomIcons,
    demoSpin,

    color,
    customColorStyle,

    radius,
  } = useAppContext();

  const { t } = useTranslation();

  // The ID is typed freely: a "/", "#" or "?" in it must not change the path
  const compositionUrl = generateCompositionUrl(
    customer,
    encodeURIComponent(id)
  );

  // Read from the player's own load of the composition (raw, before its
  // categories filter): no second request, and the ratio it shows
  const [categoryFilterOptions, setCategoryFilterOptions] = useState<
    CategoryFilterOption[]
  >([]);
  const [aspectRatio, setAspectRatio] = useState(DEFAULT_ASPECT_RATIO);

  const onCompositionLoaded = useCallback((composition: Composition) => {
    setAspectRatio(parseAspectRatio(composition.aspectRatio));
    setCategoryFilterOptions(
      composition.categories.map(({ id: categoryId, title }) => ({
        value: categoryId,
        label: title || categoryId,
      }))
    );
  }, []);

  // The player's loading and error templates are 4:3
  const onCompositionLoading = useCallback(() => {
    setAspectRatio(PLACEHOLDER_ASPECT_RATIO);
  }, []);

  const onCompositionLoadError = useCallback(() => {
    setAspectRatio(PLACEHOLDER_ASPECT_RATIO);
    setCategoryFilterOptions([]);
  }, []);

  // A filter (from a link) naming categories this composition doesn't have
  // would hide its media with nothing in the sheet to untick: those go
  useEffect(() => {
    if (
      categoryFilterOptions.length === 0 ||
      categoriesFilter === DEFAULT_CATEGORIES_FILTER
    ) {
      return;
    }

    const known = new Set(categoryFilterOptions.map(({ value }) => value));
    const filters = categoriesFilter.split("|").filter(Boolean);
    // Patterns ("exterior*") are left to the player
    const kept = filters.filter(
      filter => filter.includes("*") || known.has(filter)
    );

    if (kept.length !== filters.length) {
      setCategoriesFilter(
        kept.length > 0 ? kept.join("|") : DEFAULT_CATEGORIES_FILTER
      );
    }
  }, [categoriesFilter, categoryFilterOptions, setCategoriesFilter]);

  const resolvedCategoriesFilter = useMemo(
    () =>
      categoriesFilter === DEFAULT_CATEGORIES_FILTER
        ? undefined
        : categoriesFilter,
    [categoriesFilter]
  );

  useRootTheme(
    [isColor(color) ? colorToClassName(color) : "", radiusToClassName(radius)],
    customColorStyle
  );

  // The page fits the window: the player takes the width that fits its height
  const stageRef = useRef<HTMLElement>(null);
  const stageContentRef = useRef<HTMLDivElement>(null);
  const stageContentWidth = useFitWidth(stageRef, stageContentRef, aspectRatio);

  const gutterClassName = "px-4 sm:px-6 2xl:px-8";

  // The header and footer line up with the player's edges
  // Hidden until fitted: no first frame drawn at full width, then shrunk
  const frameClassName = cn(
    "mx-auto w-full max-w-280 2xl:max-w-385",
    stageContentWidth === undefined && "invisible"
  );
  const frameStyle: React.CSSProperties | undefined =
    stageContentWidth === undefined ? undefined : { width: stageContentWidth };

  return (
    <div className="flex min-h-svh flex-col">
      <header className={cn("border-b bg-background", gutterClassName)}>
        {/* A container: its buttons drop their labels when it is narrow */}
        <div
          className={cn(
            "@container flex min-h-14 flex-wrap items-center justify-between gap-3 py-3",
            frameClassName
          )}
          style={frameStyle}
        >
          <div className="flex items-center gap-3 text-muted-foreground">
            <img className="block h-4 w-auto" src={LOGO_SRC} alt="CarCutter" />
            {/* The product name gives way first in a narrow header */}
            <div
              className="h-4 w-px bg-border @max-md:hidden"
              role="separator"
              aria-orientation="vertical"
            />
            <span className="@max-md:hidden">{PRODUCT_NAME}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ChangeVehicleDialog>
              <Button variant="outline" size="collapsible">
                <CarFront />
                <span className="@max-2xl:sr-only">
                  {t("header.actions.changeVehicle", "Change vehicle")}
                </span>
              </Button>
            </ChangeVehicleDialog>

            <CustomizationSheet categoryFilterOptions={categoryFilterOptions}>
              <Button variant="outline" size="collapsible">
                <SlidersHorizontal />
                <span className="@max-2xl:sr-only">
                  {t("header.actions.customize", "Customize")}
                </span>
              </Button>
            </CustomizationSheet>

            <ThemeToggle />
            <ShareButton />
          </div>
        </div>
      </header>

      <main
        ref={stageRef}
        className={cn(
          "mx-auto flex w-full max-w-280 flex-1 items-center justify-center pt-8 pb-12 2xl:max-w-385 [@media(max-height:640px)]:py-4",
          gutterClassName
        )}
      >
        <div
          ref={stageContentRef}
          className={cn("flex w-full flex-col gap-5", frameClassName)}
          style={{ width: stageContentWidth }}
        >
          {(dealer || product) && (
            <div className="flex w-full flex-col items-start gap-2">
              {dealer && (
                <Badge className="max-w-full justify-start">
                  <span className="truncate">{dealer}</span>
                </Badge>
              )}
              {product && (
                <h1 className="max-w-full text-xl font-semibold tracking-tight wrap-break-word sm:text-2xl">
                  {product}
                </h1>
              )}
            </div>
          )}

          <div className="w-full">
            <WebPlayer
              compositionUrl={compositionUrl}
              onCompositionLoading={onCompositionLoading}
              onCompositionLoaded={onCompositionLoaded}
              onCompositionLoadError={onCompositionLoadError}
              autoLoad360={autoLoad360}
              autoLoadInterior360={autoLoadInterior360}
              categoriesFilter={resolvedCategoriesFilter}
              extendBehavior={extendBehavior}
              infiniteCarrousel={infiniteCarrousel}
              integration={integration}
              mediaLoadStrategy={mediaLoadStrategy}
              permanentGallery={permanentGallery}
              hideCategoriesNav={hideCategoriesNav}
              forceTopNav={forceTopNav}
              demoSpin={demoSpin}
            >
              {withCustomMedias && (
                <>
                  <WebPlayerCustomMedia
                    index={4}
                    thumbnailSrc="https://cdn.car-cutter.com/libs/web-player/v3/assets/mocks/custom_thumbnail_audi.png"
                  >
                    <img src="https://cdn.car-cutter.com/libs/web-player/v3/assets/mocks/custom_image_1.jpg" />
                  </WebPlayerCustomMedia>
                  <WebPlayerCustomMedia index={-2}>
                    <img src="https://cdn.car-cutter.com/libs/web-player/v3/assets/mocks/custom_image_2.jpg" />
                  </WebPlayerCustomMedia>
                </>
              )}
              {withCustomIcons && (
                <WebPlayerIcon name="UI_ARROW_RIGHT">
                  <svg
                    viewBox="2 2 12 12"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M4 8a.5.5 0 0 1 .5-.5h5.793L8.146 5.354a.5.5 0 1 1 .708-.708l3 3a.5.5 0 0 1 0 .708l-3 3a.5.5 0 0 1-.708-.708L10.293 8.5H4.5A.5.5 0 0 1 4 8z"
                    />
                  </svg>
                </WebPlayerIcon>
              )}
            </WebPlayer>
          </div>
        </div>
      </main>

      <footer className={cn("border-t bg-background", gutterClassName)}>
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-3 py-4 text-xs text-muted-foreground",
            frameClassName
          )}
          style={frameStyle}
        >
          <span>
            {t("footer.copyright", "© {{year}} CarCutter Showroom", {
              year: new Date().getFullYear(),
            })}
          </span>
          <a
            className="flex items-center gap-2 text-muted-foreground"
            href="https://www.car-cutter.com"
            rel="noopener noreferrer"
            target="_blank"
          >
            {t("footer.poweredBy", "Powered by")}
            <img className="block h-3 w-auto" src={LOGO_SRC} alt="CarCutter" />
          </a>
        </div>
      </footer>
    </div>
  );
};

const App: React.FC = () => {
  return (
    <AppContextProvider>
      <AppContent />
    </AppContextProvider>
  );
};

export default App;
