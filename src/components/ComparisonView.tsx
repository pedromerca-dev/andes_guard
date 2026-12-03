"use client";

import { useEffect, useRef, useState } from "react";
import maplibregl, { Map as MapLibreMap, GeoJSONSource } from "maplibre-gl";
import { Play, Pause, SkipBack, SkipForward, Info, Layers3 } from "lucide-react";

type Variable = "temperature" | "humidity" | "wind";
type Forecast = {
  source: string;
  resolutionKm: number;
  timesUTC: string[];
  grid: { rows: number; cols: number; latitudes: number[]; longitudes: number[] };
  temperatureC: number[][][];
  humidityPct: number[][][];
  windSpeed: number[][][];
};

const variableMeta: Record<Variable, { label: string; unit: string; description: string }> = {
  temperature: { label: "Temperatura", unit: "°C", description: "Temperatura a 2 m del suelo" },
  humidity: { label: "Humedad relativa", unit: "%", description: "Humedad relativa a 2 m del suelo" },
  wind: { label: "Velocidad del viento", unit: "m/s", description: "Magnitud calculada a partir de U y V" },
};

function gridFeatures(forecast: Forecast, variable: Variable, index: number) {
  const values = variable === "temperature" ? forecast.temperatureC[index] : variable === "humidity" ? forecast.humidityPct[index] : forecast.windSpeed[index];
  const lats = forecast.grid.latitudes;
  const lons = forecast.grid.longitudes;
  const latStep = Math.abs(lats[1] - lats[0]);
  const lonStep = Math.abs(lons[1] - lons[0]);
  const features: any[] = [];
  for (let row = 0; row < lats.length; row++) {
    for (let col = 0; col < lons.length; col++) {
      const lat = lats[row], lon = lons[col];
      const value = values[row][col];
      const south = lat - latStep / 2, north = lat + latStep / 2;
      const west = lon - lonStep / 2, east = lon + lonStep / 2;
      features.push({
        type: "Feature",
        properties: { value, row, col },
        geometry: { type: "Polygon", coordinates: [[[west, south], [east, south], [east, north], [west, north], [west, south]]] },
      });
    }
  }
  return { type: "FeatureCollection", features } as any;
}

function colorExpression(variable: Variable): any {
  if (variable === "temperature") return ["interpolate", ["linear"], ["get", "value"], -5, "#2563eb", 0, "#60a5fa", 5, "#a7f3d0", 10, "#86efac", 15, "#facc15", 20, "#fb923c", 25, "#dc2626"];
  if (variable === "humidity") return ["interpolate", ["linear"], ["get", "value"], 0, "#f7fbff", 25, "#c6dbef", 50, "#6baed6", 75, "#2171b5", 100, "#08306b"];
  return ["interpolate", ["linear"], ["get", "value"], 0, "#f7fcf5", 2, "#c7e9c0", 4, "#74c476", 7, "#238b45", 12, "#00441b"];
}

function formatTime(raw: string) {
  const year = Number(raw.slice(0, 4)), month = Number(raw.slice(4, 6)) - 1, day = Number(raw.slice(6, 8)), hour = Number(raw.slice(8, 10));
  const utc = new Date(Date.UTC(year, month, day, hour));
  const peru = new Date(utc.getTime() - 5 * 60 * 60 * 1000);
  const date = peru.toLocaleDateString("es-PE", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
  const time = peru.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });
  return { utc: `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)} ${raw.slice(8, 10)}:00 UTC`, peru: `${date} · ${time} Perú` };
}

