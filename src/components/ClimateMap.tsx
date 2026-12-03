"use client";

import { useEffect, useRef, useState } from "react";
import maplibregl, { Map as MapLibreMap, GeoJSONSource } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

type Layer = "temperature" | "humidity" | "wind" | "elevation";
type Props = {
  layer: Layer;
  timeIndex: number;
  onSelectCell: (cell: {lat:number;lon:number;value:number;row:number;col:number;altitude?:number}|null) => void;
};

type Forecast = {
  timesUTC: string[];
  grid: { rows:number; cols:number; latitudes:number[]; longitudes:number[] };
  temperatureC: number[][][];
  humidityPct: number[][][];
  windSpeed: number[][][];
};

function nearestAltitude(lat:number, lon:number, geo:any): number | null {
  if (!geo?.features?.length) return null;
  let best:any=null, bestD=Infinity;
  for (const f of geo.features) {
    const ring=f.geometry.coordinates[0];
    const xs=ring.map((p:number[])=>p[0]), ys=ring.map((p:number[])=>p[1]);
    const cx=(Math.min(...xs)+Math.max(...xs))/2, cy=(Math.min(...ys)+Math.max(...ys))/2;
    const d=(cx-lon)**2+(cy-lat)**2;
    if(d<bestD){bestD=d;best=f;}
  }
  return best ? Number(best.properties.value) : null;
}

