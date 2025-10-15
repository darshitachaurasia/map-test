import React, { useEffect, useMemo, useState } from "react";
import roadtesting from "./mockData/roadtesting";

import { MapContainer, TileLayer, Polyline, Tooltip, useMap, CircleMarker } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import * as turf from "@turf/turf";
import jhs from "./mockData/jhs";
import "leaflet.heat/dist/leaflet-heat.js";  // ✅ Vite-friendly import
import roads_with_rqi from "./mockData/rqi.js";

// ✅ Fix for Leaflet marker assets in Vite
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import roads from "./mockData/roads";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const getColorByRQI = (rqi) => {
  if (rqi < 0.3) return "#d73027"; // red - poor
  if (rqi < 0.6) return "#fee08b"; // yellow - moderate
  return "#1a9850"; // green - good
};

const RoadQualityLayer = () => {
  const [polylines, setPolylines] = useState([]);

  useEffect(() => {
    const points = roads_with_rqi.features;
    const roads = roadtesting.features;

    // Compute median RQI per road
    const roadMedianMap = roads.map((road) => {

     if (
  !road.geometry ||
  !road.geometry.coordinates ||
  road.geometry.coordinates.length < 2
) {
  console.warn("Skipping invalid road:", road);
  return { road, median: null };
}
let coords = [];
if (road.geometry.type === "LineString") coords = road.geometry.coordinates;
if (road.geometry.type === "MultiLineString") coords = road.geometry.coordinates.flat();
if (!coords || coords.length < 2) return { road, median: null };

const line = turf.lineString(coords);


      const rqis = [];

      points.forEach((p) => {
        const pt = turf.point(p.geometry.coordinates);
        const snapped = turf.nearestPointOnLine(line, pt);
        if (snapped.properties.dist <= 0.0005) {
          // only consider points within ~50m
          rqis.push(p.properties.RQI);
        }
      });

      // median function
      const median =
        rqis.length > 0
          ? rqis.sort((a, b) => a - b)[Math.floor(rqis.length / 2)]
          : null;

      return { road, median };
    });

    // Create colored polylines
    const roadPolylines = roadMedianMap.map(({ road, median }, idx) => {
      const color = median ? getColorByRQI(median) : "gray";

      if (road.geometry.type === "LineString") {
        return (
          <Polyline
            key={idx}
            positions={road.geometry.coordinates.map(([lng, lat]) => [lat, lng])}
            pathOptions={{ color, weight: 3 }}
          />
        );
      }

      if (road.geometry.type === "MultiLineString") {
        return road.geometry.coordinates.map((lineCoords, j) => (
          <Polyline
            key={`${idx}-${j}`}
            positions={lineCoords.map(([lng, lat]) => [lat, lng])}
            pathOptions={{ color, weight: 3 }}
          />
        ));
      }

      return null;
    });

    setPolylines(roadPolylines);
  }, []);

  return <>{polylines}</>;
};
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
  const [polylines, setPolylines] = useState([]);
  const [selectedRoad, setSelectedRoad] = useState(null);
 // <-- ensure you import your roads.js
  
  const handlePointClick = (point) => {
    // Find the road line (from roadtesting)
    const road = roadtesting.features.find(
      (r) =>
        r.properties.osm_id == point.roadId ||
        r.properties.id == point.roadId
    );
  
    let roadName = null;
  
    if (roads && roads.features) {
      // Find nearest polygon road from roads.js
      let nearestRoad = null;
      let nearestDist = Infinity;
      const clickedPt = turf.point([point.snapped[0], point.snapped[1]]);
  
      for (const r of roads.features) {
        const geom = r.geometry;
        if (!geom) continue;
  
        const poly = turf.polygon(geom.coordinates[0]);
        const dist = turf.distance(clickedPt, turf.centerOfMass(poly));
  
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestRoad = r;
        }
      }
  
      if (nearestRoad) {
        roadName = nearestRoad.properties.Road_Name || "Unnamed Road";
      }
    }
  
    // Combine both
    const selected = {
      ...road,
      properties: {
        ...road?.properties,
        Road_Name: roadName || road?.properties?.Road_Name || "Unnamed Road",
      },
    };
  
    setSelectedRoad(selected);
  };
  

  useEffect(() => {
    const roadMedianMap = roadtesting.features.map((road) => {
      if (
        !road.geometry ||
        !road.geometry.coordinates ||
        road.geometry.coordinates.length < 2
      ) return { road, median: null };
      let coords = [];
      if (road.geometry.type === "LineString") coords = road.geometry.coordinates;
      if (road.geometry.type === "MultiLineString") coords = road.geometry.coordinates.flat();
      if (!coords || coords.length < 2) return { road, median: null };
      
      const line = turf.lineString(coords);
      
    
      const rqis = [];
  
      roads_with_rqi.features.forEach((p) => {
        if (
          !p.geometry ||
          !Array.isArray(p.geometry.coordinates) ||
          p.geometry.coordinates.length < 2 ||
          isNaN(p.geometry.coordinates[0]) ||
          isNaN(p.geometry.coordinates[1])
        ) {
          console.warn("Invalid RQI point:", p);
          return;
        }
      
        const pt = turf.point(p.geometry.coordinates);
        const snapped = turf.nearestPointOnLine(line, pt);
        if (snapped.properties.dist <= 0.0005) {
          rqis.push(p.properties.RQI);
        }
      });
      
  
      const median =
        rqis.length > 0
          ? rqis.sort((a, b) => a - b)[Math.floor(rqis.length / 2)]
          : null;
  
      return { road, median };
    });
  
    const roadPolylines = roadMedianMap.map(({ road, median }, idx) => {
      const color = median ? getColorByRQI(median) : "gray";
      if (road.geometry.type === "LineString") {
        return (
          <Polyline
            key={idx}
            positions={road.geometry.coordinates.map(([lng, lat]) => [lat, lng])}
            pathOptions={{ color, weight: 3 }}
          />
        );
      }
      if (road.geometry.type === "MultiLineString") {
        return road.geometry.coordinates.map((lineCoords, j) => (
          <Polyline
            key={`${idx}-${j}`}
            positions={lineCoords.map(([lng, lat]) => [lat, lng])}
            pathOptions={{ color, weight: 3 }}
          />
        ));
      }
      return null;
    });
  
    setPolylines(roadPolylines);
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
        if (
          !road.geometry ||
          !road.geometry.coordinates ||
          road.geometry.coordinates.length < 2
        ) {
          console.warn("Skipping invalid road:", road);
          return { road, median: null };
        }

        const snapLine = (coords) => {
          if (!coords || coords.length < 2) return;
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

  //Roads


  // ✅ Only snapped pins for heatmap
  const snappedPins = useMemo(
    () => datapoints.filter((p) => p && p.snapped),
    [datapoints]
  );

  return (
    <div className="p-6 w-full min-h-screen flex flex-col gap-6 h-[500px]">
      <div className="flex flex-col lg:flex-row gap-6 h-[500px]">
        <div className="flex-1 shadow-xl rounded-2xl overflow-hidden h-[500px]">
          {/* <MapContainer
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
            /> */}


          {/* </MapContainer> */}
          <MapContainer
            center={mapData.position} // Delhi
            zoom={mapData.zoom}
            style={{ height: "700px", width: "100%" }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {/* Roads */}
            {polylines}
            {selectedRoad && selectedRoad.geometry && (
  <>
    {selectedRoad.geometry.type === "LineString" && (
      <Polyline
        positions={selectedRoad.geometry.coordinates.map(([lng, lat]) => [lat, lng])}
        pathOptions={{ color: "red", weight: 6 }}
      >
        <Tooltip>
           {selectedRoad.properties.Road_Name || selectedRoad.properties.name || "Unnamed Road"}
        </Tooltip>
      </Polyline>
    )}

    {selectedRoad.geometry.type === "MultiLineString" &&
      selectedRoad.geometry.coordinates.map((line, idx) => (
        <Polyline
          key={idx}
          positions={line.map(([lng, lat]) => [lat, lng])}
          pathOptions={{ color: "red", weight: 6 }}
        >
          <Tooltip>
             {selectedRoad.properties.Road_Name || selectedRoad.properties.name || "Unnamed Road"}
          </Tooltip>
        </Polyline>
      ))}
  </>
)}
{selectedRoad && (
  <Tooltip>
    🚗 {selectedRoad.properties.Road_Name}
  </Tooltip>
)}

            {/* <ResizeMap /> */}
            {/* ✅ Heatmap Layer with snapped pins */}
            <HeatmapLayer points={snappedPins} />
            {snappedPins.map((p, idx) => (
  <CircleMarker
    key={idx}
    center={[p.snapped[1], p.snapped[0]]}
    radius={5}
    pathOptions={{ color: "transparent", fillOpacity: 0 }}
    eventHandlers={{
      click: () => handlePointClick(p),
    }}
  />
))}

            {/* <Marker position={[28.6139, 77.2090]}>
              <Popup>📍 Hello from Delhi!</Popup>
            </Marker> */}
          </MapContainer>
        </div>
      </div>
    </div>
  );
}

export default App;