export default function ComparisonView() {
  const gfsContainer = useRef<HTMLDivElement>(null);
  const modelContainer = useRef<HTMLDivElement>(null);
  const gfsMap = useRef<MapLibreMap | null>(null);
  const modelMap = useRef<MapLibreMap | null>(null);
  const syncing = useRef(false);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [wrfGrid, setWrfGrid] = useState<any>(null);
  const [variable, setVariable] = useState<Variable>("temperature");
  const [timeIndex, setTimeIndex] = useState(0);
  const [mapsReady, setMapsReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/data/gfs-forecast.json").then(response => { if (!response.ok) throw new Error("GFS no disponible"); return response.json(); }),
      fetch("/data/wrf-grid.geojson").then(response => { if (!response.ok) throw new Error("Grilla WRF no disponible"); return response.json(); }),
    ]).then(([gfs, wrf]) => {
      if (cancelled) return;
      setForecast(gfs);
      setWrfGrid(wrf);
    }).catch(() => setLoadError("No se pudieron cargar los archivos del dataset. Verifica public/data/gfs-forecast.json y wrf-grid.geojson."));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!gfsContainer.current || !modelContainer.current || gfsMap.current || modelMap.current) return;
    const makeMap = (container: HTMLDivElement) => new maplibregl.Map({
      container,
      style: { version: 8, sources: { satellite: { type: "raster", tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"], tileSize: 256, attribution: "Tiles © Esri" } }, layers: [{ id: "satellite-base", type: "raster", source: "satellite" }] },
      center: [-77.57, -9.34], zoom: 8.1, minZoom: 6, maxZoom: 14,
    });
    const left = makeMap(gfsContainer.current);
    const right = makeMap(modelContainer.current);
    gfsMap.current = left;
    modelMap.current = right;
    const resizeObserver = new ResizeObserver(() => { left.resize(); right.resize(); });
    resizeObserver.observe(gfsContainer.current);
    resizeObserver.observe(modelContainer.current);
    left.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    right.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    const sync = (source: MapLibreMap, target: MapLibreMap) => source.on("move", () => {
      const from = source.getCenter();
      const to = target.getCenter();
      if (Math.abs(from.lng - to.lng) < 0.00001 && Math.abs(from.lat - to.lat) < 0.00001 && Math.abs(source.getZoom() - target.getZoom()) < 0.001) return;
      if (syncing.current) return;
      syncing.current = true;
      target.jumpTo({ center: from, zoom: source.getZoom(), bearing: source.getBearing(), pitch: source.getPitch() });
      window.requestAnimationFrame(() => { syncing.current = false; });
    });
    sync(left, right);
    sync(right, left);
    let readyCount = 0;
    const ready = () => {
      readyCount += 1;
      if (readyCount === 2) setMapsReady(true);
    };
    left.on("load", () => {
      left.addSource("gfs-grid", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      left.addLayer({ id: "gfs-fill", type: "fill", source: "gfs-grid", paint: { "fill-color": colorExpression("temperature"), "fill-opacity": 0.66 } });
      left.addLayer({ id: "gfs-line", type: "line", source: "gfs-grid", paint: { "line-color": "#ffffff", "line-opacity": 0.72, "line-width": 0.8 } });
      ready();
    });
    right.on("load", () => {
      right.addSource("wrf-grid", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      right.addLayer({ id: "wrf-line", type: "line", source: "wrf-grid", paint: { "line-color": "#f8fafc", "line-opacity": 0.92, "line-width": 0.65 } });
      ready();
    });
    return () => {
      resizeObserver.disconnect();
      left.remove(); right.remove();
      gfsMap.current = null; modelMap.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapsReady || !forecast || !wrfGrid) return;
    const source = gfsMap.current?.getSource("gfs-grid") as GeoJSONSource | undefined;
    if (source) source.setData(gridFeatures(forecast, variable, timeIndex));
    const gridSource = modelMap.current?.getSource("wrf-grid") as GeoJSONSource | undefined;
    if (gridSource) gridSource.setData(wrfGrid);
    gfsMap.current?.setPaintProperty("gfs-fill", "fill-color", colorExpression(variable));
  }, [mapsReady, forecast, wrfGrid, variable, timeIndex]);

  useEffect(() => {
    if (!playing || !forecast) return;
    const timer = window.setInterval(() => setTimeIndex(current => current >= forecast.timesUTC.length - 1 ? 0 : current + 1), 900);
    return () => window.clearInterval(timer);
  }, [playing, forecast]);

  useEffect(() => { if (forecast && timeIndex >= forecast.timesUTC.length) setTimeIndex(forecast.timesUTC.length - 1); }, [forecast, timeIndex]);

  const selectedTime = forecast ? formatTime(forecast.timesUTC[timeIndex]) : null;
  const meta = variableMeta[variable];

  return <section className="comparison-view">
    <div className="comparison-intro">
      <div><span className="eyebrow">MISMA VARIABLE · MISMA HORA · MISMA ZONA</span><h2>Comparación de resolución</h2><p>La vista izquierda utiliza los valores originales de test.npz. La derecha muestra el dominio y la grilla objetivo WRF, sin simular predicciones.</p></div>
      <div className="comparison-source"><Layers3 size={16}/><span>Entrada oficial de competencia</span></div>
    </div>

    <div className="comparison-controls">
      <div className="comparison-variable-tabs" role="group" aria-label="Variable meteorológica">
        <button className={variable === "temperature" ? "selected" : ""} onClick={() => setVariable("temperature")}>Temperatura</button>
        <button className={variable === "humidity" ? "selected" : ""} onClick={() => setVariable("humidity")}>Humedad</button>
        <button className={variable === "wind" ? "selected" : ""} onClick={() => setVariable("wind")}>Viento</button>
      </div>
      <div className="comparison-time-label"><strong>{selectedTime?.peru ?? "Cargando fecha…"}</strong><span>{selectedTime?.utc ?? ""}</span></div>
    </div>

    <div className="comparison-panels">
      <article className="comparison-card">
        <div className="comparison-card-heading"><div><span className="comparison-kicker">ENTRADA</span><h3>GFS original</h3><p>17 × 13 celdas · ~27 km</p></div><span className="comparison-badge available">Datos disponibles</span></div>
        <div className="comparison-map"><div ref={gfsContainer} className="comparison-map-canvas"/><span className="comparison-map-label">GFS · {meta.label}</span><div className="comparison-legend"><span>{meta.label} ({meta.unit})</span><div className={`comparison-gradient ${variable}`}/><small>{variable === "temperature" ? "Frío" : variable === "humidity" ? "Menor" : "Débil"}<span>{variable === "temperature" ? "Cálido" : variable === "humidity" ? "Mayor" : "Intenso"}</span></small></div></div>
        <div className="comparison-card-footer"><span>Fuente: Kaggle · test.npz</span><strong>Resolución ~27 km</strong></div>
      </article>

      <article className="comparison-card model-card">
        <div className="comparison-card-heading"><div><span className="comparison-kicker">SALIDA OBJETIVO</span><h3>ANDES GUARD · WRF</h3><p>70 × 35 celdas · 3 km</p></div><span className="comparison-badge pending">Modelo pendiente</span></div>
        <div className="comparison-map"><div ref={modelContainer} className="comparison-map-canvas"/><span className="comparison-map-label">GRILLA OBJETIVO · 3 KM</span><div className="model-pending-overlay"><div className="model-pending-icon"><Layers3 size={21}/></div><strong>Predicción aún no disponible</strong><p>La grilla WRF está delimitada. Aquí aparecerá la salida real del modelo cuando se integre.</p></div></div>
        <div className="comparison-card-footer"><span>Dominio y coordenadas: static.npz</span><strong>Sin valores simulados</strong></div>
      </article>
    </div>

    <div className="comparison-timeline">
      <div className="comparison-playback"><button type="button" className="comparison-play-button" onClick={() => setPlaying(value => !value)} disabled={!forecast} aria-label={playing ? "Pausar" : "Reproducir"}>{playing ? <Pause size={16}/> : <Play size={16}/>}</button><button type="button" className="comparison-step" onClick={() => { setPlaying(false); setTimeIndex(value => Math.max(0, value - 1)); }} disabled={!forecast || timeIndex === 0} aria-label="Registro anterior"><SkipBack size={15}/></button><button type="button" className="comparison-step" onClick={() => { setPlaying(false); setTimeIndex(value => Math.min((forecast?.timesUTC.length ?? 1) - 1, value + 1)); }} disabled={!forecast || timeIndex >= (forecast?.timesUTC.length ?? 1) - 1} aria-label="Registro siguiente"><SkipForward size={15}/></button></div>
      <div className="comparison-range-wrap"><div className="comparison-range-caption"><strong>Recorrido temporal del dataset</strong><span>{forecast ? `${timeIndex + 1} / ${forecast.timesUTC.length} registros` : "Cargando registros…"}</span></div><input type="range" min="0" max={Math.max(0, (forecast?.timesUTC.length ?? 1) - 1)} step="1" value={timeIndex} disabled={!forecast} onChange={event => { setPlaying(false); setTimeIndex(Number(event.target.value)); }} aria-label="Seleccionar registro temporal"/><small>El avance recorre los registros disponibles; no presupone que todos estén separados por una hora.</small></div>
    </div>

    <div className="comparison-note"><Info size={16}/><p><strong>Lectura correcta:</strong> GFS es la entrada de baja resolución. WRF de 3 km es la resolución objetivo del entrenamiento; el archivo test.npz no contiene valores WRF reales. El panel derecho se activará cuando exista una predicción producida por ANDES GUARD.</p></div>
    {loadError && <div className="comparison-error">{loadError}</div>}
  </section>;
}
