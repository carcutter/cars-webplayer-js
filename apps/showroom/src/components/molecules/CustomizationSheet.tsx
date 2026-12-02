import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { type Customization, useAppContext } from "../../AppContext";
import {
  COLOR_LIST,
  colorToClassName,
  colorToHex,
  getColorLabels,
  isColor,
} from "../../const/color";
import { RADIUS_LIST } from "../../const/radius";
import {
  type CategoryFilterOption,
  DEFAULT_CATEGORIES_FILTER,
  DOCS_BASE_URL,
  getExtendBehaviorOptions,
  getMediaLoadStrategyOptions,
  getPropertyLabels,
  getWebPlayerPropertyHref,
  type WebPlayerPropertyAttribute,
} from "../../const/webplayer";
import { cn } from "../../utils/style";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Checkbox } from "../ui/Checkbox";
import { Input } from "../ui/Input";
import { Label } from "../ui/Label";
import { Select } from "../ui/Select";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "../ui/Sheet";
import { Switch } from "../ui/Switch";

const getPropertyLabelId = (attribute: WebPlayerPropertyAttribute) =>
  `${attribute}-label`;

const getCategoriesFilterValues = (categoriesFilter: string) => {
  if (categoriesFilter === DEFAULT_CATEGORIES_FILTER) {
    return [];
  }

  return categoriesFilter.split("|").filter(Boolean);
};

/** The patterns of a categories filter ("exterior*"), not plain categories */
const getCategoryPatterns = (categoriesFilter: string) =>
  getCategoriesFilterValues(categoriesFilter).filter(filter =>
    filter.includes("*")
  );

const linkClassName =
  "w-fit text-sm leading-snug font-medium underline-offset-4 transition-colors hover:text-primary hover:underline focus-visible:underline focus-visible:outline-none";

const DocLink: React.FC<{ id?: string; href: string; label: string }> = ({
  id,
  href,
  label,
}) => (
  <a
    id={id}
    href={href}
    target="_blank"
    rel="noreferrer"
    className={linkClassName}
  >
    {label}
  </a>
);

const PropertyLink: React.FC<{
  attribute: WebPlayerPropertyAttribute;
  label: string;
}> = ({ attribute, label }) => (
  <DocLink
    id={getPropertyLabelId(attribute)}
    href={getWebPlayerPropertyHref(attribute)}
    label={label}
  />
);

const Section: React.FC<
  React.PropsWithChildren<{ id: string; title: string }>
> = ({ id, title, children }) => {
  const titleId = `section-${id}`;

  return (
    <section
      className="flex flex-col gap-3 [&+&]:border-t [&+&]:pt-5"
      aria-labelledby={titleId}
    >
      <h3
        id={titleId}
        className="text-xs font-medium tracking-[0.04em] text-muted-foreground uppercase"
      >
        {title}
      </h3>
      {children}
    </section>
  );
};

const Rows: React.FC<React.PropsWithChildren> = ({ children }) => (
  <div className="flex flex-col overflow-hidden rounded-ui-lg border [&>*+*]:border-t">
    {children}
  </div>
);

const Row: React.FC<React.PropsWithChildren> = ({ children }) => (
  <div className="flex min-h-11 items-center justify-between gap-4 px-3 py-1.5">
    {children}
  </div>
);

const SwitchRow: React.FC<{
  attribute: WebPlayerPropertyAttribute;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}> = ({ attribute, label, checked, onCheckedChange }) => (
  <Row>
    <PropertyLink attribute={attribute} label={label} />
    <Switch
      checked={checked}
      aria-labelledby={getPropertyLabelId(attribute)}
      onCheckedChange={onCheckedChange}
    />
  </Row>
);

const toggleClassName =
  "inline-flex h-8 min-w-8 items-center justify-center gap-1.5 border border-input bg-transparent px-2.5 text-sm font-medium whitespace-nowrap transition-all outline-none hover:bg-muted focus-visible:z-10 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-muted";

/** A colour swatch, ringed when picked */
const swatchClassName =
  "size-7 shrink-0 rounded-full border-2 border-background shadow-[0_0_0_1px_color-mix(in_oklab,var(--color-foreground)_12%,transparent)] transition-shadow outline-none focus-visible:shadow-[0_0_0_1px_color-mix(in_oklab,var(--color-foreground)_12%,transparent),0_0_0_4px_color-mix(in_oklab,var(--color-ring)_50%,transparent)] aria-pressed:shadow-[0_0_0_2px_var(--color-foreground)]";

