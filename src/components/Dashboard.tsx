"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, CSSProperties, KeyboardEvent, ReactNode } from "react";
import {
  Activity, Bell, ChevronDown, CloudSun, Droplets, LayoutDashboard,
  Map, MapPin, Mountain, Settings, Sprout, Thermometer, Wind, Leaf,
  CalendarDays, Menu, ArrowUpRight, ShieldAlert, Clock3, Plus, X,
  Send, CheckCircle2, Trash2, GitCompareArrows
} from "lucide-react";
import ClimateMap from "./ClimateMap";
import ComparisonView from "./ComparisonView";

type Layer = "temperature" | "humidity" | "wind" | "elevation";
type View = "dashboard" | "comparador" | "terrenos" | "alertas" | "asistente" | "configuracion";
type Cell = { lat:number; lon:number; value:number; row:number; col:number; altitude?:number };
type Terrain = { id:number; name:string; crop:string; area:string; location:string };
type ChatMessage = { role:"assistant"|"user"; text:string };

const WELCOME_MESSAGE = "Hola. Soy ANDES GUARD AI. Puedo ayudarte a interpretar las variables meteorológicas, los datos GFS, el relieve y las condiciones climáticas de la Cordillera Blanca.";

const navItems: { id:View|"mapa"; label:string; icon:typeof LayoutDashboard }[] = [
  { id:"dashboard", label:"Dashboard", icon:LayoutDashboard },
  { id:"mapa", label:"Mapa climático", icon:Map },
  { id:"comparador", label:"Comparador", icon:GitCompareArrows },
  { id:"terrenos", label:"Mis terrenos", icon:Sprout },
  { id:"alertas", label:"Alertas", icon:Bell },
  { id:"asistente", label:"Asistente IA", icon:Activity },
];

