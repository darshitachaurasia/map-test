import React, { useState, useMemo, useEffect } from "react";
import { MapContainer, TileLayer, GeoJSON, Polyline } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import * as turf from "@turf/turf";
import roadtesting from "./mockData/roadtesting";
//import roads_with_rqi from "./mockData/rqi";
const roads_with_rqi = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [78.55445833, 25.44414024],
      },
      properties: {
        Garbage_and_Litter: "Adequate cleanliness",
        RQI: 0.2254532583040456,
      },
    },
  ],
};
// 🎨 Get color by RQI
const getRoadColor = (rqi) => {
  if (rqi > 0.8) return "#4CAF50"; // Excellent
  if (rqi > 0.6) return "#FFEB3B"; // Good
  if (rqi > 0.4) return "#FF9800"; // Fair
  return "#F44336"; // Poor
};
function getPoints() {
  return roads_with_rqi.features;
}
// 🧭 Snap RQI points to nearest roads
const snapRQIToRoads = (roads, rqiPoints) => {
  const snappedPoints = [];

  rqiPoints.features.forEach((pointFeature) => {
    const point = turf.point(pointFeature.geometry.coordinates);
    let nearest = null;
    let minDistance = Infinity;

    roads.features.forEach((roadFeature) => {
      let lineCoords = [];

      if (roadFeature.geometry.type === "LineString") {
        lineCoords = [roadFeature.geometry.coordinates];
      } else if (roadFeature.geometry.type === "MultiLineString") {
        lineCoords = roadFeature.geometry.coordinates;
      }

      lineCoords.forEach((coords) => {
        const line = turf.lineString(coords);
        const snapped = turf.nearestPointOnLine(line, point);
        const distance = snapped.properties.dist;

        if (distance < minDistance) {
          minDistance = distance;
          nearest = snapped;
        }
      });
    });

    if (nearest) {
      const cloned = JSON.parse(JSON.stringify(nearest));
      cloned.properties.RQI = pointFeature.properties.RQI;
      cloned.properties.Garbage_and_Litter =
        pointFeature.properties.Garbage_and_Litter;
      snappedPoints.push(cloned);
    }
  });

  return turf.featureCollection(snappedPoints);
};

// 🗺️ Legend component
const Legend = () => (
  <div className="absolute bottom-5 right-5 z-[1000] p-3 bg-white/90 shadow-lg rounded-md text-sm text-gray-700">
    <strong className="block mb-1 text-center font-bold">
      Road Quality Index
    </strong>
    {[
      { c: "#F44336", t: "Poor" },
      { c: "#FF9800", t: "Fair" },
      { c: "#FFEB3B", t: "Good" },
      { c: "#4CAF50", t: "Excellent" },
    ].map((g) => (
      <div key={g.t} className="flex items-center my-1">
        <i
          className="w-5 h-5 rounded-full border border-gray-400 mr-2"
          style={{ background: g.c }}
        ></i>
        <span>{g.t}</span>
      </div>
    ))}
  </div>
);

// 🗺️ Main Component
const RoadQualityMap = () => {
  const [mapData] = useState({
    position: [25.4484, 78.5685],
    zoom: 13,
  });

  const snappedPoints = useMemo(
    () => snapRQIToRoads(roadtesting, roads_with_rqi),
    []
  );

  const [polylines, setPolylines] = useState([]);

  useEffect(() => {
    const points = getPoints();
    const roads = roadtesting.features;

    const roadMedianMap = roads.map((road) => {
      if (
        !road.geometry ||
        !road.geometry.coordinates ||
        road.geometry.coordinates.length < 2
      ) {
        return { road, median: null };
      }

      let coords = [];
      if (road.geometry.type === "LineString")
        coords = road.geometry.coordinates;
      else if (road.geometry.type === "MultiLineString")
        coords = road.geometry.coordinates.flat();

      const line = turf.lineString(coords);

      const rqis = [];
      console.log(points);
      points.forEach((p) => {
        const fd = p.geometry.coordinates;
        const pt = turf.point(fd);
        console.log(pt);
        const snapped = turf.nearestPointOnLine(line.geometry, fd);
        console.log("line", line);
        if (snapped.properties.dist <= 0.0005) {
          rqis.push(p.properties.RQI);
        }
        console.log(p.geometry.coordinates);
      });

      const median =
        rqis.length > 0
          ? (() => {
              const sorted = rqis.sort((a, b) => a - b);
              const mid = Math.floor(sorted.length / 2);
              return sorted.length % 2 !== 0
                ? sorted[mid]
                : (sorted[mid - 1] + sorted[mid]) / 2;
            })()
          : null;

      return { road, median };
    });

    const roadPolylines = roadMedianMap.map(({ road, median }, idx) => {
      const color = median ? getRoadColor(median) : "gray";

      if (road.geometry.type === "LineString") {
        return (
          <Polyline
            key={idx}
            positions={road.geometry.coordinates.map(([lng, lat]) => [
              lat,
              lng,
            ])}
            pathOptions={{ color, weight: 4 }}
          />
        );
      }

      if (road.geometry.type === "MultiLineString") {
        return road.geometry.coordinates.map((lineCoords, j) => (
          <Polyline
            key={`${idx}-${j}`}
            positions={lineCoords.map(([lng, lat]) => [lat, lng])}
            pathOptions={{ color, weight: 4 }}
          />
        ));
      }

      return null;
    });

    setPolylines(roadPolylines);
  }, []);

  return (
    <div className="p-6 w-full flex flex-col gap-6">
      <div className="flex flex-col lg:flex-row gap-6">
        <div className="flex-1 shadow-xl rounded-2xl overflow-hidden">
          <h1 className="text-3xl font-bold mb-3 text-green-700">
            Road Quality (Snapped)
          </h1>

          <MapContainer
            center={mapData.position}
            zoom={mapData.zoom}
            style={{ height: "700px", width: "100%" }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {/* 🛣️ Roads */}
            {polylines}

            {/* 📍 Snapped RQI Points */}
            <GeoJSON
              data={snappedPoints}
              pointToLayer={(feature, latlng) =>
                new L.CircleMarker(latlng, {
                  radius: 6,
                  fillColor: getRoadColor(feature.properties.RQI),
                  color: "#000",
                  weight: 1,
                  fillOpacity: 0.8,
                })
              }
            />

            <Legend />
          </MapContainer>
        </div>
      </div>
    </div>
  );
};

export default RoadQualityMap;
