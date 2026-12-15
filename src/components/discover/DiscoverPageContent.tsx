"use client";

import * as React from "react";
import Link from "next/link";

import enDiscover from "../../../messages/en/discover.json";
import bnDiscover from "../../../messages/bn/discover.json";

import type { AppLocale } from "@/lib/i18n/config";
import { FACILITY_DISCOVERY_SPORTS } from "@/lib/data/contracts/facility";
import type {
  DiscoverFilters,
  FacilitySummary,
  GroundType,
} from "@/lib/data/contracts";
import { useOptionalPlatformStore } from "@/lib/data/PlatformStoreContext";
import {
  BANGLADESH_DIVISIONS, findDivisionBySlugOrName, findDistrictBySlugOrName, getDistrictAreas,
} from "@/lib/data/bangladesh-locations";
import { parseDiscoverPriceRange } from "@/lib/data/discover-price-range";
import { rankFacilities } from "@/lib/data/facility-ranking";
import { formatBdtFromPaisa } from "@/lib/i18n/formatters";
import { FacilityMap } from "@/components/map/FacilityMap";
import { DiscoverFilterPanel } from "./DiscoverFilterPanel";
import { FacilityComparison, MAX_COMPARED_FACILITIES } from "./FacilityComparison";
import {
  DEFAULT_DHAKA_CENTER,
  isValidCoordinates,
  type MapCoordinates,
  type MapMarker,
  type MapRoute,
} from "@/components/map/types";

interface DiscoverPageContentProps {
  facilities: FacilitySummary[];
  markers: MapMarker[];
  locale: AppLocale;
  initialFilters?: DiscoverFilters;
  useFixtureStore?: boolean;
  mapPinsUnavailable?: boolean;
  pendingFacilities?: FacilitySummary[];
  pendingPreviewsUnavailable?: boolean;
}

type ViewMode = "list" | "map";
const EMPTY_PENDING_FACILITIES: FacilitySummary[] = [];

interface RouteApiResponse {
  route?: MapRoute;
  code?: string;
  routes?: Array<{
    distance: number;
    duration: number;
    geometry: {
      coordinates: [number, number][];
    };
  }>;
}

function googleDirectionsHref({ lat, lng }: MapCoordinates) {
  const params = new URLSearchParams({ api: "1", destination: lat + "," + lng });
  return "https://www.google.com/maps/dir/?" + params;
}

const LIVE_ROUTE_MIN_MOVEMENT_METERS = 35;
const LIVE_ROUTE_MIN_INTERVAL_MS = 12000;
const OFF_ROUTE_THRESHOLD_METERS = 50;
const OFF_ROUTE_REQUIRED_READINGS = 2;
const MAX_GPS_ACCURACY_METERS = 50;