export default function Dashboard() {
  const [layer, setLayer] = useState<Layer>("temperature");
  const [timeIndex, setTimeIndex] = useState(0);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [selectedCell, setSelectedCell] = useState<Cell|null>(null);
  const [activeView, setActiveView] = useState<View>("dashboard");
  const [activeNav, setActiveNav] = useState<View|"mapa">("dashboard");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [terrainModal, setTerrainModal] = useState(false);
  const [terrainName, setTerrainName] = useState("");
  const [terrainCrop, setTerrainCrop] = useState("");
  const [terrainArea, setTerrainArea] = useState("");
  const [terrainLocation, setTerrainLocation] = useState("");
  const [terrains, setTerrains] = useState<Terrain[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role:"assistant", text:WELCOME_MESSAGE }
  ]);
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [units, setUnits] = useState("metric");
  const [searchText, setSearchText] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);

  const selectCell = useCallback((cell:Cell|null) => setSelectedCell(cell), []);
  const layerLabel = useMemo(() => ({
    temperature:"Temperatura", humidity:"Humedad relativa", wind:"Velocidad del viento", elevation:"Altitud"
  }[layer]), [layer]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, assistantLoading, activeView]);

  const navigate = (id:View|"mapa") => {
    setActiveNav(id);
    setMobileMenu(false);
    setNotificationsOpen(false);
    setLocationOpen(false);
    if (id === "mapa") {
      setActiveView("dashboard");
      window.setTimeout(() => document.getElementById("mapa")?.scrollIntoView({ behavior:"smooth", block:"start" }), 0);
      return;
    }
    setActiveView(id);
    window.scrollTo({ top:0, behavior:"smooth" });
  };

  const addTerrain = (event:FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!terrainName.trim() || !terrainCrop.trim() || !terrainArea.trim()) return;
    setTerrains(current => [...current, {
      id:Date.now(), name:terrainName.trim(), crop:terrainCrop.trim(), area:terrainArea.trim(),
      location:terrainLocation.trim() || "Cordillera Blanca"
    }]);
    setTerrainName(""); setTerrainCrop(""); setTerrainArea(""); setTerrainLocation(""); setTerrainModal(false);
  };

  const sendMessage = async (event:FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const question = chatInput.trim();
    if (!question || assistantLoading) return;
    const previousMessages = messages;
    setMessages(current => [...current, { role:"user", text:question }]);
    setChatInput("");
    setAssistantLoading(true);
    try {
      const response = await fetch("/api/assistant", {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          question,
          history:previousMessages.filter(message => message.text !== WELCOME_MESSAGE).slice(-8).map(message => ({role:message.role,content:message.text})),
          context:{
            layer:layerLabel,
            timeIndex,
            selectedCell:selectedCell ? {latitude:Number(selectedCell.lat.toFixed(4)),longitude:Number(selectedCell.lon.toFixed(4)),value:selectedCell.value,row:selectedCell.row,column:selectedCell.col,altitudeMeters:selectedCell.altitude ?? null} : null
          }
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo consultar el asistente.");
      setMessages(current => [...current, {role:"assistant",text:data.answer}]);
    } catch (error) {
      setMessages(current => [...current, {role:"assistant",text:error instanceof Error ? error.message : "No se pudo conectar con ANDES GUARD AI."}]);
    } finally {
      setAssistantLoading(false);
    }
  };

  const pageTitle = activeView === "comparador" ? "Comparador GFS / ANDES GUARD" : activeView === "terrenos" ? "Mis terrenos" : activeView === "alertas" ? "Alertas" : activeView === "asistente" ? "Asistente IA" : activeView === "configuracion" ? "Configuración" : "Dashboard";

  return (
    <main className="app-shell">
      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand"><div className="brand-mark"><Leaf size={21}/></div><div><strong>ANDES GUARD</strong><span>CLIMATE INTELLIGENCE</span></div></div>
        <div className="nav-caption">MENÚ PRINCIPAL</div>
        <nav className="nav-list">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return <button key={item.id} type="button" className={`nav-item ${active ? "active" : ""}`} style={{border:0,background:active ? undefined : "transparent",width:"100%",textAlign:"left",cursor:"pointer"}} onClick={() => navigate(item.id)}><Icon size={18}/>{item.label}{item.id === "alertas" && <span className="nav-count">0</span>}</button>;
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="nav-caption">CUENTA</div>
          <button type="button" className={`nav-item ${activeNav === "configuracion" ? "active" : ""}`} style={{border:0,background:activeView === "configuracion" ? undefined : "transparent",width:"100%",textAlign:"left",cursor:"pointer"}} onClick={() => navigate("configuracion")}><Settings size={18}/>Configuración</button>
          <div className="profile-card"><div className="avatar">AG</div><div><strong>Agricultor</strong><span>Cuenta de demostración</span></div></div>
        </div>
      </aside>
      {mobileMenu && <button type="button" className="mobile-nav-backdrop" aria-label="Cerrar menú" onClick={() => setMobileMenu(false)} />}

      <section className="main-area">
        <header className="topbar">
          <button className="mobile-toggle icon-button" onClick={() => setMobileMenu(!mobileMenu)} aria-label={mobileMenu ? "Cerrar menú" : "Abrir menú"} aria-expanded={mobileMenu}><Menu size={20}/></button>
          <div className="breadcrumb"><span>Workspace</span><b>/</b><strong>{pageTitle}</strong></div>
          <div className="top-actions">
            <div style={{position:"relative"}}>
              <button type="button" className="location-chip" onClick={() => setLocationOpen(!locationOpen)} aria-expanded={locationOpen}><MapPin size={16}/><span>Cordillera Blanca</span><ChevronDown size={14}/></button>
              {locationOpen && <div style={popoverStyle}><strong>Zona de monitoreo</strong><p style={smallMuted}>Dominio geográfico disponible en esta demostración.</p><div style={selectedOptionStyle}><CheckCircle2 size={15}/>Cordillera Blanca</div></div>}
            </div>
            <div style={{position:"relative"}}>
              <button className="icon-button notification" aria-label="Notificaciones" onClick={() => setNotificationsOpen(!notificationsOpen)} aria-expanded={notificationsOpen}><Bell size={18}/>{notificationsEnabled && <i/>}</button>
              {notificationsOpen && <div style={{...popoverStyle, right:0, width:270}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><strong>Notificaciones</strong><button type="button" onClick={() => setNotificationsOpen(false)} style={closeButtonStyle}><X size={15}/></button></div><div style={{padding:"17px 0 5px",display:"flex",gap:9,color:"#87938a",fontSize:11}}><Bell size={17}/><span>No tienes notificaciones. Las alertas aparecerán aquí cuando estén habilitadas.</span></div></div>}
            </div>
            <div className="top-avatar">AG</div>
          </div>
        </header>

        {activeView === "dashboard" && <div className="content">
          <div className="page-heading"><div><div className="eyebrow">CENTRO DE MONITOREO AGRÍCOLA</div><h1>Buenos días, agricultor <span>☀️</span></h1><p>Monitorea las condiciones climáticas de tu zona y anticipa posibles riesgos.</p></div><div className="date-pill"><CalendarDays size={16}/>Histórico · 02 jul – 04 ago 2024</div></div>
          <div className="notice"><div className="notice-icon"><CloudSun size={18}/></div><div><strong>Vista de datos de competencia</strong><span>Se muestra GFS histórico de prueba. Aún no es una predicción del modelo ANDES GUARD.</span></div><span className="notice-tag">GFS · 27 km</span></div>
          <div className="kpi-grid">
            <article className="kpi-card"><div className="kpi-top"><span>Temperatura GFS</span><span className="kpi-icon amber"><Thermometer size={18}/></span></div><strong>{selectedCell && layer === "temperature" ? selectedCell.value.toFixed(1) : "--"}<small> °C</small></strong><p>GFS original · ~27 km</p></article>
            <article className="kpi-card"><div className="kpi-top"><span>Humedad relativa</span><span className="kpi-icon blue"><Droplets size={18}/></span></div><strong>{selectedCell && layer === "humidity" ? selectedCell.value.toFixed(1) : "--"}<small> %</small></strong><p>GFS original · ~27 km</p></article>
            <article className="kpi-card"><div className="kpi-top"><span>Velocidad del viento</span><span className="kpi-icon slate"><Wind size={18}/></span></div><strong>{selectedCell && layer === "wind" ? selectedCell.value.toFixed(1) : "--"}<small> m/s</small></strong><p>GFS original · ~27 km</p></article>
            <article className="kpi-card"><div className="kpi-top"><span>Altitud del terreno</span><span className="kpi-icon green"><Mountain size={18}/></span></div><strong>{selectedCell?.altitude !== undefined ? Math.round(selectedCell.altitude).toLocaleString("es-PE") : "--"}<small> m</small></strong><p>Modelo digital de elevación</p></article>
          </div>
          <section className="map-section" id="mapa">
            <div className="section-heading"><div><h2>Mapa climático</h2><p>Explora las condiciones meteorológicas sobre el relieve andino.</p></div><div className="map-status"><span className="status-dot"/>Datos de prueba disponibles</div></div>
            <div className="map-layout">
              <div className="map-main"><div className="map-toolbar"><div className="layer-tabs">
                <button className={layer === "temperature" ? "selected" : ""} onClick={() => {setLayer("temperature");setSelectedCell(null);}}><Thermometer size={15}/>Temperatura</button>
                <button className={layer === "humidity" ? "selected" : ""} onClick={() => {setLayer("humidity");setSelectedCell(null);}}><Droplets size={15}/>Humedad</button>
                <button className={layer === "wind" ? "selected" : ""} onClick={() => {setLayer("wind");setSelectedCell(null);}}><Wind size={15}/>Viento</button>
                <button className={layer === "elevation" ? "selected" : ""} onClick={() => {setLayer("elevation");setSelectedCell(null);}}><Mountain size={15}/>Relieve</button>
              </div><span className="resolution-label">{layer === "elevation" ? "DEM · 3 KM" : "GFS · 27 KM"}</span></div>
              <ClimateMap layer={layer} timeIndex={timeIndex} onSelectCell={selectCell}/>
              <div className="time-control"><div><strong>Hora del pronóstico</strong><span>Selecciona una de las 792 horas disponibles · UTC</span></div><input aria-label="Hora del pronóstico" type="range" min="0" max="791" step="1" value={timeIndex} onChange={e => {setTimeIndex(Number(e.target.value));setSelectedCell(null);}}/><strong>{timeIndex + 1} / 792</strong></div>
              <div className="map-footer"><span><span className="legend-gradient"/> {layerLabel} · {layer === "temperature" ? "°C" : layer === "humidity" ? "%" : layer === "wind" ? "m/s" : "m"}</span><span>*La capa térmica actual es GFS de ~27 km.</span></div></div>
              <aside className="detail-panel"><div className="detail-title"><div><span className="eyebrow">DETALLE DE CELDA</span><h3>Condiciones locales</h3></div><MapPin size={18}/></div>
                {selectedCell ? <><div className="selected-value">{selectedCell.value.toFixed(1)}<small> {layer === "temperature" ? "°C" : layer === "humidity" ? "%" : layer === "wind" ? "m/s" : "m"}</small></div><p className="muted">Valor de {layerLabel.toLowerCase()}</p><div className="detail-row"><span>Latitud</span><b>{selectedCell.lat.toFixed(4)}°</b></div><div className="detail-row"><span>Longitud</span><b>{selectedCell.lon.toFixed(4)}°</b></div><div className="detail-row"><span>Fila / columna</span><b>{selectedCell.row} / {selectedCell.col}</b></div>{selectedCell.altitude !== undefined && <div className="detail-row"><span>Altitud DEM</span><b>{Math.round(selectedCell.altitude)} m</b></div>}</> : <div className="empty-selection"><div className="empty-icon"><MapPin size={22}/></div><strong>Selecciona una celda</strong><p>Haz clic sobre el mapa para consultar sus coordenadas y valor meteorológico.</p></div>}
                <div className="source-box"><ShieldAlert size={16}/><span>Datos de prueba. No usar para decisiones agrícolas reales.</span></div></aside>
            </div>
          </section>
          <div className="bottom-grid">
            <section className="panel" id="terrenos"><div className="panel-heading"><div><h3>Mis terrenos</h3><p>Ubicaciones agrícolas monitoreadas</p></div><button className="text-button" onClick={() => navigate("terrenos")}>Ver todos <ArrowUpRight size={14}/></button></div>
              {terrains.length ? <div style={{paddingTop:12}}>{terrains.slice(0,2).map(t => <div key={t.id} className="detail-row"><span>{t.name} · {t.crop}</span><b>{t.area} ha</b></div>)}</div> : <div className="empty-inline"><Sprout size={20}/><span>Aún no tienes terrenos registrados.</span><button onClick={() => setTerrainModal(true)}>Agregar terreno</button></div>}</section>
            <section className="panel" id="alertas"><div className="panel-heading"><div><h3>Alertas recientes</h3><p>Condiciones que requieren atención</p></div><button className="text-button" onClick={() => navigate("alertas")}>Ver alertas <ArrowUpRight size={14}/></button></div><div className="empty-inline"><Bell size={20}/><span>No hay alertas calculadas.</span></div></section>
          </div>
          <footer className="footer"><span>ANDES GUARD · MVP Hackathon IA PUCP 2026</span><span><Clock3 size={13}/> Dataset de prueba: julio–agosto 2024 · UTC−5</span></footer>
        </div>}

        {activeView === "comparador" && <div className="content"><PageHeading eyebrow="VALIDACIÓN DE RESOLUCIÓN" title="Comparador GFS vs. ANDES GUARD" description="Compara la entrada meteorológica GFS con la futura salida de superresolución en la misma hora y variable."/><ComparisonView/></div>}

        {activeView === "terrenos" && <div className="content"><PageHeading eyebrow="GESTIÓN AGRÍCOLA" title="Mis terrenos" description="Registra y organiza las parcelas que deseas monitorear."/><div className="panel" style={{marginTop:20}}><div className="panel-heading"><div><h3>Terrenos registrados</h3><p>Los registros se mantienen solo durante esta sesión de demostración.</p></div><button className="text-button" onClick={() => setTerrainModal(true)}><Plus size={15}/>Agregar terreno</button></div>
          {terrains.length === 0 ? <div className="empty-inline" style={{padding:"35px 5px"}}><Sprout size={22}/><span>Aún no hay terrenos. Registra tu primera parcela para probar el flujo.</span><button onClick={() => setTerrainModal(true)}>Agregar terreno</button></div> : <div style={{marginTop:16,overflowX:"auto"}}><table style={tableStyle}><thead><tr><th style={thStyle}>Nombre</th><th style={thStyle}>Cultivo</th><th style={thStyle}>Área (ha)</th><th style={thStyle}>Ubicación</th><th style={thStyle}>Acción</th></tr></thead><tbody>{terrains.filter(t => `${t.name} ${t.crop} ${t.location}`.toLowerCase().includes(searchText.toLowerCase())).map(t => <tr key={t.id}><td style={tdStyle}>{t.name}</td><td style={tdStyle}>{t.crop}</td><td style={tdStyle}>{t.area}</td><td style={tdStyle}>{t.location}</td><td style={tdStyle}><button aria-label="Eliminar terreno" style={iconActionStyle} onClick={() => setTerrains(list => list.filter(x => x.id !== t.id))}><Trash2 size={15}/></button></td></tr>)}</tbody></table></div>}</div><footer className="footer"><span>ANDES GUARD · Datos locales de demostración</span><span>{terrains.length} terreno(s) registrado(s)</span></footer></div>}

        {activeView === "alertas" && <div className="content"><PageHeading eyebrow="MONITOREO Y PREVENCIÓN" title="Alertas" description="Consulta las alertas generadas para tus zonas agrícolas."/><div className="panel" style={{marginTop:20}}><div className="panel-heading"><div><h3>Centro de alertas</h3><p>Las alertas se habilitarán cuando se conecten los datos y las reglas de riesgo.</p></div><span className="nav-count">0 activas</span></div><div className="empty-selection" style={{height:260}}><div className="empty-icon"><Bell size={22}/></div><strong>No hay alertas disponibles</strong><p>Esta demostración todavía no calcula riesgos meteorológicos ni genera notificaciones.</p></div><div className="source-box"><ShieldAlert size={16}/><span>No se están evaluando condiciones reales. No utilizar esta pantalla para tomar decisiones agrícolas.</span></div></div></div>}

        {activeView === "asistente" && <div className="content"><PageHeading eyebrow="INTELIGENCIA CLIMÁTICA" title="ANDES GUARD AI" description="Consulta e interpreta la información meteorológica de la Cordillera Blanca."/><div className="panel assistant-panel" style={{marginTop:20}}><div className="assistant-header"><div className="brand-mark"><Activity size={19}/></div><div style={{flex:1}}><strong style={{fontSize:13}}>ANDES GUARD AI</strong><div style={{fontSize:10,color:"#89958c",marginTop:3}}>Multi-proveedor · Fallback automático · Historial solo en esta sesión</div></div><span style={{fontSize:10,color:"#64736a",background:"#f1f4f1",padding:"6px 9px",borderRadius:20}}>AI Provider Manager</span></div><div className="assistant-messages">{messages.map((m,i) => <div key={i} className={`assistant-message ${m.role === "user" ? "user" : "bot"}`}><MessageContent text={m.text}/></div>)}{assistantLoading && <div className="assistant-message bot assistant-thinking"><span className="typing-dots"><i/><i/><i/></span>Analizando información climática…</div>}<div ref={chatEndRef}/></div><div className="assistant-context">Contexto actual: {layerLabel} · Índice temporal {timeIndex+1}/792 · {selectedCell ? `Celda ${selectedCell.row}, ${selectedCell.col}` : "Sin celda seleccionada"}</div>{messages.length === 1 && <div className="assistant-suggestions">
              <span>Consultas sugeridas</span>
              <button type="button" onClick={() => setChatInput("¿Dónde se encuentra la Cordillera Blanca?")}>Ubicación de la Cordillera Blanca</button>
              <button type="button" onClick={() => setChatInput("¿Qué diferencia existe entre temperatura y humedad relativa?")}>Temperatura y humedad</button>
              <button type="button" onClick={() => setChatInput("¿Cómo interpreto la velocidad del viento en el mapa?")}>Interpretar el viento</button>
            </div>}
            <form onSubmit={sendMessage} className="assistant-form">
              <textarea value={chatInput} onChange={e => setChatInput(e.target.value)} onKeyDown={(e:KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (chatInput.trim() && !assistantLoading) e.currentTarget.form?.requestSubmit(); } }} disabled={assistantLoading} maxLength={1200} rows={2} placeholder="Pregunta sobre clima, GFS, relieve o agricultura…" className="assistant-input" />
              <button className="assistant-send" type="submit" disabled={assistantLoading || !chatInput.trim()}><Send size={15}/>Enviar</button>
            </form><p className="assistant-disclaimer">El asistente está limitado a inteligencia climática y agricultura relacionada con el clima. Utiliza datos históricos de prueba; no sustituye un pronóstico operativo ni asesoría agronómica profesional.</p></div></div>}

        {activeView === "configuracion" && <div className="content"><PageHeading eyebrow="PREFERENCIAS" title="Configuración" description="Administra las preferencias locales de esta demostración."/><div className="panel" style={{marginTop:20,display:"grid",gap:0}}><div style={settingRowStyle}><div><strong style={settingTitleStyle}>Notificaciones</strong><p style={smallMuted}>Mostrar el indicador visual de notificaciones.</p></div><input type="checkbox" checked={notificationsEnabled} onChange={e => setNotificationsEnabled(e.target.checked)}/></div><div style={settingRowStyle}><div><strong style={settingTitleStyle}>Unidades de visualización</strong><p style={smallMuted}>Preferencia local; aún no modifica los valores del dataset.</p></div><select value={units} onChange={e => setUnits(e.target.value)} style={selectStyle}><option value="metric">Métricas</option><option value="imperial">Imperiales</option></select></div><div style={settingRowStyle}><div><strong style={settingTitleStyle}>Zona de monitoreo</strong><p style={smallMuted}>Dominio geográfico de esta versión.</p></div><span style={{fontSize:12,color:"#526157"}}>Cordillera Blanca</span></div></div></div>}
      </section>

      {terrainModal && <div style={modalBackdropStyle} role="presentation" onMouseDown={e => {if (e.target === e.currentTarget) setTerrainModal(false);}}><form onSubmit={addTerrain} style={modalStyle}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:18}}><div><div className="eyebrow">NUEVA PARCELA</div><h2 style={{fontFamily:"Manrope",fontSize:18,margin:"5px 0 0"}}>Agregar terreno</h2></div><button type="button" style={closeButtonStyle} onClick={() => setTerrainModal(false)} aria-label="Cerrar"><X size={18}/></button></div><label style={fieldLabelStyle}>Nombre del terreno<input required value={terrainName} onChange={e => setTerrainName(e.target.value)} placeholder="Ej. Parcela Norte" style={textInputStyle}/></label><label style={fieldLabelStyle}>Cultivo principal<input required value={terrainCrop} onChange={e => setTerrainCrop(e.target.value)} placeholder="Ej. Papa" style={textInputStyle}/></label><label style={fieldLabelStyle}>Área (hectáreas)<input required type="number" min="0.01" step="0.01" value={terrainArea} onChange={e => setTerrainArea(e.target.value)} placeholder="Ej. 2.5" style={textInputStyle}/></label><label style={fieldLabelStyle}>Referencia de ubicación<input value={terrainLocation} onChange={e => setTerrainLocation(e.target.value)} placeholder="Ej. Callejón de Huaylas" style={textInputStyle}/></label><div style={{display:"flex",justifyContent:"flex-end",gap:9,marginTop:20}}><button type="button" style={secondaryButtonStyle} onClick={() => setTerrainModal(false)}>Cancelar</button><button type="submit" style={primaryButtonStyle}><Plus size={15}/>Guardar terreno</button></div><p style={{...smallMuted,marginTop:12}}>Registro local de demostración. No se guarda en una base de datos.</p></form></div>}
    </main>
  );
}


