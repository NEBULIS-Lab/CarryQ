import React from "react";
import { SENSOR_KEYS, SENSOR_LABELS } from "./workcellViews.js";

export default function CameraFeedLabels({ onSelect, view }) {
  return <div className="sensor-feed-labels" role="group" aria-label="Enlarge a synchronized camera view">
    {SENSOR_KEYS.map((key, index) => (
      <button key={key} type="button" aria-label={SENSOR_LABELS[index]} aria-pressed={view === key}
        onClick={() => onSelect(view === key ? "overview" : key)}>
        <span>{SENSOR_LABELS[index]}</span>
      </button>
    ))}
  </div>;
}
