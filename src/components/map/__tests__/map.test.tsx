import { fireEvent, render, screen } from "@testing-library/react";
import L from "leaflet";
import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_DHAKA_CENTER,
  FacilityMap,
  isValidCoordinates,
  OSM_REQUIRED_ATTRIBUTION,
  type MapLabels,
  type MapMarker,
} from "@/components/map";
import { LeafletMapAdapter } from "@/components/map/LeafletMapAdapter";
import { mockFacilityService } from "@/lib/data/services";

const TEST_LABELS: MapLabels = {
  regionLabel: "Facility locations map",
  loading: "Loading map…",
  unavailable: "Interactive map tiles are not configured; showing facility list.",
  error: "Could not load map tiles.",
  retry: "Retry",
  coordinatesLabel: "Coordinates",
  emptyMarkers: "No facility locations to display.",
};

const SAMPLE_MARKERS: MapMarker[] = [
  {
    id: "mock-fac-1",
    title: "Mock Turf Arena Alpha",
    subtitle: "Dhanmondi, Dhaka",
    coordinates: { lat: 23.7461, lng: 90.3742 },
    facilityType: "commercial_turf",
  },
];

describe("M5 Map Abstraction & Fallback States", () => {
  it("renders accessible fallback with markers and OSM attribution when no tileUrl is configured", () => {
    const onSelect = vi.fn();
    render(
      <FacilityMap
        markers={SAMPLE_MARKERS}
        selectedMarkerId="mock-fac-1"
        onMarkerSelect={onSelect}
        labels={TEST_LABELS}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent(TEST_LABELS.unavailable);
    expect(screen.getByText(OSM_REQUIRED_ATTRIBUTION)).toBeInTheDocument();

    const markerBtn = screen.getByRole("button", {
      name: /Mock Turf Arena Alpha/,
    });
    expect(markerBtn).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(markerBtn);
    expect(onSelect).toHaveBeenCalledWith(SAMPLE_MARKERS[0]);
  });

  it("renders loading and error states cleanly", () => {
    const { rerender } = render(
      <FacilityMap markers={SAMPLE_MARKERS} isLoading labels={TEST_LABELS} />,
    );
    expect(screen.getByLabelText(TEST_LABELS.loading)).toHaveAttribute(
      "aria-busy",
      "true",
    );

    rerender(
      <FacilityMap markers={SAMPLE_MARKERS} hasError labels={TEST_LABELS} />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(TEST_LABELS.error);
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("filters out invalid or out-of-range coordinates safely", () => {
    expect(isValidCoordinates({ lat: 23.8, lng: 90.4 })).toBe(true);
    expect(isValidCoordinates({ lat: Number.NaN, lng: 90.4 })).toBe(false);
    expect(isValidCoordinates({ lat: 95, lng: 90.4 })).toBe(false);

    const invalidMarker: MapMarker = {
      id: "invalid-1",
      title: "Broken Facility",
      coordinates: { lat: Number.NaN, lng: 200 },
      facilityType: "other",
    };

    render(
      <FacilityMap
        markers={[invalidMarker, ...SAMPLE_MARKERS]}
        labels={TEST_LABELS}
      />,
    );

    expect(screen.queryByText("Broken Facility")).not.toBeInTheDocument();
    expect(screen.getByText("Mock Turf Arena Alpha")).toBeInTheDocument();
  });

  it("passes OSM attribution to Leaflet tileLayer, handles tileerror, and cleans up on unmount", () => {
    const tileHandlers: Record<string, () => void> = {};
    const mockTileLayer = {
      on: vi.fn((event: string, cb: () => void) => {
        tileHandlers[event] = cb;
      }),
      off: vi.fn(),
      addTo: vi.fn(),
    };
    const mockLayerGroup = {
      addTo: vi.fn(),
      clearLayers: vi.fn(),
      remove: vi.fn(),
    };
    mockLayerGroup.addTo.mockReturnValue(mockLayerGroup);

    const mockMapInstance = {
      setView: vi.fn(),
      remove: vi.fn(),
    };
    mockMapInstance.setView.mockReturnValue(mockMapInstance);

    const mapSpy = vi
      .spyOn(L, "map")
      .mockReturnValue(mockMapInstance as unknown as L.Map);
    const tileSpy = vi
      .spyOn(L, "tileLayer")
      .mockReturnValue(mockTileLayer as unknown as L.TileLayer);
    const groupSpy = vi
      .spyOn(L, "layerGroup")
      .mockReturnValue(mockLayerGroup as unknown as L.LayerGroup);
    const circleSpy = vi.spyOn(L, "circleMarker").mockReturnValue({
      on: vi.fn(),
      bindTooltip: vi.fn(),
      addTo: vi.fn(),
    } as unknown as L.CircleMarker);

    const onTileError = vi.fn();
    const { unmount } = render(
      <LeafletMapAdapter
        markers={SAMPLE_MARKERS}
        center={{ lat: Number.NaN, lng: 90.4 }} // should fall back to Dhaka
        tileUrl="https://example.invalid/tiles/{z}/{x}/{y}.png"
        regionLabel={TEST_LABELS.regionLabel}
        onTileError={onTileError}
      />,
    );

    expect(mockMapInstance.setView).toHaveBeenCalledWith(
      [DEFAULT_DHAKA_CENTER.lat, DEFAULT_DHAKA_CENTER.lng],
      12,
    );
    expect(tileSpy).toHaveBeenCalledWith(
      "https://example.invalid/tiles/{z}/{x}/{y}.png",
      { attribution: OSM_REQUIRED_ATTRIBUTION },
    );

    // Simulate tile loading failure
    tileHandlers.tileerror?.();
    expect(onTileError).toHaveBeenCalledTimes(1);

    // Unmount verifies listener & map cleanup
    unmount();
    expect(mockTileLayer.off).toHaveBeenCalledWith(
      "tileerror",
      expect.any(Function),
    );
    expect(mockLayerGroup.clearLayers).toHaveBeenCalled();
    expect(mockLayerGroup.remove).toHaveBeenCalled();
    expect(mockMapInstance.remove).toHaveBeenCalled();

    mapSpy.mockRestore();
    tileSpy.mockRestore();
    groupSpy.mockRestore();
    circleSpy.mockRestore();
  });

  it("does not recreate the Leaflet map when inline onTileError identity changes on rerender", () => {
    const tileHandlers: Record<string, () => void> = {};
    const mockTileLayer = {
      on: vi.fn((event: string, cb: () => void) => {
        tileHandlers[event] = cb;
      }),
      off: vi.fn(),
      addTo: vi.fn(),
    };
    const mockLayerGroup = {
      addTo: vi.fn(),
      clearLayers: vi.fn(),
      remove: vi.fn(),
    };
    mockLayerGroup.addTo.mockReturnValue(mockLayerGroup);
    const mockMapInstance = {
      setView: vi.fn(),
      remove: vi.fn(),
    };
    mockMapInstance.setView.mockReturnValue(mockMapInstance);

    const mapSpy = vi
      .spyOn(L, "map")
      .mockReturnValue(mockMapInstance as unknown as L.Map);
    const tileSpy = vi
      .spyOn(L, "tileLayer")
      .mockReturnValue(mockTileLayer as unknown as L.TileLayer);
    const groupSpy = vi
      .spyOn(L, "layerGroup")
      .mockReturnValue(mockLayerGroup as unknown as L.LayerGroup);
    const circleSpy = vi.spyOn(L, "circleMarker").mockReturnValue({
      on: vi.fn(),
      bindTooltip: vi.fn(),
      addTo: vi.fn(),
    } as unknown as L.CircleMarker);

    const firstOnTileError = vi.fn();
    const secondOnTileError = vi.fn();

    const { rerender, unmount } = render(
      <LeafletMapAdapter
        markers={SAMPLE_MARKERS}
        tileUrl="https://example.invalid/tiles/{z}/{x}/{y}.png"
        regionLabel={TEST_LABELS.regionLabel}
        onTileError={firstOnTileError}
      />,
    );

    rerender(
      <LeafletMapAdapter
        markers={SAMPLE_MARKERS}
        selectedMarkerId="mock-fac-1"
        tileUrl="https://example.invalid/tiles/{z}/{x}/{y}.png"
        regionLabel={TEST_LABELS.regionLabel}
        onTileError={secondOnTileError}
      />,
    );

    expect(mapSpy).toHaveBeenCalledTimes(1);
    expect(mockMapInstance.remove).not.toHaveBeenCalled();

    tileHandlers.tileerror?.();
    expect(firstOnTileError).not.toHaveBeenCalled();
    expect(secondOnTileError).toHaveBeenCalledTimes(1);

    unmount();
    mapSpy.mockRestore();
    tileSpy.mockRestore();
    groupSpy.mockRestore();
    circleSpy.mockRestore();
  });

  it("pans the existing map to a newly selected facility instead of recreating it", () => {
    const mockTileLayer = { on: vi.fn(), off: vi.fn(), addTo: vi.fn() };
    const mockLayerGroup = { addTo: vi.fn(), clearLayers: vi.fn(), remove: vi.fn() };
    mockLayerGroup.addTo.mockReturnValue(mockLayerGroup);
    const mockMapInstance = {
      setView: vi.fn(),
      flyTo: vi.fn(),
      getZoom: vi.fn(() => 12),
      remove: vi.fn(),
    };
    mockMapInstance.setView.mockReturnValue(mockMapInstance);
    const mapSpy = vi.spyOn(L, "map").mockReturnValue(mockMapInstance as unknown as L.Map);
    const tileSpy = vi.spyOn(L, "tileLayer").mockReturnValue(mockTileLayer as unknown as L.TileLayer);
    const groupSpy = vi.spyOn(L, "layerGroup").mockReturnValue(mockLayerGroup as unknown as L.LayerGroup);
    const circleSpy = vi.spyOn(L, "circleMarker").mockReturnValue({
      on: vi.fn(),
      bindTooltip: vi.fn(),
      addTo: vi.fn(),
      remove: vi.fn(),
    } as unknown as L.CircleMarker);
    const markers: MapMarker[] = [
      ...SAMPLE_MARKERS,
      { ...SAMPLE_MARKERS[0], id: "synthetic-second", coordinates: { lat: 23.81, lng: 90.41 } },
    ];
    const props = {
      markers,
      tileUrl: "https://example.invalid/tiles/{z}/{x}/{y}.png",
      regionLabel: TEST_LABELS.regionLabel,
    };

    const { rerender, unmount } = render(<LeafletMapAdapter {...props} />);
    for (const marker of markers.slice(-2)) {
      rerender(
        <LeafletMapAdapter
          {...props}
          selectedMarkerId={marker.id}
          center={marker.coordinates}
          zoom={16}
        />,
      );
      expect(mockMapInstance.flyTo).toHaveBeenLastCalledWith(
        [marker.coordinates.lat, marker.coordinates.lng],
        15,
        { duration: 0.6 },
      );
    }
    rerender(<LeafletMapAdapter {...props} selectedMarkerId={null} />);

    expect(mapSpy).toHaveBeenCalledTimes(1);
    expect(mockMapInstance.remove).not.toHaveBeenCalled();
    expect(mockMapInstance.setView).toHaveBeenLastCalledWith(
      [DEFAULT_DHAKA_CENTER.lat, DEFAULT_DHAKA_CENTER.lng],
      12,
    );

    unmount();
    mapSpy.mockRestore();
    tileSpy.mockRestore();
    groupSpy.mockRestore();
    circleSpy.mockRestore();
  });

  it("defers flying to a selection until a hidden map container has a size", () => {
    let observerCallback: (() => void) | null = null;
    const OriginalResizeObserver = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      constructor(callback: () => void) { observerCallback = callback; }
      observe() {}
      disconnect() {}
      unobserve() {}
    } as unknown as typeof ResizeObserver;
    const size = { x: 0, y: 0 };
    const mockTileLayer = { on: vi.fn(), off: vi.fn(), addTo: vi.fn() };
    const mockLayerGroup = { addTo: vi.fn(), clearLayers: vi.fn(), remove: vi.fn() };
    mockLayerGroup.addTo.mockReturnValue(mockLayerGroup);
    const mockMapInstance = {
      setView: vi.fn(),
      flyTo: vi.fn(),
      getZoom: vi.fn(() => 12),
      getSize: vi.fn(() => size),
      invalidateSize: vi.fn(),
      remove: vi.fn(),
    };
    mockMapInstance.setView.mockReturnValue(mockMapInstance);
    const mapSpy = vi.spyOn(L, "map").mockReturnValue(mockMapInstance as unknown as L.Map);
    const tileSpy = vi.spyOn(L, "tileLayer").mockReturnValue(mockTileLayer as unknown as L.TileLayer);
    const groupSpy = vi.spyOn(L, "layerGroup").mockReturnValue(mockLayerGroup as unknown as L.LayerGroup);
    const circleSpy = vi.spyOn(L, "circleMarker").mockReturnValue({
      on: vi.fn(), bindTooltip: vi.fn(), addTo: vi.fn(),
    } as unknown as L.CircleMarker);
    const props = { markers: SAMPLE_MARKERS, tileUrl: "https://example.invalid/tiles/{z}/{x}/{y}.png", regionLabel: TEST_LABELS.regionLabel };

    const { rerender, unmount } = render(<LeafletMapAdapter {...props} />);
    const target = SAMPLE_MARKERS[0];
    rerender(<LeafletMapAdapter {...props} selectedMarkerId={target.id} center={target.coordinates} zoom={16} />);
    expect(mockMapInstance.invalidateSize).toHaveBeenCalled();
    expect(mockMapInstance.flyTo).not.toHaveBeenCalled();

    size.x = 390;
    size.y = 320;
    observerCallback!();
    expect(mockMapInstance.setView).toHaveBeenLastCalledWith([target.coordinates.lat, target.coordinates.lng], 15);

    unmount();
    globalThis.ResizeObserver = OriginalResizeObserver;
    mapSpy.mockRestore();
    tileSpy.mockRestore();
    groupSpy.mockRestore();
    circleSpy.mockRestore();
  });

  it("maps mock facility service coordinates cleanly into MapMarker contracts", async () => {
    const detail = await mockFacilityService.getFacilityBySlug(
      "mock-turf-arena-alpha",
    );
    expect(detail).not.toBeNull();

    const marker: MapMarker = {
      id: detail!.facilityId,
      title: detail!.name,
      subtitle: `${detail!.location.area}, ${detail!.location.district}`,
      coordinates: { lat: detail!.location.lat, lng: detail!.location.lng },
      facilityType: detail!.verifiedType,
    };

    render(<FacilityMap markers={[marker]} labels={TEST_LABELS} />);
    expect(screen.getByText(/23\.7461, 90\.3742/)).toBeInTheDocument();
  });
});