function MessageContent({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  const inline = (value: string): ReactNode[] => {
    const parts = value.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
    return parts.map((part, index) => {
      if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
      if (part.startsWith("*") && part.endsWith("*")) return <em key={index}>{part.slice(1, -1)}</em>;
      if (part.startsWith("`") && part.endsWith("`")) return <code key={index}>{part.slice(1, -1)}</code>;
      return <span key={index}>{part}</span>;
    });
  };

  for (let i = 0; i < lines.length;) {
    const line = lines[i].trim();
    if (!line) { i++; continue; }

    if (line.startsWith("|") && i + 1 < lines.length && /^\|?[\s:|-]+\|?$/.test(lines[i + 1].trim())) {
      const tableLines: string[] = [line];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith("|")) tableLines.push(lines[i++].trim());
      const rows = tableLines.map(row => row.replace(/^\|/, "").replace(/\|$/, "").split("|").map(cell => cell.trim()));
      blocks.push(<div className="assistant-table-wrap" key={`table-${i}`}><table className="assistant-table"><thead><tr>{rows[0].map((cell, j) => <th key={j}>{inline(cell)}</th>)}</tr></thead><tbody>{rows.slice(1).map((row, r) => <tr key={r}>{row.map((cell, j) => <td key={j}>{inline(cell)}</td>)}</tr>)}</tbody></table></div>);
      continue;
    }

    if (/^#{1,3}\s/.test(line)) {
      blocks.push(<strong className="assistant-heading" key={i}>{inline(line.replace(/^#{1,3}\s/, ""))}</strong>);
      i++; continue;
    }

    if (/^[-*]\s/.test(line)) {
      const items: ReactNode[] = [];
      while (i < lines.length && /^[-*]\s/.test(lines[i].trim())) {
        items.push(<li key={i}>{inline(lines[i].trim().replace(/^[-*]\s/, ""))}</li>);
        i++;
      }
      blocks.push(<ul className="assistant-list" key={`list-${i}`}>{items}</ul>);
      continue;
    }

    blocks.push(<p className="assistant-paragraph" key={i}>{inline(line)}</p>);
    i++;
  }

  return <div className="assistant-rich-text">{blocks}</div>;
}

function PageHeading({eyebrow,title,description}:{eyebrow:string;title:string;description:string}) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div></div>;
}

const popoverStyle:CSSProperties = { position:"absolute", top:"calc(100% + 10px)", zIndex:50, background:"white", border:"1px solid #e7ece7", borderRadius:10, boxShadow:"0 8px 28px #17251d18", padding:14, width:245, color:"#35443a", fontSize:12 };
const selectedOptionStyle:CSSProperties = { display:"flex",alignItems:"center",gap:8,padding:"9px 10px",borderRadius:7,background:"#edf5ee",color:"#24653f",fontWeight:600 };
const closeButtonStyle:CSSProperties = { border:0,background:"transparent",color:"#718077",cursor:"pointer",padding:5,display:"grid",placeItems:"center" };
const smallMuted:CSSProperties = { fontSize:10,color:"#89958c",lineHeight:1.5,margin:"5px 0 10px" };
const tableStyle:CSSProperties = { width:"100%",borderCollapse:"collapse",fontSize:11,textAlign:"left" };
const thStyle:CSSProperties = { padding:"11px 10px",color:"#87938a",fontWeight:600,borderBottom:"1px solid #e7ece7" };
const tdStyle:CSSProperties = { padding:"12px 10px",color:"#435247",borderBottom:"1px solid #edf0ed" };
const iconActionStyle:CSSProperties = { border:0,background:"#fff1ef",color:"#b45b50",borderRadius:6,padding:7,cursor:"pointer" };
const textInputStyle:CSSProperties = { width:"100%",minWidth:0,border:"1px solid #dfe7df",borderRadius:8,padding:"10px 11px",fontFamily:"inherit",fontSize:12,color:"#35443a",background:"white",outlineColor:"#23845a" };
const selectStyle:CSSProperties = { border:"1px solid #dfe7df",borderRadius:8,padding:"8px 10px",fontSize:11,color:"#526157",background:"white" };
const primaryButtonStyle:CSSProperties = { border:0,borderRadius:8,background:"#23845a",color:"white",padding:"10px 13px",fontSize:11,fontWeight:600,display:"inline-flex",alignItems:"center",justifyContent:"center",gap:7,cursor:"pointer",whiteSpace:"nowrap" };
const secondaryButtonStyle:CSSProperties = { border:"1px solid #dfe7df",borderRadius:8,background:"white",color:"#526157",padding:"10px 13px",fontSize:11,cursor:"pointer" };
const settingRowStyle:CSSProperties = { display:"flex",justifyContent:"space-between",alignItems:"center",gap:20,padding:"17px 4px",borderBottom:"1px solid #edf0ed" };
const settingTitleStyle:CSSProperties = { fontSize:12,color:"#35443a" };
const fieldLabelStyle:CSSProperties = { display:"grid",gap:7,fontSize:11,fontWeight:600,color:"#526157",marginTop:13 };
const modalBackdropStyle:CSSProperties = { position:"fixed",inset:0,zIndex:100,background:"#17251d66",display:"grid",placeItems:"center",padding:16 };
const modalStyle:CSSProperties = { width:"min(100%,440px)",background:"white",borderRadius:14,padding:22,boxShadow:"0 18px 60px #0003" };