export function DiscoverPageContent({
  facilities: propFacilities,
  markers: propMarkers,
  locale,
  initialFilters,
  useFixtureStore = true,
  mapPinsUnavailable = false,
  pendingFacilities = EMPTY_PENDING_FACILITIES,
  pendingPreviewsUnavailable = false,
}: DiscoverPageContentProps) {
  const fixtureStore = useOptionalPlatformStore();
  const store = useFixtureStore ? fixtureStore : null;
  const isBangla = locale === "bn";
  const msg = isBangla ? bnDiscover : enDiscover;

  // Merge SSR facilities with publicly approved live store additions only
  const facilities = React.useMemo(() => {
    const isPubliclyDiscoverable = (f: FacilitySummary) =>
      f.verificationStatus === "active" ||
      f.verificationStatus === "under_construction";

    if (!store) return [...propFacilities.filter(isPubliclyDiscoverable), ...pendingFacilities.filter((facility) => facility.verificationStatus === "pending_verification")];
    const byId = new Map<string, FacilitySummary>();
    for (const f of propFacilities) {
      if (isPubliclyDiscoverable(f)) byId.set(f.facilityId, f);
    }
    for (const f of store.facilitySummaries) {
      if (isPubliclyDiscoverable(f) && !byId.has(f.facilityId)) {
        byId.set(f.facilityId, f);
      }
    }
    return Array.from(byId.values());
  }, [propFacilities, store, pendingFacilities]);

  const markers = React.useMemo(() => {
    const visibleFacilityIds = new Set(facilities.filter((f) => f.verificationStatus !== "pending_verification").map((f) => f.facilityId));
    if (!store) return propMarkers.filter((m) => visibleFacilityIds.has(m.id));
    const byId = new Map<string, MapMarker>();
    for (const m of propMarkers) {
      if (visibleFacilityIds.has(m.id)) byId.set(m.id, m);
    }
    for (const detail of store.facilities) {
      if (
        visibleFacilityIds.has(detail.facilityId) &&
        !byId.has(detail.facilityId) &&
        isValidCoordinates({ lat: detail.location.lat, lng: detail.location.lng })
      ) {
        byId.set(detail.facilityId, {
          id: detail.facilityId,
          title: detail.name,
          subtitle: `${detail.location.area}, ${detail.location.district}`,
          coordinates: { lat: detail.location.lat, lng: detail.location.lng },
          facilityType: detail.verifiedType,
        });
      }
    }
    return Array.from(byId.values());
  }, [propMarkers, store, facilities]);

  const [viewMode, setViewMode] = React.useState<ViewMode>("list");
  const [comparisonIds, setComparisonIds] = React.useState<string[]>([]);
  const comparedFacilities = comparisonIds.flatMap((id) => {
    const facility = facilities.find((item) => item.facilityId === id);
    return facility ? [facility] : [];
  });
  const comparedIds = comparedFacilities.map((facility) => facility.facilityId);
  const comparisonFull = comparedIds.length >= MAX_COMPARED_FACILITIES;

  function toggleComparison(id: string) {
    setComparisonIds((previous) => {
      const available = previous.filter((item) =>
        facilities.some((facility) => facility.facilityId === item),
      );
      if (available.includes(id)) return available.filter((item) => item !== id);
      if (available.length >= MAX_COMPARED_FACILITIES) return available;
      return [...available, id];
    });
  }

  const [search, setSearch] = React.useState(initialFilters?.search ?? "");
  const [restrictMatches, setRestrictMatches] = React.useState(Boolean(initialFilters && Object.values(initialFilters).some((value) => value !== undefined && value !== "")));
  const [sport, setSport] = React.useState(initialFilters?.sport ?? "");
  const [division, setDivision] = React.useState(initialFilters?.division ?? "");
  const [district, setDistrict] = React.useState(initialFilters?.district ?? "");
  const [areaQuery, setAreaQuery] = React.useState(initialFilters?.area ?? "");
  const [groundType, setGroundType] = React.useState<string>(
    initialFilters?.groundType ?? "",
  );
  const [facilityType, setFacilityType] = React.useState<string>(
    initialFilters?.facilityType ?? "",
  );
  const [priceText, setPriceText] = React.useState(() =>
    initialFilters?.priceMax === undefined ? "" :
      (initialFilters.priceMin ?? 0) / 100 + " - " + initialFilters.priceMax / 100,
  );
  const [priceEdited, setPriceEdited] = React.useState(false);
  const priceRange = parseDiscoverPriceRange(priceText);
  const priceMin = priceRange.kind === "valid" ? priceRange.min : !priceEdited ? initialFilters?.priceMin : undefined;
  const priceMax = priceRange.kind === "valid" ? priceRange.max : !priceEdited ? initialFilters?.priceMax : undefined;
  const [minRating, setMinRating] = React.useState(
    initialFilters?.ratingMin ? String(initialFilters.ratingMin) : "",
  );
  const [selectedAmenities, setSelectedAmenities] = React.useState<string[]>(
    initialFilters?.amenities ?? [],
  );
  const [selectedMarkerId, setSelectedMarkerId] = React.useState<string | null>(
    null,
  );

  const [route, setRoute] = React.useState<MapRoute | null>(null);
  const [isRouting, setIsRouting] = React.useState(false);
  const [directionsError, setDirectionsError] = React.useState<string | null>(
    null,
  );

  // Live navigation state
  const [userLocation, setUserLocation] =
    React.useState<MapCoordinates | null>(null);
  const [isLiveNavigation, setIsLiveNavigation] = React.useState(false);
  const [isLiveRerouting, setIsLiveRerouting] = React.useState(false);
  const [liveNavigationError, setLiveNavigationError] =
    React.useState<string | null>(null);
  const [isOffRoute, setIsOffRoute] = React.useState(false);

  const watchIdRef = React.useRef<number | null>(null);
  const liveDestinationRef = React.useRef<MapCoordinates | null>(null);
  const lastRoutedLocationRef = React.useRef<MapCoordinates | null>(null);
  const lastRerouteTimeRef = React.useRef(0);
  const lastRerouteAttemptTimeRef = React.useRef(0);
  const rerouteRequestRef = React.useRef(false);
  const navigationSessionRef = React.useRef(0);
  const previousRouteRef = React.useRef<MapRoute | null>(null);
  const previousUserLocationRef = React.useRef<MapCoordinates | null>(null);
  const offRouteReadingsRef = React.useRef(0);
  const routeRef = React.useRef<MapRoute | null>(route);

  React.useEffect(() => {
    routeRef.current = route;
  }, [route]);

  const hasActiveFilters = Boolean(
    search.trim() || sport || division || district || areaQuery.trim() ||
    groundType || facilityType || priceMin !== undefined || priceMax !== undefined ||
    minRating || selectedAmenities.length,
  );
  const selectedDivision = findDivisionBySlugOrName(division);
  const selectedDistrict = findDistrictBySlugOrName(district, division);
  const districtAreas = getDistrictAreas(selectedDistrict);
  const knownAreaOptions = districtAreas.map((area) => ({
    value: area.en, label: isBangla ? area.bn : area.en,
  }));
  const areaOptions = [...knownAreaOptions, ...Array.from(new Set(facilities
    .filter((facility) => selectedDistrict && facility.district.toLowerCase() === selectedDistrict.en.toLowerCase())
    .map((facility) => facility.area).filter(Boolean)))
    .filter((area) => !knownAreaOptions.some((option) => option.value.toLowerCase() === area.toLowerCase()))
    .map((area) => ({ value: area, label: area }))].sort((a, b) => a.value.localeCompare(b.value));
  const divisions = BANGLADESH_DIVISIONS.map((entry) => ({
    value: entry.en, label: isBangla ? entry.bn : entry.en,
  }));
  const districts = (selectedDivision?.districts ?? BANGLADESH_DIVISIONS.flatMap((entry) => entry.districts))
    .map((entry) => ({ value: entry.en, label: isBangla ? entry.bn : entry.en }))
    .sort((a, b) => a.value.localeCompare(b.value));
  const activeArea = districtAreas.find((area) =>
    [area.en.toLowerCase(), area.slug, area.bn].includes(areaQuery.trim().toLowerCase())
  )?.en ?? areaQuery;

  const amenities = React.useMemo(
    () =>
      [...new Set(facilities.flatMap((facility) => facility.amenities))].sort(),
    [facilities],
  );

  const rankedFacilities = React.useMemo(() => rankFacilities(facilities, {
    sport, division, district, area: activeArea, groundType: groundType as GroundType || undefined,
    facilityType: facilityType as DiscoverFilters["facilityType"] || undefined,
    priceMin, priceMax, ratingMin: minRating === "" ? undefined : Number(minRating), amenities: selectedAmenities,
  }), [facilities, sport, division, district, activeArea, groundType, facilityType, priceMin, priceMax, minRating, selectedAmenities]);
  const ranksById = new Map(rankedFacilities.map((entry) => [entry.facility.facilityId, entry]));
  const filteredFacilities = React.useMemo(() => {
    const searchTerm = search.trim().toLowerCase();
    const areaTerm = activeArea.trim().toLowerCase();

    return rankedFacilities.map((entry) => entry.facility).filter((facility) => {
      if (
        searchTerm &&
        ![
          facility.name,
          facility.area,
          facility.district,
          facility.division,
          ...facility.sports,
          ...facility.amenities,
        ].some((value) => value.toLowerCase().includes(searchTerm))
      ) {
        return false;
      }

      if (!restrictMatches) return true;

      if (
        sport &&
        !facility.sports.some(
          (item) => item.toLowerCase() === sport.toLowerCase(),
        )
      ) {
        return false;
      }

      if (
        division &&
        facility.division.toLowerCase() !== division.toLowerCase()
      ) {
        return false;
      }

      if (
        district &&
        facility.district.toLowerCase() !== district.toLowerCase()
      ) {
        return false;
      }

      if (
        areaTerm &&
        !facility.area.toLowerCase().includes(areaTerm)
      ) {
        return false;
      }

      if (
        groundType &&
        facility.groundType !== (groundType as GroundType)
      ) {
        return false;
      }

      if (facilityType && facility.verifiedType !== facilityType) {
        return false;
      }

      if (
        (priceMin !== undefined || priceMax !== undefined) &&
        (facility.priceFrom === null ||
          (priceMin !== undefined && facility.priceFrom < priceMin) ||
          (priceMax !== undefined && facility.priceFrom > priceMax))
      ) {
        return false;
      }

      if (
        minRating !== "" &&
        (facility.ratingAvg === null ||
          facility.ratingAvg < Number(minRating))
      ) {
        return false;
      }

      if (
        selectedAmenities.length > 0 &&
        !selectedAmenities.every((amenity) =>
          facility.amenities.some(
            (item) => item.toLowerCase() === amenity.toLowerCase(),
          ),
        )
      ) {
        return false;
      }

      return true;
    });
  }, [
    rankedFacilities,
    restrictMatches,
    search,
    sport,
    division,
    district,
    activeArea,
    groundType,
    facilityType,
    priceMin,
    priceMax,
    minRating,
    selectedAmenities,
  ]);

  // Keep map markers synchronized with the filtered facility list.
  const visibleMarkers = React.useMemo(
    () =>
      filteredFacilities.flatMap((facility) => {
        const marker = markers.find(
          (item) => item.id === facility.facilityId,
        );
        if (marker) return [marker];
        return isValidCoordinates(facility.verifiedCoordinates) ? [{id:facility.facilityId,title:facility.name,subtitle:facility.displayAddress,coordinates:facility.verifiedCoordinates,facilityType:facility.verifiedType}] : [];
      }),
    [filteredFacilities, markers],
  );

  const selectedFacility = filteredFacilities.find(facility => facility.facilityId === selectedMarkerId);
  const selectedPoint = visibleMarkers.find(marker => marker.id === selectedMarkerId)?.coordinates;

  React.useEffect(() => {
    return () => {
      navigationSessionRef.current += 1;
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, []);

  function toggleAmenity(amenity: string) {
    setSelectedAmenities((current) =>
      current.includes(amenity)
        ? current.filter((item) => item !== amenity)
        : [...current, amenity],
    );
  }

  function resetFilters() {
    setSearch("");
    setSport("");
    setDivision("");
    setDistrict("");
    setAreaQuery("");
    setGroundType("");
    setFacilityType("");
    setPriceText("");
    setPriceEdited(true);
    setMinRating("");
    setSelectedAmenities([]);
    setSelectedMarkerId(null);
    setRoute(null);
    setDirectionsError(null);
  }

  function stopGpsWatcher() {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }

  function toMapRoute(
    routeData: NonNullable<RouteApiResponse["routes"]>[number],
  ): MapRoute {
    return {
      coordinates: routeData.geometry.coordinates.map(
        ([longitude, latitude]) => ({
          lat: latitude,
          lng: longitude,
        }),
      ),
      distanceMeters: routeData.distance,
      durationSeconds: routeData.duration,
    };
  }

  async function fetchRoute(
    origin: MapCoordinates,
    destination: MapCoordinates,
    signal?: AbortSignal,
  ): Promise<MapRoute> {
    const response = await fetch("/api/maps/routes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ origin, destination }),
      signal,
    });

    if (!response.ok) {
      throw new Error("Routing service request failed");
    }

    const data: RouteApiResponse = await response.json();
    if (data.route) {
      return data.route;
    }

    const bestRoute = data.routes?.[0];
    if (data.code === "Ok" && bestRoute) {
      return toMapRoute(bestRoute);
    }

    throw new Error("No route found");
  }

  function calculateDistance(
    first: MapCoordinates,
    second: MapCoordinates,
  ): number {
    const earthRadius = 6371000;
    const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
    const latitudeDifference = toRadians(second.lat - first.lat);
    const longitudeDifference = toRadians(second.lng - first.lng);
    const firstLatitude = toRadians(first.lat);
    const secondLatitude = toRadians(second.lat);

    const a =
      Math.sin(latitudeDifference / 2) ** 2 +
      Math.cos(firstLatitude) *
        Math.cos(secondLatitude) *
        Math.sin(longitudeDifference / 2) ** 2;

    return earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function calculateDistanceFromRoute(
    location: MapCoordinates,
    routeCoordinates: MapCoordinates[],
  ): number {
    if (routeCoordinates.length < 2) {
      return Number.POSITIVE_INFINITY;
    }

    const earthRadius = 6371000;
    const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
    const latitudeReference = toRadians(location.lat);

    const project = (point: MapCoordinates) => ({
      x:
        earthRadius *
        toRadians(point.lng - location.lng) *
        Math.cos(latitudeReference),
      y: earthRadius * toRadians(point.lat - location.lat),
    });

    let minimumDistance = Number.POSITIVE_INFINITY;

    for (let index = 0; index < routeCoordinates.length - 1; index++) {
      const start = project(routeCoordinates[index]);
      const end = project(routeCoordinates[index + 1]);
      const segmentX = end.x - start.x;
      const segmentY = end.y - start.y;
      const segmentLengthSquared = segmentX * segmentX + segmentY * segmentY;

      const projection =
        segmentLengthSquared === 0
          ? 0
          : Math.max(
              0,
              Math.min(
                1,
                -(start.x * segmentX + start.y * segmentY) /
                  segmentLengthSquared,
              ),
            );

      const closestX = start.x + projection * segmentX;
      const closestY = start.y + projection * segmentY;
      const distance = Math.sqrt(closestX * closestX + closestY * closestY);
      minimumDistance = Math.min(minimumDistance, distance);
    }

    return minimumDistance;
  }

  async function handleDirections(facilityId: string) {
    const destination = markers.find((marker) => marker.id === facilityId);

    if (!destination || !isValidCoordinates(destination.coordinates)) {
      setDirectionsError(
        isBangla
          ? "এই ফ্যাসিলিটির সঠিক অবস্থান পাওয়া যায়নি।"
          : "A valid location is not available for this facility.",
      );
      return;
    }

    if (!navigator.geolocation) {
      setDirectionsError(
        isBangla
          ? "আপনার ব্রাউজারে Location সেবা সমর্থিত নয়।"
          : "Geolocation is not supported by your browser.",
      );
      return;
    }

    setIsRouting(true);
    setDirectionsError(null);
    setRoute(null);
    setSelectedMarkerId(facilityId);
    setViewMode("map");

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const origin = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };

          const calculatedRoute = await fetchRoute(
            origin,
            destination.coordinates,
          );
          setRoute(calculatedRoute);
        } catch {
          setDirectionsError(
            isBangla
              ? "রুট পাওয়া যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।"
              : "Could not calculate a route. Please try again later.",
          );
        } finally {
          setIsRouting(false);
        }
      },
      (error) => {
        const message =
          error.code === 1
            ? isBangla
              ? "Directions পেতে Location permission Allow করুন।"
              : "Allow location permission to get directions."
            : isBangla
              ? "আপনার বর্তমান অবস্থান পাওয়া যায়নি। আবার চেষ্টা করুন।"
              : "Could not get your current location. Please try again.";
        setDirectionsError(message);
        setIsRouting(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  async function recalculateLiveRoute(
    currentLocation: MapCoordinates,
    sessionId: number,
  ) {
    const destination = liveDestinationRef.current;

    if (
      !destination ||
      rerouteRequestRef.current ||
      sessionId !== navigationSessionRef.current
    ) {
      return;
    }

    rerouteRequestRef.current = true;
    lastRerouteAttemptTimeRef.current = Date.now();
    setIsLiveRerouting(true);

    try {
      const updatedRoute = await fetchRoute(currentLocation, destination);
      if (sessionId !== navigationSessionRef.current) return;

      setRoute(updatedRoute);
      lastRoutedLocationRef.current = currentLocation;
      lastRerouteTimeRef.current = Date.now();
      offRouteReadingsRef.current = 0;
      setIsOffRoute(false);
      setLiveNavigationError(null);
    } catch {
      if (sessionId === navigationSessionRef.current) {
        setLiveNavigationError(
          isBangla
            ? "রুট আপডেট করা যায়নি। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।"
            : "Could not update the route. Check your connection and try again.",
        );
      }
    } finally {
      rerouteRequestRef.current = false;
      if (sessionId === navigationSessionRef.current) {
        setIsLiveRerouting(false);
      }
    }
  }

  function startLiveNavigation() {
    const destinationMarker = markers.find(
      (marker) => marker.id === selectedMarkerId,
    );

    if (
      !destinationMarker ||
      !isValidCoordinates(destinationMarker.coordinates)
    ) {
      setLiveNavigationError(
        isBangla
          ? "গন্তব্যের সঠিক অবস্থান পাওয়া যায়নি।"
          : "The destination location is unavailable.",
      );
      return;
    }

    if (!navigator.geolocation) {
      setLiveNavigationError(
        isBangla
          ? "আপনার ব্রাউজারে GPS সমর্থিত নয়।"
          : "GPS is not supported by your browser.",
      );
      return;
    }

    if (watchIdRef.current !== null) {
      stopGpsWatcher();
    }

    const sessionId = navigationSessionRef.current + 1;
    navigationSessionRef.current = sessionId;

    previousRouteRef.current = route;
    previousUserLocationRef.current = userLocation;

    liveDestinationRef.current = destinationMarker.coordinates;
    lastRoutedLocationRef.current = null;
    lastRerouteTimeRef.current = 0;
    lastRerouteAttemptTimeRef.current = 0;
    rerouteRequestRef.current = false;
    offRouteReadingsRef.current = 0;
    setIsOffRoute(false);
    setIsLiveNavigation(true);
    setLiveNavigationError(null);
    setIsLiveRerouting(false);
    setViewMode("map");

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        if (sessionId !== navigationSessionRef.current) return;

        const currentLocation: MapCoordinates = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setUserLocation(currentLocation);

        if (position.coords.accuracy > MAX_GPS_ACCURACY_METERS) return;

        const activeRoute = routeRef.current;
        if (activeRoute) {
          const distanceFromRoute = calculateDistanceFromRoute(
            currentLocation,
            activeRoute.coordinates,
          );
          if (distanceFromRoute > OFF_ROUTE_THRESHOLD_METERS) {
            offRouteReadingsRef.current += 1;
          } else {
            offRouteReadingsRef.current = 0;
          }
        }

        const isConfirmedOffRoute =
          offRouteReadingsRef.current >= OFF_ROUTE_REQUIRED_READINGS;
        setIsOffRoute(isConfirmedOffRoute);

        const lastLocation = lastRoutedLocationRef.current;
        const movedDistance = lastLocation
          ? calculateDistance(lastLocation, currentLocation)
          : Number.POSITIVE_INFINITY;
        const elapsedTime = Date.now() - lastRerouteAttemptTimeRef.current;
        const cooldownCompleted = elapsedTime >= LIVE_ROUTE_MIN_INTERVAL_MS;

        const shouldRecalculateForMovement =
          cooldownCompleted &&
          (!lastLocation || movedDistance >= LIVE_ROUTE_MIN_MOVEMENT_METERS);
        const shouldRecalculateForOffRoute =
          isConfirmedOffRoute && cooldownCompleted;

        if (shouldRecalculateForMovement || shouldRecalculateForOffRoute) {
          void recalculateLiveRoute(currentLocation, sessionId);
        }
      },
      (error) => {
        if (sessionId !== navigationSessionRef.current) return;
        const message =
          error.code === 1
            ? isBangla
              ? "Live Navigation চালাতে Location permission Allow করুন।"
              : "Allow location permission to use Live Navigation."
            : error.code === 3
              ? isBangla
                ? "GPS অবস্থান পেতে সময় লাগছে। আবার চেষ্টা করুন।"
                : "GPS location timed out. Please try again."
              : isBangla
                ? "আপনার বর্তমান অবস্থান পাওয়া যাচ্ছে না।"
                : "Your current location is unavailable.";
        setLiveNavigationError(message);
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 },
    );
  }

  function stopLiveNavigation() {
    navigationSessionRef.current += 1;
    stopGpsWatcher();
    rerouteRequestRef.current = false;
    liveDestinationRef.current = null;
    lastRoutedLocationRef.current = null;
    lastRerouteTimeRef.current = 0;
    lastRerouteAttemptTimeRef.current = 0;
    offRouteReadingsRef.current = 0;
    setIsOffRoute(false);
    setIsLiveNavigation(false);
    setIsLiveRerouting(false);
    setLiveNavigationError(null);
    setRoute(previousRouteRef.current);
    setUserLocation(previousUserLocationRef.current);
    previousRouteRef.current = null;
    previousUserLocationRef.current = null;
  }

  function formatDistance(distanceMeters: number) {
    return distanceMeters >= 1000
      ? `${(distanceMeters / 1000).toFixed(1)} km`
      : `${Math.round(distanceMeters)} m`;
  }

  function formatDuration(durationSeconds: number) {
    const totalMinutes = Math.round(durationSeconds / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours > 0) {
      return isBangla
        ? `${hours} ঘণ্টা ${minutes} মিনিট`
        : `${hours} hr ${minutes} min`;
    }
    return isBangla ? `${totalMinutes} মিনিট` : `${totalMinutes} min`;
  }

  function formatPrice(price: number | null) {
    if (price === null) {
      return msg.results.price_unavailable;
    }
    return formatBdtFromPaisa(price, locale);
  }

  const mapLabels = {
    regionLabel: isBangla ? "বাংলাদেশ" : "Bangladesh",
    loading: isBangla ? "ম্যাপ লোড হচ্ছে" : "Loading map",
    unavailable: isBangla
      ? "ম্যাপ বর্তমানে পাওয়া যাচ্ছে না"
      : "Map is currently unavailable",
    error: isBangla ? "ম্যাপ লোড করা যায়নি" : "Could not load map",
    retry: isBangla ? "আবার চেষ্টা করুন" : "Try again",
    coordinatesLabel: isBangla ? "অবস্থান" : "Location",
    emptyMarkers: isBangla
      ? "কোনো ফ্যাসিলিটির অবস্থান পাওয়া যায়নি"
      : "No facility locations available",
  };

  return (
    <section className="space-y-6">
      {pendingPreviewsUnavailable && <p role="status" className="rounded-lg border border-status-warning-border bg-status-warning-bg p-4 text-sm text-status-warning-text">{msg.pending.unavailable}</p>}


      {/* Search */}
      <div className="rounded-md border border-border-subtle bg-bg-surface p-4">
        <label
          htmlFor="facility-search"
          className="mb-2 block text-sm font-medium text-text-primary"
        >
          {msg.filter.search_label}
        </label>

        <input
          id="facility-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={msg.filter.search_placeholder}
          className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-4 py-2 text-sm outline-none focus:border-brand-primary"
        />
      </div>

      {/* Filters */}
      <DiscoverFilterPanel labels={msg.filter} onReset={resetFilters}>
        <p className="mb-3 text-sm text-text-secondary">{msg.ranking.explanation}</p>
        <label className="mb-4 flex min-h-11 items-center gap-3 text-sm text-text-primary">
          <input type="checkbox" checked={restrictMatches} onChange={(event) => setRestrictMatches(event.target.checked)} />
          {msg.ranking.restrict}
        </label>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FilterSelect
            id="discover-sport"
            label={msg.filter.sport}
            value={sport}
            onChange={setSport}
            options={FACILITY_DISCOVERY_SPORTS.map((s) => ({
              value: s,
              label: msg.sports[s],
            }))}
            placeholder={msg.filter.all_sports}
          />

          <FilterSelect
            id="discover-division"
            label={msg.filter.division}
            value={selectedDivision?.en ?? ""}
            onChange={(value) => {
              setDivision(value);
              setDistrict("");
              setAreaQuery("");
            }}
            options={divisions}
            placeholder={msg.filter.all_divisions}
          />

          <FilterSelect
            id="discover-district"
            label={msg.filter.district}
            value={selectedDistrict?.en ?? ""}
            onChange={(value) => { setDistrict(value); setAreaQuery(""); }}
            options={districts}
            placeholder={msg.filter.all_districts}
          />

          <FilterSelect
            id="discover-area"
            label={msg.filter.area}
            value={activeArea}
            onChange={setAreaQuery}
            disabled={areaOptions.length === 0}
            options={areaOptions}
            placeholder={!selectedDistrict ? msg.filter.select_district : !areaOptions.length
              ? msg.filter.no_verified_areas : msg.filter.all_areas}
          />

          <FilterSelect
            id="discover-ground-type"
            label={msg.filter.ground_type}
            value={groundType}
            onChange={setGroundType}
            options={[
              { value: "indoor_turf", label: msg.types.indoor_turf },
              { value: "outdoor_turf", label: msg.types.outdoor_turf },
            ]}
            placeholder={msg.filter.all_ground_types}
          />

          <div>
            <label htmlFor="discover-price" className="mb-2 block text-sm font-medium text-text-primary">
              {msg.filter.price_range}
            </label>
            <input
              id="discover-price"
              type="text"
              value={priceText}
              onChange={(event) => { setPriceEdited(true); setPriceText(event.target.value); }}
              aria-invalid={priceRange.kind === "invalid"}
              aria-describedby="discover-price-hint"
              placeholder={msg.filter.price_example}
              className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
            />
            <p id="discover-price-hint" aria-live="polite" className="mt-1 text-xs text-text-secondary">
              {priceRange.kind === "invalid" ? msg.filter.price_invalid : msg.filter.price_hint}
            </p>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label
                htmlFor="rating-filter"
                className="text-sm font-medium text-text-primary"
              >
                {msg.filter.rating}
              </label>

              <span className="text-sm font-semibold text-brand-primary tabular-nums">
                {minRating === ""
                  ? msg.filter.any_rating
                  : `${Number(minRating).toFixed(1)}+ ★`}
              </span>
            </div>

            <input
              id="rating-filter"
              type="range"
              min="0"
              max="5"
              step="0.5"
              value={minRating === "" ? 0 : Number(minRating)}
              onChange={(event) =>
                setMinRating(
                  event.target.value === "0" ? "" : event.target.value,
                )
              }
              className="w-full cursor-pointer accent-[#174C3C]"
            />

            <div className="flex justify-between text-xs text-text-secondary">
              <span>0 ★</span>
              <span>2.5 ★</span>
              <span>5 ★</span>
            </div>
          </div>
        </div>

        {amenities.length > 0 && (
          <div className="mt-5">
            <p className="mb-3 text-sm font-medium text-text-primary">
              {msg.filter.amenities}
            </p>

            <div className="flex flex-wrap gap-2">
              {amenities.map((amenity) => {
                const selected = selectedAmenities.includes(amenity);

                return (
                  <button
                    key={amenity}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleAmenity(amenity)}
                    className={`min-h-[36px] rounded-full border px-3 py-1 text-sm transition ${
                      selected
                        ? "border-brand-primary bg-brand-primary text-white"
                        : "border-border-strong bg-bg-surface text-text-primary hover:border-brand-primary"
                    }`}
                  >
                    {amenity}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </DiscoverFilterPanel>

      {/* Results heading and mobile view toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-text-primary">
            {msg.results.heading}
          </h2>

          {hasActiveFilters && (
          <p role="status" className="mt-1 text-sm text-text-secondary">
            {isBangla
              ? `${filteredFacilities.length}টি ফ্যাসিলিটি পাওয়া গেছে`
              : `${filteredFacilities.length} ${
                  filteredFacilities.length === 1
                    ? "facility found"
                    : "facilities found"
                }`}
          </p>
          )}
        </div>

        <div
          className="flex rounded-md border border-border-subtle bg-bg-surface p-1 lg:hidden"
          role="group"
          aria-label={isBangla ? "ভিউ নির্বাচন" : "Choose view"}
        >
          <button
            type="button"
            onClick={() => setViewMode("list")}
            aria-pressed={viewMode === "list"}
            className={`min-h-[36px] rounded-sm px-4 py-1.5 text-sm font-medium ${
              viewMode === "list"
                ? "bg-brand-primary text-white"
                : "text-text-primary"
            }`}
          >
            {msg.results.view_list}
          </button>

          <button
            type="button"
            onClick={() => setViewMode("map")}
            aria-pressed={viewMode === "map"}
            className={`min-h-[36px] rounded-sm px-4 py-1.5 text-sm font-medium ${
              viewMode === "map"
                ? "bg-brand-primary text-white"
                : "text-text-primary"
            }`}
          >
            {msg.results.view_map}
          </button>
        </div>
      </div>

      {facilities.length > 0 && (
        <FacilityComparison
          facilities={comparedFacilities}
          locale={locale}
          messages={msg}
          isDemo={useFixtureStore}
          onRemove={toggleComparison}
          onClear={() => setComparisonIds([])}
        />
      )}

      {/* Desktop: List + Map | Mobile: Toggle */}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div
          className={`space-y-4 ${
            viewMode === "map" ? "hidden lg:block" : ""
          }`}
        >
          {filteredFacilities.length === 0 ? (
            <div className="rounded-md border border-border-subtle bg-bg-surface p-10 text-center">
              <h3 className="text-base font-semibold text-text-primary">
                {msg.empty.title}
              </h3>
              <p className="mt-2 text-sm text-text-secondary">
                {msg.empty.message}
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 inline-flex min-h-[44px] items-center rounded-sm bg-brand-primary px-5 text-sm font-medium text-white hover:bg-brand-primary-hover"
              >
                {msg.filter.clear_all}
              </button>
            </div>
          ) : (
            filteredFacilities.map((facility) => {
              const marker = visibleMarkers.find((item) => item.id === facility.facilityId);
              const isCompared = comparedIds.includes(facility.facilityId);
              const directionsHref = marker ? googleDirectionsHref(marker.coordinates) : null;
              return (
              <article
                key={facility.facilityId}
                className={`overflow-hidden rounded-md border bg-bg-surface transition ${
                  selectedMarkerId === facility.facilityId
                    ? "border-brand-primary ring-1 ring-brand-primary"
                    : "border-border-subtle"
                }`}
              >
                <div className="flex flex-col sm:flex-row">
                  <div className="flex h-36 w-full shrink-0 items-center justify-center bg-[#1D2D27] px-4 text-center text-xs font-semibold text-[#D2DCD6] sm:h-auto sm:w-40">
                    {facility.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={facility.imageUrl}
                        alt={facility.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span>{msg.results.no_image}</span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        {facility.verificationStatus === "pending_verification" && <span className="rounded-full bg-status-warning-bg px-3 py-1 text-sm font-semibold text-status-warning-text">{msg.pending.badge}</span>}
                        <span className="rounded-xs bg-brand-primary-subtle px-2 py-0.5 text-xs font-medium text-brand-primary">
                          {msg.types[facility.verifiedType]}
                        </span>
                        {facility.groundType && (
                          <span className="rounded-xs bg-bg-surface-muted px-2 py-0.5 text-xs font-medium text-text-secondary">
                            {msg.types[facility.groundType]}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-2 text-base font-semibold text-text-primary">
                        <Link href={`/${locale}/facilities/${encodeURIComponent(facility.slug)}`} className="hover:underline">{facility.name}</Link>
                      </h3>
                      <p className="mt-1 text-sm font-medium text-brand-primary">
                        {msg.ranking.position} {ranksById.get(facility.facilityId)?.rank}
                        {Boolean(ranksById.get(facility.facilityId)?.total) && ` · ${ranksById.get(facility.facilityId)?.matched}/${ranksById.get(facility.facilityId)?.total} ${msg.ranking.matches}`}
                      </p>

                      <p className="mt-1 text-sm text-text-secondary">
                        {facility.area}, {facility.district}, {facility.division}
                      </p>

                      <p className="mt-2 text-xs font-medium text-text-secondary">
                        {facility.sports.join(" · ")}
                      </p>

                      {facility.amenities.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {facility.amenities.slice(0, 3).map((amenity) => (
                            <span
                              key={amenity}
                              className="rounded-xs bg-bg-surface-muted px-2 py-0.5 text-xs text-text-secondary"
                            >
                              {amenity}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3">
                      <span className="font-semibold text-brand-primary tabular-nums">
                        {formatPrice(facility.priceFrom)}
                      </span>

                      <span className="text-sm text-text-secondary tabular-nums">
                        {facility.ratingAvg !== null
                          ? `★ ${facility.ratingAvg.toFixed(1)}`
                          : msg.results.not_rated}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link
                        href={`/${locale}/facilities/${encodeURIComponent(facility.slug)}`}
                        className="inline-flex min-h-[40px] items-center justify-center rounded-sm bg-brand-primary px-2.5 text-center text-xs font-semibold text-white no-underline transition hover:bg-brand-primary-hover sm:text-sm"
                      >
                        {msg.results.view_details}
                      </Link>
                      {facility.verificationStatus === "pending_verification" && <p className="w-full text-sm text-text-secondary">{msg.pending.booking_reason}</p>}

                      <button
                        type="button"
                        aria-pressed={selectedMarkerId === facility.facilityId}
                        onClick={() => {
                          stopLiveNavigation();
                          setRoute(null);
                          setDirectionsError(null);
                          setSelectedMarkerId(facility.facilityId);
                          setViewMode("map");
                        }}
                        className="min-h-[40px] rounded-sm border border-brand-primary px-2.5 text-xs font-medium text-brand-primary transition hover:bg-brand-primary-subtle sm:text-sm"
                      >
                        {msg.results.show_on_map}
                      </button>

                      {directionsHref && (
                        <a
                          href={directionsHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[40px] items-center justify-center rounded-sm border border-border-strong px-2.5 text-center text-xs font-medium text-text-primary"
                        >
                          {msg.results.directions}
                        </a>
                      )}
                      {!directionsHref && <button type="button" onClick={() => {stopLiveNavigation();setRoute(null);setSelectedMarkerId(facility.facilityId);setViewMode("map");setDirectionsError(isBangla ? "যাচাইকৃত স্থানাঙ্ক নেই, তাই দিকনির্দেশ পাওয়া যাচ্ছে না।" : "Directions unavailable: verified coordinates have not been recorded.");}} className="min-h-11 rounded-sm border border-border-strong px-3 text-sm">{msg.results.directions}</button>}

                      <label className="inline-flex min-h-[44px] items-center gap-2 rounded-sm border border-border-strong px-2.5 text-xs font-medium text-text-primary has-disabled:opacity-60 sm:text-sm">
                        <input
                          type="checkbox"
                          aria-label={`${msg.comparison.select} ${facility.name}`}
                          checked={isCompared}
                          disabled={comparisonFull && !isCompared}
                          onChange={() => toggleComparison(facility.facilityId)}
                          className="size-4 accent-brand-primary"
                        />
                        {msg.comparison.select}
                      </label>
                    </div>
                  </div>
                </div>
              </article>
              );
            })
          )}
        </div>

        <div
          className={`lg:sticky lg:top-20 ${
            viewMode === "list" ? "hidden lg:block" : ""
          }`}
        >
          <div className="overflow-hidden rounded-md border border-border-subtle bg-bg-surface">
            <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
              <h3 className="font-semibold text-text-primary">
                {isLiveNavigation
                  ? "Live Navigation"
                  : msg.results.map_heading}
              </h3>

              {selectedMarkerId && visibleMarkers.some((marker) => marker.id === selectedMarkerId) && !isLiveNavigation && (
                <button
                  type="button"
                  disabled={isRouting}
                  onClick={() => void handleDirections(selectedMarkerId)}
                  className="min-h-[40px] rounded-sm border border-border-strong px-3 text-xs font-semibold text-brand-primary"
                >
                  {isRouting ? msg.results.finding_route : msg.results.calculate_route}
                </button>
              )}

              {isLiveNavigation && (
                <button
                  type="button"
                  onClick={stopLiveNavigation}
                  aria-label={
                    isBangla
                      ? "Live Navigation বন্ধ করুন"
                      : "Stop Live Navigation"
                  }
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-border-subtle bg-bg-surface text-lg font-semibold text-text-primary"
                >
                  ×
                </button>
              )}
            </div>

            <div className="relative min-h-[320px] p-3">
              {selectedFacility && <div className="mb-3 space-y-2" aria-live="polite"><h4 className="font-semibold">{selectedFacility.name}</h4><p>{selectedFacility.displayAddress || [selectedFacility.area,selectedFacility.district,selectedFacility.division].join(", ")}</p>{!selectedPoint && <p role="status">{isBangla ? "যাচাইকৃত স্থানাঙ্ক নেই। এই স্থাপনার জন্য কোনো মানচিত্র পিন দেখানো হয়নি।" : "Verified coordinates unavailable. No map pin is shown for this facility."}</p>}</div>}
              {mapPinsUnavailable && <p role="alert" className="mb-2 text-sm text-text-secondary">{msg.map_pins_unavailable}</p>}
              <FacilityMap
                markers={visibleMarkers}
                center={selectedPoint ?? DEFAULT_DHAKA_CENTER}
                zoom={selectedPoint ? 16 : 12}
                selectedMarkerId={selectedMarkerId}
                onMarkerSelect={(marker) => setSelectedMarkerId(marker.id)}
                route={route}
                userLocation={userLocation}
                labels={mapLabels}
              />

              {isLiveNavigation && (
                <div className="pointer-events-none absolute left-5 top-5 z-[500] rounded-sm border border-border-subtle bg-bg-surface/95 px-3 py-1.5 shadow-sm">
                  <span className="text-xs font-semibold text-brand-primary">
                    {isBangla ? "GPS চালু" : "GPS active"}
                  </span>
                </div>
              )}
            </div>

            {(isRouting ||
              directionsError ||
              route ||
              isLiveNavigation ||
              liveNavigationError) && (
              <div
                className="border-t border-border-subtle p-4"
                aria-live="polite"
              >
                {isRouting && (
                  <p className="text-sm text-text-secondary">
                    {isBangla
                      ? "আপনার অবস্থান ও রুট খোঁজা হচ্ছে..."
                      : "Getting your location and calculating the route..."}
                  </p>
                )}

                {directionsError && (
                  <p className="text-sm text-status-error-text">
                    {directionsError}
                  </p>
                )}

                {liveNavigationError && (
                  <p className="mb-3 text-sm text-status-error-text">
                    {liveNavigationError}
                  </p>
                )}

                {isLiveNavigation && isOffRoute && (
                  <div
                    role="alert"
                    className="mb-3 rounded-sm border border-status-warning-border bg-status-warning-bg px-3 py-2 text-sm text-status-warning-text"
                  >
                    <p className="font-semibold">
                      {isBangla
                        ? "আপনি নির্ধারিত রুট থেকে সরে গেছেন।"
                        : "You are off route."}
                    </p>
                    <p className="mt-1 text-xs">
                      {isLiveRerouting
                        ? isBangla
                          ? "নতুন রুট খোঁজা হচ্ছে..."
                          : "Recalculating your route..."
                        : isBangla
                          ? "আপনার অবস্থান অনুযায়ী রুট আপডেট করা হবে।"
                          : "Your route will be updated based on your location."}
                    </p>
                  </div>
                )}

                {route && (
                  <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-text-primary">
                    <span>
                      <strong>{isBangla ? "দূরত্ব:" : "Distance:"}</strong>{" "}
                      {formatDistance(route.distanceMeters)}
                    </span>
                    <span>
                      <strong>
                        {isBangla ? "আনুমানিক সময়:" : "Estimated time:"}
                      </strong>{" "}
                      {formatDuration(route.durationSeconds)}
                    </span>
                  </div>
                )}

                {route && !isLiveNavigation && !isRouting && (
                  <button
                    type="button"
                    onClick={startLiveNavigation}
                    className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center rounded-sm bg-brand-primary px-4 text-sm font-semibold text-white hover:bg-brand-primary-hover"
                  >
                    {isBangla ? "Live Route শুরু করুন" : "Start Live Route"}
                  </button>
                )}

                {isLiveNavigation && (
                  <button
                    type="button"
                    onClick={stopLiveNavigation}
                    className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center rounded-sm border border-border-strong bg-bg-surface px-4 text-sm font-semibold text-text-primary hover:bg-bg-surface-muted"
                  >
                    {isBangla
                      ? "Live Navigation বন্ধ করুন"
                      : "Stop Live Navigation"}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

interface FilterSelectProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder: string;
  disabled?: boolean;
}

function FilterSelect({
  id,
  label,
  value,
  onChange,
  options,
  placeholder,
  disabled,
}: FilterSelectProps) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-medium text-text-primary"
      >
        {label}
      </label>

      <select
        id={id}
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm outline-none focus:border-brand-primary"
      >
        <option value="">{placeholder}</option>

        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
