import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
} from "react";

import { isColor } from "./const/color";
import {
  DEFAULT_COLOR,
  DEFAULT_CUSTOMER,
  DEFAULT_ID,
  DEFAULT_RADIUS,
  DEFAULT_WITH_CUSTOM_ICONS,
  DEFAULT_WITH_CUSTOM_MEDIAS,
} from "./const/default";
import { RADIUS_LIST, type Radius } from "./const/radius";
import {
  DEFAULT_AUTO_LOAD_360,
  DEFAULT_AUTO_LOAD_INTERIOR_360,
  DEFAULT_CATEGORIES_FILTER,
  DEFAULT_DEMO_SPIN,
  DEFAULT_EXTEND_BEHAVIOR,
  DEFAULT_FORCE_TOP_NAV,
  DEFAULT_HIDE_CATEGORIES_NAV,
  DEFAULT_INFINITE_CARROUSEL,
  DEFAULT_INTEGRATION,
  DEFAULT_MEDIA_LOAD_STRATEGY,
  DEFAULT_PERMANENT_GALLERY,
  EXTEND_BEHAVIOR_VALUES,
  type ExtendBehavior,
  MEDIA_LOAD_STRATEGY_VALUES,
  type MediaLoadStrategy,
} from "./const/webplayer";
import { useSearchParam } from "./hooks/useSearchParam";
import { toCustomerToken } from "./utils/customer";
import { hexToHSL, isHexColor } from "./utils/style";

/** What the Customization sheet sets: everything but the vehicle */
export type Customization = {
  dealer: string;
  product: string;
  permanentGallery: boolean;
  hideCategoriesNav: boolean;
  forceTopNav: boolean;
  categoriesFilter: string;
  mediaLoadStrategy: MediaLoadStrategy;
  integration: boolean;
  infiniteCarrousel: boolean;
  autoLoad360: boolean;
  autoLoadInterior360: boolean;
  withCustomMedias: boolean;
  withCustomIcons: boolean;
  demoSpin: boolean;
  extendBehavior: ExtendBehavior;
  color: string;
  radius: Radius;
};

const DEFAULT_CUSTOMIZATION: Customization = {
  dealer: "",
  product: "",
  permanentGallery: DEFAULT_PERMANENT_GALLERY,
  hideCategoriesNav: DEFAULT_HIDE_CATEGORIES_NAV,
  forceTopNav: DEFAULT_FORCE_TOP_NAV,
  categoriesFilter: DEFAULT_CATEGORIES_FILTER,
  mediaLoadStrategy: DEFAULT_MEDIA_LOAD_STRATEGY,
  integration: DEFAULT_INTEGRATION,
  infiniteCarrousel: DEFAULT_INFINITE_CARROUSEL,
  autoLoad360: DEFAULT_AUTO_LOAD_360,
  autoLoadInterior360: DEFAULT_AUTO_LOAD_INTERIOR_360,
  withCustomMedias: DEFAULT_WITH_CUSTOM_MEDIAS,
  withCustomIcons: DEFAULT_WITH_CUSTOM_ICONS,
  demoSpin: DEFAULT_DEMO_SPIN,
  extendBehavior: DEFAULT_EXTEND_BEHAVIOR,
  color: DEFAULT_COLOR,
  radius: DEFAULT_RADIUS,
};

type ContextType = {
  customer: string;
  setCustomer: (customer: string) => void;
  id: string;
  setId: (id: string) => void;

  dealer: string;
  setDealer: (dealer: string) => void;
  product: string;
  setProduct: (product: string) => void;

  permanentGallery: boolean;
  setPermanentGallery: (permanentGallery: boolean) => void;
  hideCategoriesNav: boolean;
  setHideCategoriesNav: (hideCategoriesNav: boolean) => void;
  forceTopNav: boolean;
  setForceTopNav: (forceTopNav: boolean) => void;
  categoriesFilter: string;
  setCategoriesFilter: (categoriesFilter: string) => void;
  mediaLoadStrategy: MediaLoadStrategy;
  setMediaLoadStrategy: (mediaLoadStrategy: MediaLoadStrategy) => void;
  integration: boolean;
  setIntegration: (integration: boolean) => void;
  infiniteCarrousel: boolean;
  setInfiniteCarrousel: (infiniteCarrousel: boolean) => void;
  autoLoad360: boolean;
  setAutoLoad360: (autoLoad360: boolean) => void;
  autoLoadInterior360: boolean;
  setAutoLoadInterior360: (autoLoadInterior360: boolean) => void;
  withCustomMedias: boolean;
  setWithCustomMedias: (withCustomMedias: boolean) => void;
  withCustomIcons: boolean;
  setWithCustomIcons: (withCustomIcons: boolean) => void;
  demoSpin: boolean;
  setDemoSpin: (demoSpin: boolean) => void;
  extendBehavior: ExtendBehavior;
  setExtendBehavior: (extendBehavior: ExtendBehavior) => void;
  /** The current customization, e.g. to put it back after a change (Cancel) */
  customization: Customization;
  applyCustomization: (customization: Customization) => void;
  resetCustomization: () => void;

  color: string;
  setColor: (color: string) => void;
  customColorStyle: React.CSSProperties | undefined;

  radius: Radius;
  setRadius: (radius: Radius) => void;
};

