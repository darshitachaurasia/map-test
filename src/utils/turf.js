import * as turf from "@turf/turf";

// Given: road GeoJSON (LineString/MultiLineString) and pin array [{lat, lng, score}]
export const mapPinsToRoads = (pins, roadsGeoJSON) => {
  return pins.map((pin) => {
    const point = turf.point([pin.lng, pin.lat]);
    let nearestRoad = null;
    let minDist = Infinity;

    roadsGeoJSON.features.forEach((road) => {
      const snap = turf.nearestPointOnLine(road, point);
      const dist = snap.properties.dist; // distance in km
      if (dist < minDist) {
        minDist = dist;
        nearestRoad = road;
      }
    });

    return {
      ...pin,
      nearestRoadId: nearestRoad?.properties?.osm_id,
      distance: minDist,
    };
  });
};
