# Geoportal Ciudadano · El Ciclo del Agua en Acapulco

Consulta ciudadana de subcuencas, distritos hidrométricos, obras pluviales, plantas BIOBOX y restauración forestal. JSG ZENIT · Acapulco con Método.

## Arranque

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

## Capas

Los GeoJSON viven en `public/data/` y deben estar en EPSG:4326:

- `subcuencas_53.geojson`
- `dma_298.geojson`
- `obras_pluviales_510.geojson`
- `plantas_biobox_98.geojson`
- `reforestacion_2716ha.geojson`

Sustituye esos archivos por la exportación de QGIS sin cambiar el nombre. La ficha lee `clave`, `nombre`, `vertiente`, `poblacion`, `viviendas`, `deficit_agua_viv`, `deficit_agua_pct`, `deficit_drenaje_viv`, `deficit_drenaje_pct`, `rsu_ton_dia`, `arboles_nativos` y `area_ha`. Si no vienen los conteos de obras, el geoportal los calcula con las otras capas.

`npm run data:sample` regenera las geometrías de muestra y sobrescribe `public/data/`.

## Reporte ciudadano

El botón abre `https://reporteciudadano.albedriosystem.com` con `lat`, `lng` y `subcuenca`.
