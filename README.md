# ANDES GUARD — MVP Hackathon IA PUCP

Dashboard inicial en Next.js + TypeScript + MapLibre.

## Qué incluye
- Dashboard desktop-first en estilo Light.
- Mapa base satelital Esri World Imagery.
- Grilla DEM real derivada de `static.npz`.
- Capa de temperatura GFS de `test.npz`, convertida de Kelvin a °C.
- Selector de capas visual: temperatura, humedad, viento y relieve.
- Panel de selección de celda.
- Estructura lista para reemplazar GFS por la inferencia del modelo entrenado.

## Importante: estado de los datos
La capa térmica que se muestra actualmente es el **GFS original de aproximadamente 27 km**. No es una predicción WRF de 3 km ni la salida del modelo de ANDES GUARD. `test.npz` no contiene objetivos Y; por tanto, no es posible mostrar predicciones WRF reales hasta entrenar el modelo con `train.npz`.

La capa de humedad y viento se muestra como selector de interfaz, pero todavía no se ha conectado a las variables correspondientes. La capa de relieve usa el DEM de `static.npz`.

## Requisitos
- Node.js 20+
- Python 3.10+
- npm

## Ejecutar
```bash
npm install
npm run dev
```
Abrir http://localhost:3000

## Regenerar datos estáticos
Los archivos `data/static.npz` y `data/test.npz` son las fuentes originales entregadas para esta versión.

```bash
pip install numpy
npm run prepare:data
```

## Mapa satelital
El mapa usa teselas de Esri World Imagery mediante un endpoint público. Se requiere conexión a internet. Para producción, revisar términos de uso, atribución, límites y disponibilidad del proveedor, o configurar un proveedor de teselas con licencia apropiada.

## Próxima integración
Crear un endpoint de inferencia que reciba GFS y devuelva las variables de salida del modelo con grilla WRF (70 × 35), y sustituir la fuente `gfs-temperature.json` por la salida del modelo. Mantener explícitos el origen, resolución, timestamp y versión del modelo.