export default function ClimateMap({layer,timeIndex,onSelectCell}:Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap|null>(null);
  const layerRef = useRef<Layer>(layer);
  const demRef = useRef<any>(null);
  useEffect(() => { layerRef.current=layer; }, [layer]);
  const [forecast,setForecast] = useState<Forecast|null>(null);
  const [dem,setDem] = useState<any>(null);
  const onSelectRef = useRef(onSelectCell);
  useEffect(() => { onSelectRef.current = onSelectCell; }, [onSelectCell]);
  const [mapError,setMapError] = useState("");
  const [mapReady,setMapReady] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/data/gfs-forecast.json").then(r=>r.json()),
      fetch("/data/dem-grid.geojson").then(r=>r.json())
    ]).then(([f,d])=>{setForecast(f);setDem(d);}).catch(()=>setMapError("No se pudieron cargar los datos geográficos."));
  },[]);

  useEffect(() => {
    if (!container.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container:container.current,
      style:{
        version:8,
        sources:{
          satellite:{
            type:"raster",
            tiles:["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
            tileSize:256,
            attribution:"Tiles © Esri"
          }
        },
        layers:[{id:"satellite-base",type:"raster",source:"satellite"}]
      },
      center:[-77.57,-9.34],
      zoom:8.1,
      minZoom:6,
      maxZoom:15,
      attributionControl:{}
    });
    const resizeObserver = new ResizeObserver(() => map.resize());
    resizeObserver.observe(container.current);
    map.addControl(new maplibregl.NavigationControl({visualizePitch:true}),"top-right");
    map.addControl(new maplibregl.ScaleControl({unit:"metric"}),"bottom-left");
    map.on("error",(e)=>{ if (e.error) setMapError("No se pudo cargar alguna tesela del mapa base. Revisa tu conexión."); });
    map.on("load",()=>{
      map.addSource("dem",{type:"geojson",data:{type:"FeatureCollection",features:[]}});
      map.addLayer({
        id:"dem-fill",type:"fill",source:"dem",
        paint:{"fill-color":["interpolate",["linear"],["get","value"],100,"#d7e8c5",1500,"#a8c58d",3000,"#b69a70",4500,"#e4e4d8",5800,"#ffffff"],"fill-opacity":0.28}
      });
      map.addLayer({id:"dem-outline",type:"line",source:"dem",paint:{"line-color":"#ffffff","line-opacity":0.12,"line-width":0.35}});
      map.addSource("climate",{type:"geojson",data:{type:"FeatureCollection",features:[]}});
      map.addLayer({
        id:"climate-fill",type:"fill",source:"climate",
        paint:{"fill-color":["interpolate",["linear"],["get","value"],-5,"#3b82f6",0,"#60a5fa",5,"#a7f3d0",10,"#86efac",15,"#facc15",20,"#fb923c",25,"#ef4444"],"fill-opacity":0.58}
      });
      map.addLayer({id:"climate-outline",type:"line",source:"climate",paint:{"line-color":"#ffffff","line-opacity":0.28,"line-width":0.45}});
      map.on("click","climate-fill",(e)=>{
        const feature=e.features?.[0];
        if (!feature) return;
        const p=feature.properties as any;
        const coords=e.lngLat;
        const altitude = nearestAltitude(coords.lat, coords.lng, demRef.current);
        onSelectRef.current({lat:coords.lat,lon:coords.lng,value:Number(p.value),row:Number(p.row),col:Number(p.col),altitude:altitude ?? undefined});
      });
      map.on("click","dem-fill",(e)=>{
        if (layerRef.current !== "elevation") return;
        const coords=e.lngLat; const altitude=nearestAltitude(coords.lat,coords.lng,demRef.current);
        if (altitude !== null) onSelectRef.current({lat:coords.lat,lon:coords.lng,value:altitude,row:-1,col:-1,altitude});
      });
      map.on("mouseenter","dem-fill",()=>{map.getCanvas().style.cursor="pointer";});
      map.on("mouseleave","dem-fill",()=>{map.getCanvas().style.cursor="";});
      map.on("mouseenter","climate-fill",()=>{map.getCanvas().style.cursor="pointer";});
      map.on("mouseleave","climate-fill",()=>{map.getCanvas().style.cursor="";});
      mapRef.current=map;
      setMapReady(true);
    });
    return ()=>{resizeObserver.disconnect();map.remove();mapRef.current=null;};
  },[]);

  useEffect(()=>{
    const map=mapRef.current;
    if(!map || !mapReady || !map.isStyleLoaded() || !dem || !forecast) return;
    demRef.current=dem;
    const demSource=map.getSource("dem") as GeoJSONSource;
    if(demSource) demSource.setData(dem);
    const climateSource=map.getSource("climate") as GeoJSONSource;
    if(!climateSource) return;

    if(layer==="elevation"){
      climateSource.setData({type:"FeatureCollection",features:[]});
      map.setPaintProperty("dem-fill","fill-opacity",0.62);
      map.setPaintProperty("dem-outline","line-opacity",0.28);
      return;
    }
    map.setPaintProperty("dem-fill","fill-opacity",0.12);
    map.setPaintProperty("dem-outline","line-opacity",0.08);

    const layerRefValue = layer === "temperature" ? forecast.temperatureC : layer === "humidity" ? forecast.humidityPct : forecast.windSpeed;
    const values=layerRefValue[Math.min(timeIndex,layerRefValue.length-1)];
    const lats=forecast.grid.latitudes, lons=forecast.grid.longitudes;
    const latStep=Math.abs(lats[1]-lats[0]), lonStep=Math.abs(lons[1]-lons[0]);
    const features:any[]=[];
    for(let r=0;r<lats.length;r++){
      for(let c=0;c<lons.length;c++){
        const lat=lats[r],lon=lons[c],v=values[r][c];
        const south=lat-latStep/2,north=lat+latStep/2;
        const west=lon-lonStep/2,east=lon+lonStep/2;
        features.push({type:"Feature",properties:{value:v,row:r,col:c},geometry:{type:"Polygon",coordinates:[[[west,south],[east,south],[east,north],[west,north],[west,south]]]}});
      }
    }
    climateSource.setData({type:"FeatureCollection",features});
    const colorStops = layer === "temperature" ? [-5,"#3b82f6",0,"#60a5fa",5,"#a7f3d0",10,"#86efac",15,"#facc15",20,"#fb923c",25,"#ef4444"] : layer === "humidity" ? [0,"#f7fbff",25,"#c6dbef",50,"#6baed6",75,"#2171b5",100,"#08306b"] : [0,"#f7fcf5",2,"#c7e9c0",4,"#74c476",7,"#238b45",12,"#00441b"];
    map.setPaintProperty("climate-fill","fill-color",["interpolate",["linear"],["get","value"],...colorStops] as any);
  },[layer,timeIndex,dem,forecast,mapReady]);

  return <div className="map-wrap">
    <div ref={container} className="map-canvas"/>
    {!forecast && <div className="map-loading">Cargando datos meteorológicos…</div>}
    {mapError && <div className="map-error">{mapError}</div>}
    <div className="map-overlay-label">CORDILLERA BLANCA · PERÚ</div>
    <div className="map-legend">
      <span>{layer==="temperature"?"Temperatura (°C)":layer==="humidity"?"Humedad (%)":layer==="wind"?"Viento (m/s)":"Elevación (m)"}</span>
      <div className="legend-bar"/>
      <div className="legend-values"><span>Frío / bajo</span><span>Cálido / alto</span></div>
    </div>
    <div className="map-time">
      {forecast ? `GFS · ${forecast.timesUTC[timeIndex]} UTC` : "Cargando"}
    </div>
  </div>;
}
