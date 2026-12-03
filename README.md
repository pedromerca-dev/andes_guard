# ANDES GUARD — Comparador GFS / WRF

## Qué incorpora esta versión
- Nueva sección **Comparador** en la navegación lateral.
- Panel izquierdo: datos GFS reales de `test.npz` (17 × 13, ~27 km).
- Panel derecho: dominio y grilla objetivo WRF (70 × 35, 3 km) desde `static.npz`, sin inventar predicciones.
- Selector sincronizado de variable: temperatura (°C), humedad relativa (%) y velocidad del viento (m/s).
- Navegación temporal por los 792 registros reales de `times`, respetando sus huecos; el control avanza por registros y no presupone intervalos horarios uniformes.
- Mapas con zoom y desplazamiento sincronizados.
- Reproducción temporal demostrativa.

## Instalar en el proyecto local
1. Reemplaza `src/components/Dashboard.tsx`.
2. Reemplaza `src/components/ClimateMap.tsx`.
3. Reemplaza `src/app/globals.css`.
4. Agrega `src/components/ComparisonView.tsx`.
5. Reemplaza `scripts/prepare_data.py`.
6. Copia `public/data/gfs-forecast.json`, `public/data/dem-grid.geojson` y `public/data/wrf-grid.geojson`.
7. Mantén `data/test.npz` y `data/static.npz` en la carpeta `data/`.
8. Ejecuta `npm install` y después `npm run dev`.

## Regenerar los archivos de visualización
Con Python y NumPy instalados:

```bash
npm run prepare:data
```

## Precisión científica
- `test.npz` contiene únicamente entrada GFS (`X`) y tiempos (`times`), no contiene `Y` ni predicciones WRF.
- La temperatura se convierte de Kelvin a Celsius con `T_C = T_K - 273.15`.
- La velocidad del viento se calcula con `sqrt(U² + V²)`.
- El panel WRF muestra solamente la grilla objetivo. La capa de predicción queda pendiente hasta conectar la salida real del modelo.
- El slider recorre los índices reales de `times`; no asume que cada índice esté separado exactamente por una hora.
- La grilla WRF/DEM conserva la orientación del archivo estático: fila 0 al sur.

## Nota
Esta versión se preparó a partir de los archivos compartidos para la conversación. La instalación de dependencias y la compilación final deben validarse en el entorno local donde se ejecuta Next.js.
