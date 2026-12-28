import { useEffect, useMemo, useRef } from "react";
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import type { JsonRecord } from "@/lib/api";

type NetworkPoint = {
  record: JsonRecord;
  position: [number, number];
};

function MapViewController({
  allPositions,
  selectedPositions,
  selectedId,
}: {
  allPositions: [number, number][];
  selectedPositions: [number, number][] | null;
  selectedId: string | null;
}) {
  const map = useMap();
  const initialFitRef = useRef(false);

  // Initial fit to entire corridor
  useEffect(() => {
    if (!initialFitRef.current && allPositions.length > 0) {
      const bounds = L.latLngBounds(allPositions);
      map.fitBounds(bounds, { padding: [24, 24], maxZoom: 11 });
      initialFitRef.current = true;
    }
  }, [map, allPositions]);

  // Smooth pan/fit to selected section
  useEffect(() => {
    if (selectedPositions && selectedPositions.length >= 2) {
      const bounds = L.latLngBounds(selectedPositions);
      map.fitBounds(bounds, {
        padding: [60, 60],
        maxZoom: 13,
        animate: true,
        duration: 0.5,
      });
    }
  }, [map, selectedId, selectedPositions]);

  return null;
}

export function NetworkLeaflet({
  sections,
  stations,
  sectionPoints = [],
  stationPoints = [],
  selectedSectionId = null,
  selectedSection = null,
  onSectionSelect,
}: {
  sections: JsonRecord[];
  stations: JsonRecord[];
  sectionPoints?: NetworkPoint[];
  stationPoints?: NetworkPoint[];
  selectedSectionId?: string | null;
  selectedSection?: JsonRecord | null;
  onSectionSelect: (section: JsonRecord) => void;
}) {
  // Build lookup map for stations
  const stationMap = useMemo(() => {
    const map = new Map<string, { code: string; name: string; position: [number, number]; record: JsonRecord }>();
    for (const st of stations) {
      const code = readLabel(st, ["station_code", "code", "station_id", "stationId"]);
      const name = readLabel(st, ["station_name", "name"]) ?? code ?? "Station";
      const lat = readNumber(st, ["latitude", "lat"]);
      const lng = readNumber(st, ["longitude", "lng", "lon"]);
      if (code && lat !== null && lng !== null) {
        const item = { code: code.trim().toUpperCase(), name, position: [lat, lng] as [number, number], record: st };
        map.set(code.trim().toUpperCase(), item);
        const id = readLabel(st, ["station_id", "id"]);
        if (id && !map.has(id.trim().toUpperCase())) {
          map.set(id.trim().toUpperCase(), item);
        }
      }
    }
    return map;
  }, [stations]);

  // Build section segment polylines from start/end station coordinates
  const sectionSegments = useMemo(() => {
    return sections.map((sec) => {
      const id = readLabel(sec, ["section_id", "sectionId", "id", "section_code"]) ?? "";
      const fromCode = (readLabel(sec, ["from_station_code", "start_station", "from", "startStation"]) ?? "").trim().toUpperCase();
      const toCode = (readLabel(sec, ["to_station_code", "end_station", "to", "endStation"]) ?? "").trim().toUpperCase();
      const fromStation = stationMap.get(fromCode);
      const toStation = stationMap.get(toCode);
      const hasCoordinates = Boolean(fromStation && toStation);
      const positions: [number, number][] = hasCoordinates
        ? [fromStation!.position, toStation!.position]
        : [];
      return {
        record: sec,
        id,
        fromCode,
        toCode,
        fromStation,
        toStation,
        positions,
        hasCoordinates,
      };
    });
  }, [sections, stationMap]);

  // Determine active/selected segment
  const activeSegment = useMemo(() => {
    const targetId =
      selectedSectionId ??
      (selectedSection
        ? readLabel(selectedSection, ["section_id", "sectionId", "id", "section_code"])
        : null);
    if (!targetId) return null;
    return sectionSegments.find((seg) => seg.id.toUpperCase() === targetId.toUpperCase()) ?? null;
  }, [sectionSegments, selectedSectionId, selectedSection]);

  const allPositions = useMemo(() => {
    const stationPositions = Array.from(stationMap.values()).map((s) => s.position);
    if (stationPositions.length > 0) return stationPositions;
    return [...stationPoints, ...sectionPoints].map((p) => p.position);
  }, [stationMap, stationPoints, sectionPoints]);

  const defaultCenter: [number, number] = [28.0, 77.5]; // Delhi-Agra corridor center

  return (
    <MapContainer
      center={allPositions[0] ?? defaultCenter}
      zoom={8}
      scrollWheelZoom={false}
      className="h-full w-full"
    >
      <MapViewController
        allPositions={allPositions}
        selectedPositions={activeSegment?.positions ?? null}
        selectedId={activeSegment?.id ?? null}
      />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {/* Base corridor section polylines */}
      {sectionSegments.map((seg) => {
        if (!seg.hasCoordinates) return null;
        const isSelected = activeSegment?.id === seg.id;
        return (
          <Polyline
            key={`section-line-${seg.id}`}
            positions={seg.positions}
            pathOptions={{
              color: isSelected ? "transparent" : "#2563eb",
              weight: isSelected ? 0 : 4,
              opacity: isSelected ? 0 : 0.6,
              lineCap: "round",
              lineJoin: "round",
            }}
            eventHandlers={{
              click: () => onSectionSelect(seg.record),
            }}
          >
            <Tooltip sticky>
              <div className="text-xs font-sans">
                <strong className="font-semibold text-blue-700">{seg.id}</strong>: {seg.fromCode} → {seg.toCode}
                <div className="text-[10px] text-gray-500">Click to select & inspect</div>
              </div>
            </Tooltip>
          </Polyline>
        );
      })}

      {/* Selected Section Highlighting Overlay */}
      {activeSegment && activeSegment.hasCoordinates && (
        <>
          {/* Outer glow/halo */}
          <Polyline
            key={`halo-${activeSegment.id}`}
            positions={activeSegment.positions}
            pathOptions={{
              color: "#f59e0b",
              weight: 12,
              opacity: 0.5,
              lineCap: "round",
              lineJoin: "round",
            }}
            interactive={false}
          />
          {/* Sharp prominent line */}
          <Polyline
            key={`selected-${activeSegment.id}`}
            positions={activeSegment.positions}
            pathOptions={{
              color: "#d97706",
              weight: 6,
              opacity: 1.0,
              lineCap: "round",
              lineJoin: "round",
            }}
            eventHandlers={{
              click: () => onSectionSelect(activeSegment.record),
            }}
          >
            <Popup autoPan={false}>
              <div className="min-w-44 space-y-1.5 text-xs font-sans">
                <div className="flex items-center justify-between border-b pb-1">
                  <strong className="text-sm font-bold text-blue-600">
                    {activeSegment.id}
                  </strong>
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                    SELECTED
                  </span>
                </div>
                <div className="font-semibold text-gray-800">
                  {activeSegment.fromCode} ({activeSegment.fromStation?.name}) → {activeSegment.toCode} ({activeSegment.toStation?.name})
                </div>
                <div className="text-gray-600">
                  Length: <span className="font-mono font-medium">{readLabel(activeSegment.record, ["distance_km", "distance", "distanceKm"]) ?? "—"} km</span>
                </div>
                <div className="text-gray-600">
                  Traffic: <span className="font-medium">{readLabel(activeSegment.record, ["traffic_class", "traffic_level", "trafficLevel", "status"]) ?? "—"}</span>
                </div>
                <div className="text-gray-600">
                  Track: <span className="font-medium">{readLabel(activeSegment.record, ["track_configuration", "configuration"]) ?? "—"}</span>
                </div>
              </div>
            </Popup>
          </Polyline>
        </>
      )}

      {/* Station Markers */}
      {Array.from(stationMap.values()).map((st, index) => {
        const isSelectedEndpoint =
          Boolean(activeSegment && (activeSegment.fromCode === st.code || activeSegment.toCode === st.code));
        return (
          <CircleMarker
            key={`station-${st.code}-${index}`}
            center={st.position}
            pathOptions={{
              color: isSelectedEndpoint ? "#b45309" : "#16a34a",
              fillColor: isSelectedEndpoint ? "#fde68a" : "#22c55e",
              fillOpacity: isSelectedEndpoint ? 1.0 : 0.9,
              weight: isSelectedEndpoint ? 3 : 2,
            }}
            radius={isSelectedEndpoint ? 8 : 5}
          >
            <Popup>
              <div className="min-w-36 space-y-1 text-xs font-sans">
                <strong className="block font-semibold text-gray-900">{st.name}</strong>
                <div className="font-mono text-[10px] text-gray-500">Code: {st.code}</div>
                <div>Lat/Lng: {st.position[0].toFixed(4)}, {st.position[1].toFixed(4)}</div>
                {readLabel(st.record, ["km_from_ndls"]) && (
                  <div>Dist from NDLS: {readLabel(st.record, ["km_from_ndls"])} km</div>
                )}
              </div>
            </Popup>
          </CircleMarker>
        );
      })}

      {<div className="sr-only">
        {sections.length} sections and {stations.length} stations mapped.
      </div>}
    </MapContainer>
  );
}

function readLabel(record: JsonRecord, keys: readonly string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number" || typeof value === "boolean") return String(value);
  }
  return null;
}

function readNumber(record: JsonRecord, keys: readonly string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && !Number.isNaN(value)) return value;
    if (typeof value === "string" && value.trim() && !Number.isNaN(Number(value))) return Number(value);
  }
  return null;
}