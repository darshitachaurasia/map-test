import React, { useEffect, useMemo, useState } from "react";
import roadtesting from "./mockData/roadtesting";
import { MapContainer, TileLayer, Polyline, Tooltip, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import * as turf from "@turf/turf";
import jhs from "./mockData/jhs";
import "leaflet.heat/dist/leaflet-heat.js";  // ✅ Vite-friendly import

// ✅ Fix for Leaflet marker assets in Vite
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

// 🔥 Heatmap layer wrapper for react-leaflet
const HeatmapLayer = ({ points }) => {
  const map = useMap();

  useEffect(() => {
    if (!points || points.length === 0) return;

    const heatPoints = points.map((p) => [p.snapped[1], p.snapped[0], 1]);

    const heatLayer = L.heatLayer(heatPoints, {
      radius: 20,
      blur: 15,
      maxZoom: 17,
      minOpacity: 0.5,
      gradient: {
        0.4: "blue",
        0.65: "lime",
        1: "red",
      },
    }).addTo(map);
    

    return () => {
      map.removeLayer(heatLayer);
    };
  }, [points, map]);

  return null;
};
// Forces Leaflet to recalc size after mount
const ResizeMap = () => {
  const map = useMap();
  useEffect(() => {
    const handle = setTimeout(() => {
      map.invalidateSize();
    }, 0); // after paint
    return () => clearTimeout(handle);
  }, [map]);
  return null;
};

function App() {
  const [mapData] = useState({
    currCity: "any",
    zoom: 12,
    position: [25.4484, 78.5685],
  });
  const [datapoints, setDataPoints] = useState([]);

  // --- Snap points to roads ---
  useEffect(() => {
    let cancelled = false;
    const points = jhs.features;
    const roads = roadtesting.features;
    const batchSize = 500;
    const out = [];

    const run = (startIdx) => {
      if (cancelled) return;
      const endIdx = Math.min(startIdx + batchSize, points.length);
      const batch = snapPointsToRoads(points.slice(startIdx, endIdx), roads);
      out.push(...batch);
      if (endIdx < points.length) {
        setTimeout(() => run(endIdx), 0);
      } else {
        if (!cancelled) setDataPoints(out);
      }
    };

    setDataPoints([]);
    run(0);

    return () => {
      cancelled = true;
    };
  }, []);

  const snapPointsToRoads = (points, roads) => {
    return points.map((feature, idx) => {
      const [lng, lat] = feature.geometry.coordinates;
      const props = feature.properties;

      const pt = turf.point([lng, lat]);
      let nearest = null,
        minDist = Infinity,
        nearestRoadId = null,
        nearestRoadName = null;

      roads.forEach((road, roadIdx) => {
        if (!road.geometry) return;

        const snapLine = (coords) => {
          const line = turf.lineString(coords);
          const snap = turf.nearestPointOnLine(line, pt, { units: "meters" });
          if (snap && snap.properties.dist < minDist) {
            minDist = snap.properties.dist;
            nearest = snap;
            nearestRoadId =
              road.properties.id || road.properties.osm_id || `road-${roadIdx}`;
            nearestRoadName =
              road.properties.Road_Name ||
              road.properties.name ||
              `Road ${roadIdx}`;
          }
        };

        if (road.geometry.type === "LineString") snapLine(road.geometry.coordinates);
        if (road.geometry.type === "MultiLineString")
          road.geometry.coordinates.forEach(snapLine);
      });

      return {
        ...props,
        latitude: lat,
        longitude: lng,
        snapped: nearest ? nearest.geometry.coordinates : null,
        distance: minDist,
        roadId: nearestRoadId,
        roadName: nearestRoadName,
      };
    });
  };

  // Roads
  const roadPolylines = useMemo(() => {
    return roadtesting.features.map((road, idx) => {
      if (road.geometry.type === "LineString") {
        return (
          <Polyline
            key={idx}
            positions={road.geometry.coordinates.map(([lng, lat]) => [lat, lng])}
            pathOptions={{ color: "blue", weight: 3 }}
          >
            <Tooltip>{road.properties.ref || "Road"}</Tooltip>
          </Polyline>
        );
      }
      if (road.geometry.type === "MultiLineString") {
        return road.geometry.coordinates.map((lineCoords, j) => (
          <Polyline
            key={`${idx}-${j}`}
            positions={lineCoords.map(([lng, lat]) => [lat, lng])}
            pathOptions={{ color: "blue", weight: 3 }}
          >
            <Tooltip>{road.properties.ref || "Road"}</Tooltip>
          </Polyline>
        ));
      }
      return null;
    });
  }, []);

  // ✅ Only snapped pins for heatmap
  const snappedPins = useMemo(
    () => datapoints.filter((p) => p && p.snapped),
    [datapoints]
  );

  return (
    <div className="p-6 w-full min-h-screen flex flex-col gap-6 h-[500px]">
      <div className="flex flex-col lg:flex-row gap-6 h-[500px]">
        <div className="flex-1 shadow-xl rounded-2xl overflow-hidden h-[500px]">
          <MapContainer
            center={mapData.position}
            zoom={mapData.zoom}
            scrollWheelZoom
            className="w-full h-[500px]"
          >
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              subdomains={["a", "b", "c"]}
              maxZoom={19}
            />

            {/* Roads */}
            {roadPolylines}
            <ResizeMap />
            {/* ✅ Heatmap Layer with snapped pins */}
            <HeatmapLayer points={snappedPins} />
          </MapContainer>
        </div>
      </div>
    </div>
  );
}

export default App;
