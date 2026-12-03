"use client";

import { useCallback, useMemo, useState } from "react";
import {
  Activity, Bell, ChevronDown, CloudSun, Droplets, LayoutDashboard,
  Map, MapPin, Mountain, Settings, Sprout, Thermometer, Wind, Leaf,
  CalendarDays, Menu, Search, ArrowUpRight, ShieldAlert, Clock3
} from "lucide-react";
import ClimateMap from "./ClimateMap";

type Layer = "temperature" | "humidity" | "wind" | "elevation";

export default function Dashboard() {
  const [layer, setLayer] = useState<Layer>("temperature");
  const [timeIndex, setTimeIndex] = useState(0);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [selectedCell, setSelectedCell] = useState<{lat:number;lon:number;value:number;row:number;col:number;altitude?:number}|null>(null);

  const selectCell = useCallback((cell: {lat:number;lon:number;value:number;row:number;col:number;altitude?:number}|null) => setSelectedCell(cell), []);

  const layerLabel = useMemo(() => ({
    temperature: "Temperatura",
    humidity: "Humedad relativa",
    wind: "Velocidad del viento",
    elevation: "Altitud"
  }[layer]), [layer]);

  const timeLabel = new Date("2024-07-02T00:00:00Z");
  timeLabel.setUTCHours(timeLabel.getUTCHours() + timeIndex);
  const localTime = new Date(timeLabel.getTime() - 5 * 60 * 60 * 1000);
  const timeText = localTime.toLocaleString("es-PE", {
    timeZone: "UTC", day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: false
  });

  return (
    <main className="app-shell">
      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Leaf size={21} /></div>
          <div><strong>ANDES GUARD</strong><span>CLIMATE INTELLIGENCE</span></div>
        </div>
        <div className="nav-caption">MENÚ PRINCIPAL</div>
        <nav className="nav-list">
          <a className="nav-item active" href="#"><LayoutDashboard size={18}/>Dashboard</a>
          <a className="nav-item" href="#mapa"><Map size={18}/>Mapa climático</a>
          <a className="nav-item" href="#terrenos"><Sprout size={18}/>Mis terrenos</a>
          <a className="nav-item" href="#alertas"><Bell size={18}/>Alertas <span className="nav-count">0</span></a>
          <a className="nav-item" href="#asistente"><Activity size={18}/>Asistente IA</a>
        </nav>
        <div className="sidebar-bottom">
          <div className="nav-caption">CUENTA</div>
          <a className="nav-item" href="#configuracion"><Settings size={18}/>Configuración</a>
          <div className="profile-card">
            <div className="avatar">AG</div>
            <div><strong>Agricultor</strong><span>Cuenta de demostración</span></div>
          </div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <button className="mobile-toggle icon-button" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Abrir menú"><Menu size={20}/></button>
          <div className="breadcrumb"><span>Workspace</span><b>/</b><strong>Dashboard</strong></div>
          <div className="top-actions">
            <div className="location-chip"><MapPin size={16}/><span>Cordillera Blanca</span><ChevronDown size={14}/></div>
            <button className="icon-button notification" aria-label="Notificaciones"><Bell size={18}/><i/></button>
            <div className="top-avatar">AG</div>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">CENTRO DE MONITOREO AGRÍCOLA</div>
              <h1>Buenos días, agricultor <span>☀️</span></h1>
              <p>Monitorea las condiciones climáticas de tu zona y anticipa posibles riesgos.</p>
            </div>
            <div className="date-pill"><CalendarDays size={16}/>Histórico · 02 jul – 04 ago 2024</div>
          </div>

          <div className="notice">
            <div className="notice-icon"><CloudSun size={18}/></div>
            <div><strong>Vista de datos de competencia</strong><span>Se muestra GFS histórico de prueba. Aún no es una predicción del modelo ANDES GUARD.</span></div>
            <span className="notice-tag">GFS · 27 km</span>
          </div>

          <div className="kpi-grid">
            <article className="kpi-card">
              <div className="kpi-top"><span>Temperatura GFS</span><span className="kpi-icon amber"><Thermometer size={18}/></span></div>
              <strong>{selectedCell && layer==="temperature" ? selectedCell.value.toFixed(1) : "--"}<small> °C</small></strong><p>GFS original · ~27 km</p>
            </article>
            <article className="kpi-card">
              <div className="kpi-top"><span>Humedad relativa</span><span className="kpi-icon blue"><Droplets size={18}/></span></div>
              <strong>{selectedCell && layer==="humidity" ? selectedCell.value.toFixed(1) : "--"}<small> %</small></strong><p>GFS original · ~27 km</p>
            </article>
            <article className="kpi-card">
              <div className="kpi-top"><span>Velocidad del viento</span><span className="kpi-icon slate"><Wind size={18}/></span></div>
              <strong>{selectedCell && layer==="wind" ? selectedCell.value.toFixed(1) : "--"}<small> m/s</small></strong><p>GFS original · ~27 km</p>
            </article>
            <article className="kpi-card">
              <div className="kpi-top"><span>Altitud del terreno</span><span className="kpi-icon green"><Mountain size={18}/></span></div>
              <strong>{selectedCell?.altitude !== undefined ? Math.round(selectedCell.altitude).toLocaleString("es-PE") : "--"}<small> m</small></strong><p>Modelo digital de elevación</p>
            </article>
          </div>

          <section className="map-section" id="mapa">
            <div className="section-heading">
              <div><h2>Mapa climático</h2><p>Explora las condiciones meteorológicas sobre el relieve andino.</p></div>
              <div className="map-status"><span className="status-dot"/>Datos de prueba disponibles</div>
            </div>
            <div className="map-layout">
              <div className="map-main">
                <div className="map-toolbar">
                  <div className="layer-tabs">
                    <button className={layer==="temperature"?"selected":""} onClick={()=>{setLayer("temperature");setSelectedCell(null);}}><Thermometer size={15}/>Temperatura</button>
                    <button className={layer==="humidity"?"selected":""} onClick={()=>{setLayer("humidity");setSelectedCell(null);}}><Droplets size={15}/>Humedad</button>
                    <button className={layer==="wind"?"selected":""} onClick={()=>{setLayer("wind");setSelectedCell(null);}}><Wind size={15}/>Viento</button>
                    <button className={layer==="elevation"?"selected":""} onClick={()=>{setLayer("elevation");setSelectedCell(null);}}><Mountain size={15}/>Relieve</button>
                  </div>
                  <span className="resolution-label">{layer==="elevation"?"DEM · 3 KM":"GFS · 27 KM"}</span>
                </div>
                <ClimateMap
                  layer={layer}
                  timeIndex={timeIndex}
                  onSelectCell={selectCell}
                />
                <div className="time-control">
                  <div><strong>Hora del pronóstico</strong><span>Selecciona una de las 792 horas disponibles · UTC</span></div>
                  <input aria-label="Hora del pronóstico" type="range" min="0" max="791" step="1" value={timeIndex} onChange={(e)=>{setTimeIndex(Number(e.target.value));setSelectedCell(null);}} />
                  <strong>{timeIndex + 1} / 792</strong>
                </div>
                <div className="map-footer">
                  <span><span className="legend-gradient"/> {layerLabel} · {layer==="temperature"?"°C":layer==="humidity"?"%":layer==="wind"?"m/s":"m"}</span>
                  <span>*Resolución de destino WRF. La capa térmica actual es GFS de ~27 km.</span>
                </div>
              </div>
              <aside className="detail-panel">
                <div className="detail-title"><div><span className="eyebrow">DETALLE DE CELDA</span><h3>Condiciones locales</h3></div><MapPin size={18}/></div>
                {selectedCell ? (
                  <>
                    <div className="selected-value">{selectedCell.value.toFixed(1)}<small> {layer==="temperature"?"°C":layer==="humidity"?"%":layer==="wind"?"m/s":"m"}</small></div>
                    <p className="muted">Valor de {layerLabel.toLowerCase()}</p>
                    <div className="detail-row"><span>Latitud</span><b>{selectedCell.lat.toFixed(4)}°</b></div>
                    <div className="detail-row"><span>Longitud</span><b>{selectedCell.lon.toFixed(4)}°</b></div>
                    <div className="detail-row"><span>Fila / columna</span><b>{selectedCell.row} / {selectedCell.col}</b></div>
                    {selectedCell.altitude !== undefined && <div className="detail-row"><span>Altitud DEM</span><b>{Math.round(selectedCell.altitude)} m</b></div>}
                  </>
                ) : (
                  <div className="empty-selection"><div className="empty-icon"><MapPin size={22}/></div><strong>Selecciona una celda</strong><p>Haz clic sobre el mapa para consultar sus coordenadas y valor meteorológico.</p></div>
                )}
                <div className="source-box"><ShieldAlert size={16}/><span>Datos de prueba. No usar para decisiones agrícolas reales.</span></div>
              </aside>
            </div>
          </section>

          <div className="bottom-grid">
            <section className="panel" id="terrenos">
              <div className="panel-heading"><div><h3>Mis terrenos</h3><p>Ubicaciones agrícolas monitoreadas</p></div><button className="text-button">Ver todos <ArrowUpRight size={14}/></button></div>
              <div className="empty-inline"><Sprout size={20}/><span>Aún no tienes terrenos registrados.</span><button>Agregar terreno</button></div>
            </section>
            <section className="panel" id="alertas">
              <div className="panel-heading"><div><h3>Alertas recientes</h3><p>Condiciones que requieren atención</p></div><button className="text-button">Ver alertas <ArrowUpRight size={14}/></button></div>
              <div className="empty-inline"><Bell size={20}/><span>No hay alertas calculadas.</span></div>
            </section>
          </div>
          <footer className="footer"><span>ANDES GUARD · MVP Hackathon IA PUCP 2026</span><span><Clock3 size={13}/> Dataset de prueba: julio–agosto 2024 · UTC−5</span></footer>
        </div>
      </section>
    </main>
  );
}
