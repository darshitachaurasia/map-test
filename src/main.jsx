import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import RoadQualityMap from "./RQI.jsx";

const root = ReactDOM.createRoot(document.getElementById("root"));

if (import.meta.env.MODE === "development") {
  root.render(<RoadQualityMap />);
} else {
  root.render(
    <React.StrictMode>
      <RoadQualityMap />
    </React.StrictMode>
  );
}