const AppContext = createContext<ContextType | null>(null);

export const useAppContext = () => {
  const ctx = useContext(AppContext);

  if (!ctx) {
    throw new Error("useAppContext must be used within a AppContextProvider");
  }

  return ctx;
};

const AppContextProvider: React.FC<React.PropsWithChildren> = ({
  children,
}) => {
  const [customerParam, setCustomer] = useSearchParam(
    "customer",
    DEFAULT_CUSTOMER
  );
  // A link may hold the customer's ID rather than its token
  const customer = useMemo(
    () => toCustomerToken(customerParam),
    [customerParam]
  );

  // The ID leaves the address (and the links shared from it): the token only
  useEffect(() => {
    if (customerParam !== customer) {
      setCustomer(customer);
    }
  }, [customer, customerParam, setCustomer]);
  const [id, setId] = useSearchParam("id", DEFAULT_ID);

  const [dealer, setDealer] = useSearchParam("dealer");
  const [product, setProduct] = useSearchParam("product");

  const [permanentGallery, setPermanentGallery] = useSearchParam<boolean>(
    "permanentGallery",
    DEFAULT_PERMANENT_GALLERY
  );
  const [hideCategoriesNav, setHideCategoriesNav] = useSearchParam<boolean>(
    "hideCategoriesNav",
    DEFAULT_HIDE_CATEGORIES_NAV
  );
  const [forceTopNav, setForceTopNav] = useSearchParam<boolean>(
    "forceTopNav",
    DEFAULT_FORCE_TOP_NAV
  );
  const [categoriesFilter, setCategoriesFilter] = useSearchParam<string>(
    "categoriesFilter",
    DEFAULT_CATEGORIES_FILTER
  );
  const [mediaLoadStrategyParam, setMediaLoadStrategy] =
    useSearchParam<MediaLoadStrategy>(
      "mediaLoadStrategy",
      DEFAULT_MEDIA_LOAD_STRATEGY
    );
  // As `color` and `radius` below: an unknown value in a link is ignored
  const mediaLoadStrategy = MEDIA_LOAD_STRATEGY_VALUES.includes(
    mediaLoadStrategyParam
  )
    ? mediaLoadStrategyParam
    : DEFAULT_MEDIA_LOAD_STRATEGY;
  const [integration, setIntegration] = useSearchParam<boolean>(
    "integration",
    DEFAULT_INTEGRATION
  );
  const [infiniteCarrousel, setInfiniteCarrousel] = useSearchParam<boolean>(
    "infiniteCarrousel",
    DEFAULT_INFINITE_CARROUSEL
  );
  const [autoLoad360, setAutoLoad360] = useSearchParam<boolean>(
    "autoLoad360",
    DEFAULT_AUTO_LOAD_360
  );
  const [autoLoadInterior360, setAutoLoadInterior360] = useSearchParam<boolean>(
    "autoLoadInterior360",
    DEFAULT_AUTO_LOAD_INTERIOR_360
  );
  const [withCustomMedias, setWithCustomMedias] = useSearchParam(
    "withCustomMedias",
    DEFAULT_WITH_CUSTOM_MEDIAS
  );
  const [withCustomIcons, setWithCustomIcons] = useSearchParam(
    "withCustomIcons",
    DEFAULT_WITH_CUSTOM_ICONS
  );
  const [demoSpin, setDemoSpin] = useSearchParam<boolean>(
    "demoSpin",
    DEFAULT_DEMO_SPIN
  );
  const [extendBehaviorParam, setExtendBehavior] =
    useSearchParam<ExtendBehavior>("extendBehavior", DEFAULT_EXTEND_BEHAVIOR);
  const extendBehavior = EXTEND_BEHAVIOR_VALUES.includes(extendBehaviorParam)
    ? extendBehaviorParam
    : DEFAULT_EXTEND_BEHAVIOR;

  const [colorParam, setColor] = useSearchParam<string>("color", DEFAULT_COLOR);
  // A preset or a "#rrggbb": anything else in a (hand-edited) link is ignored
  const color = isColor(colorParam)
    ? colorParam
    : isHexColor(colorParam)
      ? // "#rrggbb", as the colour input reads it
        `#${colorParam.replace(/^#/, "")}`.toLowerCase()
      : DEFAULT_COLOR;
  const customColorStyle = useMemo(() => {
    const isCustomColor = !isColor(color);

    if (!isCustomColor) {
      return undefined;
    }

    const hsl = hexToHSL(color);

    const cssColor = `${hsl.h} ${hsl.s}% ${hsl.l}%`;

    // Dark text on a light colour, as the yellow preset has
    return {
      "--primary": cssColor,
      "--primary-foreground": hsl.l > 65 ? "0 0% 3.9%" : "0 0% 100%",
    } as React.CSSProperties;
  }, [color]);

  const [radiusParam, setRadius] = useSearchParam<Radius>(
    "radius",
    DEFAULT_RADIUS
  );
  const radius = RADIUS_LIST.includes(radiusParam)
    ? radiusParam
    : DEFAULT_RADIUS;

  // A value the link had wrong leaves it too: Share would pass it on
  useEffect(() => {
    if (colorParam !== color) setColor(color);
    if (radiusParam !== radius) setRadius(radius);
    if (extendBehaviorParam !== extendBehavior)
      setExtendBehavior(extendBehavior);
    if (mediaLoadStrategyParam !== mediaLoadStrategy) {
      setMediaLoadStrategy(mediaLoadStrategy);
    }
  }, [
    color,
    colorParam,
    extendBehavior,
    extendBehaviorParam,
    mediaLoadStrategy,
    mediaLoadStrategyParam,
    radius,
    radiusParam,
    setColor,
    setExtendBehavior,
    setMediaLoadStrategy,
    setRadius,
  ]);

  const customization: Customization = useMemo(
    () => ({
      dealer,
      product,
      permanentGallery,
      hideCategoriesNav,
      forceTopNav,
      categoriesFilter,
      mediaLoadStrategy,
      integration,
      infiniteCarrousel,
      autoLoad360,
      autoLoadInterior360,
      withCustomMedias,
      withCustomIcons,
      demoSpin,
      extendBehavior,
      color,
      radius,
    }),
    [
      dealer,
      product,
      permanentGallery,
      hideCategoriesNav,
      forceTopNav,
      categoriesFilter,
      mediaLoadStrategy,
      integration,
      infiniteCarrousel,
      autoLoad360,
      autoLoadInterior360,
      withCustomMedias,
      withCustomIcons,
      demoSpin,
      extendBehavior,
      color,
      radius,
    ]
  );

  const applyCustomization = useCallback(
    (values: Customization) => {
      setDealer(values.dealer);
      setProduct(values.product);
      setPermanentGallery(values.permanentGallery);
      setHideCategoriesNav(values.hideCategoriesNav);
      setForceTopNav(values.forceTopNav);
      setCategoriesFilter(values.categoriesFilter);
      setMediaLoadStrategy(values.mediaLoadStrategy);
      setIntegration(values.integration);
      setInfiniteCarrousel(values.infiniteCarrousel);
      setAutoLoad360(values.autoLoad360);
      setAutoLoadInterior360(values.autoLoadInterior360);
      setWithCustomMedias(values.withCustomMedias);
      setWithCustomIcons(values.withCustomIcons);
      setDemoSpin(values.demoSpin);
      setExtendBehavior(values.extendBehavior);
      setColor(values.color);
      setRadius(values.radius);
    },
    [
      setDealer,
      setProduct,
      setPermanentGallery,
      setHideCategoriesNav,
      setForceTopNav,
      setCategoriesFilter,
      setMediaLoadStrategy,
      setIntegration,
      setInfiniteCarrousel,
      setAutoLoad360,
      setAutoLoadInterior360,
      setWithCustomMedias,
      setWithCustomIcons,
      setDemoSpin,
      setExtendBehavior,
      setColor,
      setRadius,
    ]
  );

  const resetCustomization = useCallback(
    () => applyCustomization(DEFAULT_CUSTOMIZATION),
    [applyCustomization]
  );

  return (
    <AppContext.Provider
      value={{
        customer,
        setCustomer,
        id,
        setId,

        dealer,
        setDealer,
        product,
        setProduct,

        permanentGallery,
        setPermanentGallery,
        hideCategoriesNav,
        setHideCategoriesNav,
        forceTopNav,
        setForceTopNav,
        categoriesFilter,
        setCategoriesFilter,
        mediaLoadStrategy,
        setMediaLoadStrategy,
        integration,
        setIntegration,
        infiniteCarrousel,
        setInfiniteCarrousel,
        autoLoad360,
        setAutoLoad360,
        autoLoadInterior360,
        setAutoLoadInterior360,
        withCustomMedias,
        setWithCustomMedias,
        withCustomIcons,
        setWithCustomIcons,
        demoSpin,
        setDemoSpin,
        extendBehavior,
        setExtendBehavior,
        customization,
        applyCustomization,
        resetCustomization,

        color,
        setColor,
        customColorStyle,

        radius,
        setRadius,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export default AppContextProvider;
