import React from 'react';
import { MapContainer, TileLayer, GeoJSON } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Your GeoJSON data with the Road Quality Index (RQI)
const roads_with_rqi = {
    "type": "FeatureCollection",
    "features": [
        {
            "type": "Feature",
            "geometry": { "type": "Point", "coordinates": [78.55445833, 25.44414024] },
            "properties": { "Garbage_and_Litter": "Adequate cleanliness", "RQI": 0.225 }
        },
        {
            "type": "Feature",
            "geometry": { "type": "Point", "coordinates": [78.55735556, 25.44477876] },
            "properties": { "Garbage_and_Litter": "Slight littering", "RQI": 0.551 }
        },
        {
            "type": "Feature",
            "geometry": { "type": "Point", "coordinates": [78.56378611, 25.44787668] },
            "properties": { "Garbage_and_Litter": "Severe littering", "RQI": 0.150 }
        },
        {
            "type": "Feature",
            "geometry": { "type": "Point", "coordinates": [78.60863333, 25.4542179] },
            "properties": { "Garbage_and_Litter": "Severe littering", "RQI": 0.098 }
        },
         {
            "type": "Feature",
            "geometry": { "type": "Point", "coordinates": [78.60863333, 25.45421199] },
            "properties": { "Garbage_and_Litter": "Adequate cleanliness", "RQI": 0.95 }
        }
        // ... add all your other data points here
    ]
};

// Helper function to determine the color based on RQI
const getRoadColor = (rqi) => {
  if (rqi > 0.8) return '#4CAF50'; // Green for Excellent
  if (rqi > 0.6) return '#FFEB3B'; // Yellow for Good
  if (rqi > 0.4) return '#FF9800'; // Orange for Fair
  return '#F44336';              // Red for Poor
};

// Legend Component using Tailwind CSS
const Legend = () => {
  const grades = [
    { limit: 0, label: 'Poor' },
    { limit: 0.4, label: 'Fair' },
    { limit: 0.6, label: 'Good' },
    { limit: 0.8, label: 'Excellent' }
  ];

  return (
    <div className="absolute bottom-5 right-5 z-[1000] p-2 bg-white/80 shadow-lg rounded-md text-sm text-gray-700">
      <strong className="block mb-1 text-center font-bold">Road Quality Index</strong>
      {grades.map((grade, index) => {
        const nextGrade = grades[index + 1];
        return (
          <div key={grade.limit} className="flex items-center my-1">
            <i 
              className="w-5 h-5 rounded-full border border-gray-400 mr-2" 
              style={{ background: getRoadColor(grade.limit + 0.1) }}
            ></i>
            <span>
              {grade.label} ({grade.limit}{nextGrade ? `–${nextGrade.limit}` : '+'})
            </span>
          </div>
        );
      })}
    </div>
  );
};

const RoadQualityMap = () => {
  const position = [25.4484, 78.5685]; // Centered on Jhansi, UP
  const zoom = 13;
 
const [mapData] = useState({
  currCity: "any",
  zoom: 12,
  position: [25.4484, 78.5685],
});
  const pointToLayer = (feature, latlng) => {
    return L.circleMarker(latlng, {
      radius: 8,
      fillColor: getRoadColor(feature.properties.RQI),
      color: "#000",
      weight: 1,
      opacity: 1,
      fillOpacity: 0.8
    });
  };

  return (
    // Set a relative container for the absolutely positioned legend
    <div className="p-6 w-full  flex flex-col gap-6 ">
    <div className="flex flex-col lg:flex-row gap-6 ">
      <div className="flex-1 shadow-xl rounded-2xl overflow-hidden ">
        <h1 className='text-3xl color-red font-bold'>Road</h1>
      <MapContainer 
        // These Leaflet-specific classes need to be targeted globally
        center={mapData.position} // Delhi
            zoom={mapData.zoom}
            style={{ height: "700px", width: "100%" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <GeoJSON 
          data={roads_with_rqi} 
          pointToLayer={pointToLayer} 
        />
        <Legend />
      </MapContainer>
    </div>
    </div>
   </div>
  );
};

export default RoadQualityMap;