type Props = React.PropsWithChildren<{
  categoryFilterOptions: CategoryFilterOption[];
}>;

const CustomizationSheet: React.FC<Props> = ({
  children,
  categoryFilterOptions,
}) => {
  const {
    autoLoad360,
    setAutoLoad360,
    autoLoadInterior360,
    setAutoLoadInterior360,
    categoriesFilter,
    setCategoriesFilter,
    dealer,
    setDealer,
    demoSpin,
    setDemoSpin,
    extendBehavior,
    setExtendBehavior,
    forceTopNav,
    setForceTopNav,
    hideCategoriesNav,
    setHideCategoriesNav,
    infiniteCarrousel,
    setInfiniteCarrousel,
    integration,
    setIntegration,
    mediaLoadStrategy,
    setMediaLoadStrategy,
    product,
    setProduct,
    permanentGallery,
    setPermanentGallery,
    customization,
    applyCustomization,
    resetCustomization,
    withCustomMedias,
    setWithCustomMedias,
    withCustomIcons,
    setWithCustomIcons,
    color,
    setColor,
    customColorStyle,
    radius,
    setRadius,
  } = useAppContext();

  const { t } = useTranslation();
  const colorLabels = getColorLabels(t);
  const propertyLabels = getPropertyLabels(t);

  const isCustomColor = !!customColorStyle;
  const selectedCategoryFilters = getCategoriesFilterValues(categoriesFilter);

  const toggleCategoryFilter = (
    categoryFilter: string,
    checked: boolean | "indeterminate"
  ) => {
    const nextCategoryFilters = new Set(selectedCategoryFilters);

    if (checked === true) {
      nextCategoryFilters.add(categoryFilter);
    } else {
      nextCategoryFilters.delete(categoryFilter);
    }

    setCategoriesFilter(
      nextCategoryFilters.size > 0
        ? Array.from(nextCategoryFilters).join("|")
        : DEFAULT_CATEGORIES_FILTER
    );
  };

  // Every setting applies at once (a live preview): closing the sheet any way
  // but Done puts back the customization it was opened with
  const [isOpen, setIsOpen] = useState(false);
  const openedWith = useRef<Customization | null>(null);
  const [openedWithPatterns, setOpenedWithPatterns] = useState<string[]>([]);

  // The composition's categories, and the patterns ("exterior*") a link may
  // hold: each can be unticked, and ticked again while the sheet is open
  const categoryPatterns = [
    ...new Set([
      ...openedWithPatterns,
      ...getCategoryPatterns(categoriesFilter),
    ]),
  ];
  const categoryOptions = [
    ...categoryFilterOptions,
    ...categoryPatterns.map(pattern => ({ value: pattern, label: pattern })),
  ];

  const cancel = () => {
    if (openedWith.current) {
      applyCustomization(openedWith.current);
    }

    setIsOpen(false);
  };

  const onOpenChange = (open: boolean) => {
    if (open) {
      openedWith.current = customization;
      setOpenedWithPatterns(
        getCategoryPatterns(customization.categoriesFilter)
      );
      setIsOpen(true);
    } else {
      // Escape, a click outside, the close button
      cancel();
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetTrigger asChild>{children}</SheetTrigger>
      <SheetContent
        onSwipeDismiss={cancel}
        // The sheet, not its first input: no keyboard popping up on phones
        onOpenAutoFocus={e => {
          e.preventDefault();
          (e.currentTarget as HTMLElement | null)?.focus();
        }}
      >
        <SheetHeader>
          <SheetTitle>{t("customization.title", "Customization")}</SheetTitle>
          <SheetDescription>
            {t(
              "customization.subtitle",
              "Adjust showroom and WebPlayer settings."
            )}
          </SheetDescription>
        </SheetHeader>

        <SheetBody>
          <Section
            id="showroom"
            title={t("customization.sections.showroom", "Showroom")}
          >
            <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-x-4 gap-y-3">
              <div className="flex flex-col gap-2">
                <Label htmlFor="dealer">
                  {t("customization.fields.dealer", "Dealer")}
                </Label>
                <Input
                  id="dealer"
                  placeholder={t(
                    "customization.placeholders.dealer",
                    "Enter the dealer name"
                  )}
                  value={dealer}
                  onChange={e => setDealer(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="product">
                  {t("customization.fields.product", "Product")}
                </Label>
                <Input
                  id="product"
                  placeholder={t(
                    "customization.placeholders.product",
                    "Enter the product name"
                  )}
                  value={product}
                  onChange={e => setProduct(e.target.value)}
                />
              </div>
            </div>
          </Section>

          <Section
            id="appearance"
            title={t("customization.sections.appearance", "Appearance")}
          >
            <div
              className="flex flex-col gap-2"
              role="group"
              aria-labelledby="color-label"
            >
              <span id="color-label" className="text-sm font-medium">
                {t("customization.fields.color", "Color")}
              </span>
              {/* Swatches, named by their label and tooltip: one row in any language */}
              <div className="flex flex-wrap items-center gap-2">
                {COLOR_LIST.map(btnColor => (
                  <button
                    key={btnColor}
                    type="button"
                    className={cn(
                      swatchClassName,
                      "bg-primary",
                      colorToClassName(btnColor)
                    )}
                    aria-label={colorLabels[btnColor]}
                    title={colorLabels[btnColor]}
                    aria-pressed={btnColor === color}
                    onClick={() => setColor(btnColor)}
                  />
                ))}
                <label
                  className={cn(
                    swatchClassName,
                    "cursor-pointer has-focus-visible:shadow-[0_0_0_1px_var(--color-foreground),0_0_0_4px_color-mix(in_oklab,var(--color-ring)_50%,transparent)]",
                    isCustomColor
                      ? "bg-primary shadow-[0_0_0_2px_var(--color-foreground)]"
                      : "bg-[conic-gradient(#ef4444,#eab308,#22c55e,#3b82f6,#a855f7,#ef4444)]"
                  )}
                  title={t("customization.colors.custom", "Custom")}
                >
                  <input
                    className="sr-only"
                    type="color"
                    aria-label={t("customization.colors.custom", "Custom")}
                    value={isColor(color) ? colorToHex(color) : color}
                    onChange={e => setColor(e.target.value)}
                  />
                </label>
                {isCustomColor && (
                  <Badge variant="outline" className="ml-1 font-mono">
                    {color}
                  </Badge>
                )}
              </div>
            </div>

            <div
              className="flex flex-col gap-2"
              role="group"
              aria-labelledby="radius-label"
            >
              <span id="radius-label" className="text-sm font-medium">
                {t("customization.fields.radius", "Radius")}
              </span>
              <div className="flex w-full">
                {RADIUS_LIST.map(btnRadius => (
                  <button
                    key={btnRadius}
                    type="button"
                    className={cn(
                      toggleClassName,
                      "flex-1 border-l-0 first:rounded-l-ui-lg first:border-l last:rounded-r-ui-lg"
                    )}
                    aria-pressed={btnRadius === radius}
                    onClick={() => setRadius(btnRadius)}
                  >
                    {btnRadius}
                  </button>
                ))}
              </div>
            </div>
          </Section>

          <Section
            id="player"
            title={t("customization.sections.player", "Player")}
          >
            <Rows>
              <SwitchRow
                attribute="permanent-gallery"
                label={propertyLabels["permanent-gallery"]}
                checked={permanentGallery}
                onCheckedChange={setPermanentGallery}
              />
              <SwitchRow
                attribute="hide-categories-nav"
                label={propertyLabels["hide-categories-nav"]}
                checked={hideCategoriesNav}
                onCheckedChange={setHideCategoriesNav}
              />
              <SwitchRow
                attribute="force-top-nav"
                label={propertyLabels["force-top-nav"]}
                checked={forceTopNav}
                onCheckedChange={setForceTopNav}
              />
              <SwitchRow
                attribute="infinite-carrousel"
                label={propertyLabels["infinite-carrousel"]}
                checked={infiniteCarrousel}
                onCheckedChange={setInfiniteCarrousel}
              />
              <SwitchRow
                attribute="demo-spin"
                label={propertyLabels["demo-spin"]}
                checked={demoSpin}
                onCheckedChange={setDemoSpin}
              />
              <SwitchRow
                attribute="integration"
                label={propertyLabels["integration"]}
                checked={integration}
                onCheckedChange={setIntegration}
              />
              <Row>
                <PropertyLink
                  attribute="extend-behavior"
                  label={propertyLabels["extend-behavior"]}
                />
                <Select
                  className="w-36 shrink-0"
                  value={extendBehavior}
                  aria-labelledby={getPropertyLabelId("extend-behavior")}
                  onChange={e =>
                    setExtendBehavior(e.target.value as typeof extendBehavior)
                  }
                >
                  {getExtendBehaviorOptions(t).map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </Row>
            </Rows>
          </Section>

          <Section
            id="loading"
            title={t("customization.sections.loading", "Loading")}
          >
            <Rows>
              <Row>
                <PropertyLink
                  attribute="media-load-strategy"
                  label={propertyLabels["media-load-strategy"]}
                />
                <Select
                  className="w-36 shrink-0"
                  value={mediaLoadStrategy}
                  aria-labelledby={getPropertyLabelId("media-load-strategy")}
                  onChange={e =>
                    setMediaLoadStrategy(
                      e.target.value as typeof mediaLoadStrategy
                    )
                  }
                >
                  {getMediaLoadStrategyOptions(t).map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </Row>
              <SwitchRow
                attribute="auto-load360"
                label={propertyLabels["auto-load360"]}
                checked={autoLoad360}
                onCheckedChange={setAutoLoad360}
              />
              <SwitchRow
                attribute="auto-load-interior360"
                label={propertyLabels["auto-load-interior360"]}
                checked={autoLoadInterior360}
                onCheckedChange={setAutoLoadInterior360}
              />
            </Rows>
          </Section>

          <Section
            id="content"
            title={t("customization.sections.content", "Content")}
          >
            <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-x-4 gap-y-5">
              <div
                className="flex flex-col gap-2"
                role="group"
                aria-labelledby={getPropertyLabelId("categories-filter")}
              >
                <PropertyLink
                  attribute="categories-filter"
                  label={propertyLabels["categories-filter"]}
                />
                <div className="flex flex-col gap-3">
                  {categoryOptions.map(({ value, label }) => (
                    <div key={value} className="flex items-center gap-2">
                      <Checkbox
                        id={`categoriesFilter-${value}`}
                        checked={selectedCategoryFilters.includes(value)}
                        onCheckedChange={checked =>
                          toggleCategoryFilter(value, checked)
                        }
                      />
                      <Label htmlFor={`categoriesFilter-${value}`}>
                        {label}
                      </Label>
                    </div>
                  ))}
                  {categoryFilterOptions.length === 0 && (
                    <p className="text-muted-foreground">
                      {t(
                        "customization.empty.categories",
                        "No categories available for this composition."
                      )}
                    </p>
                  )}
                </div>
              </div>

              <div
                className="flex flex-col gap-2"
                role="group"
                aria-labelledby="extras-label"
              >
                <span id="extras-label" className="text-sm font-medium">
                  {t("customization.fields.extras", "Extras")}
                </span>
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="withCustomMedias"
                      checked={withCustomMedias}
                      aria-labelledby="withCustomMedias-label"
                      onCheckedChange={checked =>
                        setWithCustomMedias(checked === true)
                      }
                    />
                    <DocLink
                      id="withCustomMedias-label"
                      href={`${DOCS_BASE_URL}/advanced_customisation/custom_medias/`}
                      label={t(
                        "customization.extras.customMedias",
                        "Custom medias"
                      )}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="withCustomIcons"
                      checked={withCustomIcons}
                      aria-labelledby="withCustomIcons-label"
                      onCheckedChange={checked =>
                        setWithCustomIcons(checked === true)
                      }
                    />
                    <DocLink
                      id="withCustomIcons-label"
                      href={`${DOCS_BASE_URL}/advanced_customisation/icons/`}
                      label={t(
                        "customization.extras.customIcons",
                        "Custom icons"
                      )}
                    />
                  </div>
                </div>
              </div>
            </div>
          </Section>
          <Button
            variant="link"
            className="h-auto self-start px-0 text-muted-foreground"
            onClick={resetCustomization}
          >
            {t("customization.actions.reset", "Reset to defaults")}
          </Button>
        </SheetBody>

        <SheetFooter>
          <Button variant="outline" className="max-sm:flex-1" onClick={cancel}>
            {t("customization.actions.cancel", "Cancel")}
          </Button>
          <Button className="max-sm:flex-1" onClick={() => setIsOpen(false)}>
            {t("customization.actions.done", "Done")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};

export default CustomizationSheet;
