import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useLocation } from "react-router-dom";
import { isRealCitySlug } from "@/lib/cityValidity";
import { HOME_ROOT_CITY_SLUG } from "@/lib/homeOnRoot";
import { LONDON, SAVED_CITY_KEY, useCityList } from "@/modules/city-switch/cityList";

type CityContextValue = {
  /** The city being viewed: header and bottom-nav links stay on it. */
  citySlug: string | null;
  /** The city the person picked. A shared link or "/" never changes it. */
  savedCitySlug: string | null;
  /** The person picked a city: view it and keep it on this device. */
  setCitySlug: (slug: string | null) => void;
};

const CityContext = createContext<CityContextValue | undefined>(undefined);

const cityValidityCache = new Map<string, boolean>();

// homeOnRoot (HOME_ON_ROOT switch, from the root loader): "/" IS the London home
// page, so it names its city exactly as /city/london-gb does.
const getCityFromPath = (pathname: string, homeOnRoot = false): string | null => {
  if (homeOnRoot && pathname === "/") return HOME_ROOT_CITY_SLUG;
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] === "city" && segments[1]) {
    return segments[1];
  }
  return null;
};

export const CityProvider = ({
  children,
  homeOnRoot = false,
  checkedCitySlug = null,
}: {
  children: React.ReactNode;
  homeOnRoot?: boolean;
  /** The slug the home loader has just checked in the DB (its normal answer only, never the degraded one). */
  checkedCitySlug?: string | null;
}) => {
  const location = useLocation();
  const [saved, setSaved] = useState<string | null>(() =>
    typeof window !== "undefined" ? localStorage.getItem(SAVED_CITY_KEY) || null : null
  );
  const [viewed, setViewed] = useState<string | null>(() => {
    // On a /city/:slug URL the path IS the source of truth — derive it
    // synchronously so the FIRST render (server AND client) already has the slug.
    // This is what lets the home route prefetch + dehydrate its city-scoped
    // queries on the server: the effect below only re-anchors it post-mount, so
    // without this the server render sees citySlug=null, the city queries stay
    // disabled, and the prerendered HTML is empty. Non-/city routes view the
    // saved city (below): localStorage on the client, null on the server.
    return getCityFromPath(location.pathname, homeOnRoot)?.toLowerCase() ?? null;
  });
  // A saved city that left the list (emptied or hidden) reads as London. The pick stays stored.
  const list = useCityList(!!saved && saved !== LONDON);
  const savedCitySlug =
    saved && list.state === "ready" && !list.cities.some((c) => c.slug === saved) ? LONDON : saved;
  const citySlug = viewed ?? savedCitySlug;
  const isAuthRoute =
    location.pathname === "/auth" || location.pathname.startsWith("/auth/");

  const isValidCitySlug = useCallback(async (slug: string) => {
    const normalized = slug.trim().toLowerCase();
    if (!normalized) return false;
    if (cityValidityCache.has(normalized)) {
      return cityValidityCache.get(normalized) === true;
    }

    try {
      // Fail-open on a lookup error (the catch below), as before.
      const isValid = await isRealCitySlug(normalized);
      cityValidityCache.set(normalized, isValid);
      return isValid;
    } catch (error) {
            cityValidityCache.set(normalized, true);
      return true;
    }
  }, []);

  const setCitySlug = useCallback((slug: string | null) => {
    setViewed(slug);
    setSaved(slug);

    if (slug) {
      localStorage.setItem(SAVED_CITY_KEY, slug);
      return;
    }

    localStorage.removeItem(SAVED_CITY_KEY);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const syncCity = async () => {
      if (isAuthRoute) {
        return;
      }

      const fromPath = getCityFromPath(location.pathname, homeOnRoot);
      if (fromPath) {
        // The server already asked is_valid_city_slug for this page: do not ask again.
        if (checkedCitySlug && checkedCitySlug === fromPath.toLowerCase()) cityValidityCache.set(checkedCitySlug, true);
        const valid = await isValidCitySlug(fromPath);
        if (cancelled) return;

        if (valid) {
          setViewed(fromPath.toLowerCase());
        }
        // Invalid slug: do nothing — no navigation, no default city forced
      }
    };

    void syncCity();

    return () => {
      cancelled = true;
    };
  }, [checkedCitySlug, homeOnRoot, isAuthRoute, isValidCitySlug, location.pathname]);

  const value = useMemo(
    () => ({
      citySlug,
      savedCitySlug,
      setCitySlug,
    }),
    [citySlug, savedCitySlug, setCitySlug]
  );

  return <CityContext.Provider value={value}>{children}</CityContext.Provider>;
};

export const useCity = () => {
  const context = useContext(CityContext);
  if (!context) {
    throw new Error("useCity must be used within a CityProvider");
  }
  return context;
};

/**
 * The saved city, for pages whose server HTML cannot know it (bare /parties): null on the first
 * render so hydration matches, then the pick. null without a provider.
 */
export const useChosenCity = (): string | null => {
  const saved = useContext(CityContext)?.savedCitySlug ?? null;
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? saved : null;
};
