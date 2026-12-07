/**
 * Geometrías de muestra (EPSG:4326) para el geoportal.
 * Los totales de población, área, DMA, BIOBOX y obras pluviales
 * coinciden con los indicadores calibrados del programa.
 * Sustituye los archivos de public/data por la exportación de QGIS
 * sin cambiar los nombres.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BAHIA = "Bahía de Santa Lucía";
const SABANA = "Río de la Sabana–Tres Palos";
const LITORAL = "Litoral Costero–Puerto Marqués";

const POOLS = {
  [BAHIA]: [
    "Quebrada Icacos",
    "Arroyo Hornos",
    "Caleta",
    "Caletilla",
    "Costa Azul",
    "Farallón del Obispo",
    "Las Playas",
    "Alta Progreso",
    "Palma Sola",
    "Pie de la Cuesta",
    "La Garita",
    "Coloso",
    "Renacimiento",
    "Emiliano Zapata",
    "La Quebrada",
    "Mozimba",
    "Palma Real",
    "Deportivo Acapulco",
    "Fraccionamiento Naval",
    "Jardín Azteca",
    "Vista Alegre",
    "Lomas de San Juan",
    "Aguas Blancas",
    "Carabalí",
    "La Poza",
    "Hornitos",
    "Las Ánimas",
    "Playa Angosta",
    "El Vigía",
    "Paso Limonero",
    "La Condesa",
    "Santa Cruz",
  ],
  [SABANA]: [
    "La Sabana Alta",
    "La Sabana Baja",
    "Cayaco",
    "Llano Largo",
    "Plan de los Amates",
    "El Quemado",
    "Tres Palos Norte",
    "Tres Palos Poniente",
    "Laguna de Tres Palos",
    "Tunzingo",
    "Kilómetro 30",
    "San Isidro",
    "La Mira",
    "Las Cruces",
    "Lomas de Chapultepec",
    "Amate Amarillo",
    "El Veladero",
    "Paso de la Sabana",
    "Colonia Jardines",
    "Tepehuaje",
  ],
  [LITORAL]: [
    "Puerto Marqués",
    "Revolcadero",
    "Diamante",
    "Copacabana",
    "Barra Vieja",
    "El Marqués",
    "Punta Diamante",
    "Bonfil",
    "Tres Vidas",
    "Playa Majahua",
    "Marina Puerto Marqués",
    "Barra de Tres Palos",
    "Lomas del Aire",
    "Costa Diamante",
  ],
};

const COLS = 8;
const ROWS = 7;
const CELL_W = 0.01685;
const CELL_H = 0.01605;
const ORIGIN_LON = -99.88 - (COLS * CELL_W) / 2;
const ORIGIN_LAT = 16.86 - (ROWS * CELL_H) / 2;
const SKIP = new Set(["2,0", "3,0", "4,0"]);
const ESPECIES = "Guaje, primavera, rosa morada, palo de Brasil y ceiba";

function mulberry32(seed) {
  let state = seed >>> 0;
  return function rand() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20261206);

function round5(value) {
  return Math.round(value * 1e5) / 1e5;
}

function distribute(total, weights) {
  const count = weights.length;
  const safe = weights.map((weight) => (weight > 0 ? weight : 0));
  const sum = safe.reduce((acc, weight) => acc + weight, 0);
  const floors = new Array(count).fill(0);
  if (total <= 0 || count === 0) return floors;

  if (sum <= 0) {
    const base = Math.floor(total / count);
    const extra = total - base * count;
    for (let index = 0; index < count; index += 1) {
      floors[index] = base + (index < extra ? 1 : 0);
    }
    return floors;
  }

  const raw = safe.map((weight) => (total * weight) / sum);
  for (let index = 0; index < count; index += 1) {
    floors[index] = Math.floor(raw[index] + 1e-9);
  }
  let left = total - floors.reduce((acc, value) => acc + value, 0);
  const order = raw
    .map((value, index) => ({ index, frac: value - Math.floor(value + 1e-9) }))
    .sort((a, b) => b.frac - a.frac || a.index - b.index);

  if (left < 0) {
    while (left < 0) {
      let donor = 0;
      for (let index = 1; index < count; index += 1) {
        if (floors[index] > floors[donor]) donor = index;
      }
      floors[donor] -= 1;
      left += 1;
    }
  } else {
    for (let step = 0; step < left; step += 1) {
      floors[order[step % count].index] += 1;
    }
  }

  const check = floors.reduce((acc, value) => acc + value, 0);
  if (check !== total) {
    throw new Error(`Reparto incorrecto: ${check} !== ${total}`);
  }
  return floors;
}

function vertienteOf(col, row) {
  if (row <= 1 && col >= 4) return LITORAL;
  if (row === 0 && col !== 0) return LITORAL;
  if (row === 2 && col >= 6) return LITORAL;
  if (col >= 5) return SABANA;
  if (col === 4 && row >= 4) return SABANA;
  return BAHIA;
}

function urbanWeight(col, row) {
  const core = Math.exp(-((col - 2.7) ** 2) / 6 - ((row - 2.2) ** 2) / 3.4);
  return 0.25 + core * 2.6 + (row <= 2 ? 0.28 : 0);
}

const vertices = [];
for (let row = 0; row <= ROWS; row += 1) {
  const line = [];
  for (let col = 0; col <= COLS; col += 1) {
    const edge = col === 0 || col === COLS || row === 0 || row === ROWS;
    const jx = edge ? 0 : (rand() - 0.5) * CELL_W * 0.34;
    const jy = edge ? 0 : (rand() - 0.5) * CELL_H * 0.34;
    line.push([
      round5(ORIGIN_LON + col * CELL_W + jx),
      round5(ORIGIN_LAT + row * CELL_H + jy),
    ]);
  }
  vertices.push(line);
}

function cornersOf(col, row) {
  return {
    sw: vertices[row][col],
    se: vertices[row][col + 1],
    ne: vertices[row + 1][col + 1],
    nw: vertices[row + 1][col],
  };
}

function bilinear(corners, u, v) {
  const { sw, se, ne, nw } = corners;
  return [
    round5(
      (1 - u) * (1 - v) * sw[0] +
        u * (1 - v) * se[0] +
        u * v * ne[0] +
        (1 - u) * v * nw[0],
    ),
    round5(
      (1 - u) * (1 - v) * sw[1] +
        u * (1 - v) * se[1] +
        u * v * ne[1] +
        (1 - u) * v * nw[1],
    ),
  ];
}

function quad(corners, u0 = 0, v0 = 0, u1 = 1, v1 = 1) {
  const sw = bilinear(corners, u0, v0);
  const se = bilinear(corners, u1, v0);
  const ne = bilinear(corners, u1, v1);
  const nw = bilinear(corners, u0, v1);
  return [sw, se, ne, nw, sw];
}

function ringAreaHa(ring) {
  const lat0 = (ring[0][1] * Math.PI) / 180;
  const metersLon = 111320 * Math.cos(lat0);
  const metersLat = 110940;
  let sum = 0;
  for (let index = 0; index < ring.length - 1; index += 1) {
    const x1 = ring[index][0] * metersLon;
    const y1 = ring[index][1] * metersLat;
    const x2 = ring[index + 1][0] * metersLon;
    const y2 = ring[index + 1][1] * metersLat;
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2 / 10000;
}

function gridFor(count) {
  let bestCols = count;
  let bestRows = 1;
  let bestScore = Infinity;
  for (let cols = 1; cols <= count; cols += 1) {
    if (count % cols !== 0) continue;
    const rows = count / cols;
    const score = Math.abs(cols - rows);
    if (score < bestScore) {
      bestScore = score;
      bestCols = cols;
      bestRows = rows;
    }
  }
  return [bestCols, bestRows];
}

function centroid(ring) {
  const unique = ring.slice(0, -1);
  const lon = unique.reduce((acc, point) => acc + point[0], 0) / unique.length;
  const lat = unique.reduce((acc, point) => acc + point[1], 0) / unique.length;
  return [round5(lon), round5(lat)];
}

const cells = [];
for (let row = ROWS - 1; row >= 0; row -= 1) {
  for (let col = 0; col < COLS; col += 1) {
    if (SKIP.has(`${col},${row}`)) continue;
    const corners = cornersOf(col, row);
    const ring = [corners.sw, corners.se, corners.ne, corners.nw, corners.sw];
    cells.push({
      col,
      row,
      corners,
      ring,
      vertiente: vertienteOf(col, row),
      urban: urbanWeight(col, row),
      geomHa: ringAreaHa(ring),
    });
  }
}

if (cells.length !== 53) {
  throw new Error(`Se esperaban 53 subcuencas y hay ${cells.length}`);
}

const grouped = { [BAHIA]: [], [SABANA]: [], [LITORAL]: [] };
for (const cell of cells) grouped[cell.vertiente].push(cell);
for (const [vertiente, list] of Object.entries(grouped)) {
  const pool = POOLS[vertiente];
  if (!pool || list.length > pool.length) {
    throw new Error(`${vertiente}: faltan nombres (${list.length})`);
  }
  list.forEach((cell, index) => {
    cell.nombre = pool[index];
  });
}

cells.sort((a, b) => b.row - a.row || a.col - b.col);
cells.forEach((cell, index) => {
  cell.clave = `SC-${String(index + 1).padStart(2, "0")}`;
});

const minPop = 2800;
const popExtras = distribute(
  674311 - minPop * cells.length,
  cells.map((cell) => cell.urban),
);
const areaShares = distribute(
  1679994,
  cells.map((cell) => cell.geomHa),
);

cells.forEach((cell, index) => {
  const poblacion = minPop + popExtras[index];
  const viviendas = Math.max(1, Math.round(poblacion / 3.58));
  const urbanNorm = cell.urban / Math.max(...cells.map((item) => item.urban));
  const aguaRaw = 0.07 + (1 - urbanNorm) * 0.34;
  const drenRaw = 0.11 + (1 - urbanNorm) * 0.46;
  const deficitAgua = Math.min(viviendas, Math.round(viviendas * aguaRaw));
  const deficitDrenaje = Math.min(viviendas, Math.round(viviendas * drenRaw));
  const kg = 0.74 + urbanNorm * 0.22;
  cell.poblacion = poblacion;
  cell.viviendas = viviendas;
  cell.deficit_agua_viv = deficitAgua;
  cell.deficit_agua_pct = Math.round((deficitAgua / viviendas) * 1000) / 10;
  cell.deficit_drenaje_viv = deficitDrenaje;
  cell.deficit_drenaje_pct = Math.round((deficitDrenaje / viviendas) * 1000) / 10;
  cell.rsu_ton_dia = Math.round((poblacion * kg) / 100) / 10;
  cell.area_ha = areaShares[index] / 100;
  cell.centro = centroid(cell.ring);
});

const dmaCounts = distribute(
  298 - cells.length * 3,
  cells.map((cell) => cell.urban),
).map((extra) => extra + 3);
const gavionCounts = distribute(
  375 - cells.length * 2,
  cells.map((cell) => 0.35 + cell.row * 0.22),
).map((extra) => extra + 2);
const desarenadorCounts = distribute(
  135 - cells.length,
  cells.map((cell) => 0.4 + (cell.row >= 2 && cell.row <= 5 ? 1 : 0.15)),
).map((extra) => extra + 1);
const bioboxCounts = distribute(
  98 - cells.length,
  cells.map((cell) => 0.2 + cell.urban * (cell.row <= 3 ? 1.3 : 0.35)),
).map((extra) => extra + 1);

const dmaFeatures = [];
const obraFeatures = [];
const bioboxFeatures = [];
const reforestFeatures = [];
let dmaSerial = 1;
let gavionSerial = 1;
let desarenadorSerial = 1;
let bioboxSerial = 1;

const reforestCells = cells.filter((cell) => cell.row >= 4);
const reforestGeom = reforestCells.map((cell) => {
  const u0 = round5(0.06 + rand() * 0.04);
  const u1 = round5(0.94 - rand() * 0.04);
  const v0 = round5(0.56 + rand() * 0.04);
  const ring = quad(cell.corners, u0, v0, u1, 0.98);
  return { cell, ring, geomHa: ringAreaHa(ring) };
});
const reforestShares = distribute(
  271600,
  reforestGeom.map((item) => item.geomHa),
);
const treeShares = distribute(
  1358000,
  reforestGeom.map((item) => item.geomHa),
);

reforestGeom.forEach((item, index) => {
  const areaHa = reforestShares[index] / 100;
  item.cell.reforestacion_ha = areaHa;
  item.cell.arboles_restauracion = treeShares[index];
  reforestFeatures.push({
    type: "Feature",
    id: `RF-${String(index + 1).padStart(2, "0")}`,
    properties: {
      clave: `RF-${String(index + 1).padStart(2, "0")}`,
      nombre: `Restauración ${item.cell.nombre}`,
      subcuenca: item.cell.clave,
      subcuenca_nombre: item.cell.nombre,
      area_ha: areaHa,
      especies: ESPECIES,
      muestra: true,
    },
    geometry: { type: "Polygon", coordinates: [item.ring] },
  });
});

cells.forEach((cell, index) => {
  cell.dma = dmaCounts[index];
  cell.gaviones = gavionCounts[index];
  cell.desarenadores = desarenadorCounts[index];
  cell.plantas_biobox = bioboxCounts[index];
  cell.reforestacion_ha = cell.reforestacion_ha ?? 0;
  cell.arboles_restauracion = cell.arboles_restauracion ?? 0;
  cell.arboles_urbanos = Math.round(cell.viviendas * 0.08);
  cell.arboles_nativos = cell.arboles_restauracion + cell.arboles_urbanos;

  const [gridCols, gridRows] = gridFor(cell.dma);
  const dmaViviendas = distribute(cell.viviendas, new Array(cell.dma).fill(1));
  const dmaPoblacion = distribute(cell.poblacion, new Array(cell.dma).fill(1));
  let local = 0;
  for (let gy = 0; gy < gridRows; gy += 1) {
    for (let gx = 0; gx < gridCols; gx += 1) {
      const clave = `DMA-${String(dmaSerial).padStart(3, "0")}`;
      dmaFeatures.push({
        type: "Feature",
        id: clave,
        properties: {
          clave,
          nombre: `${clave} · ${cell.nombre}`,
          subcuenca: cell.clave,
          subcuenca_nombre: cell.nombre,
          poblacion: dmaPoblacion[local],
          viviendas: dmaViviendas[local],
          muestra: true,
        },
        geometry: {
          type: "Polygon",
          coordinates: [
            quad(
              cell.corners,
              gx / gridCols,
              gy / gridRows,
              (gx + 1) / gridCols,
              (gy + 1) / gridRows,
            ),
          ],
        },
      });
      dmaSerial += 1;
      local += 1;
    }
  }

  for (let obra = 0; obra < cell.gaviones; obra += 1) {
    const clave = `PG-${String(gavionSerial).padStart(3, "0")}`;
    const point = bilinear(
      cell.corners,
      0.12 + ((obra + 0.5) / cell.gaviones) * 0.76,
      0.62 + rand() * 0.28,
    );
    obraFeatures.push(pointFeature(clave, point, {
      clave,
      nombre: `Presa de gavión ${cell.clave}-${obra + 1}`,
      tipo: "gavion",
      tipo_etiqueta: "Presa de gavión",
      estado: estadoDe(gavionSerial),
      subcuenca: cell.clave,
      subcuenca_nombre: cell.nombre,
      muestra: true,
    }));
    gavionSerial += 1;
  }

  for (let obra = 0; obra < cell.desarenadores; obra += 1) {
    const clave = `DS-${String(desarenadorSerial).padStart(3, "0")}`;
    const point = bilinear(
      cell.corners,
      0.14 + ((obra + 0.5) / cell.desarenadores) * 0.72,
      0.36 + rand() * 0.28,
    );
    obraFeatures.push(pointFeature(clave, point, {
      clave,
      nombre: `Desarenador ${cell.clave}-${obra + 1}`,
      tipo: "desarenador",
      tipo_etiqueta: "Desarenador",
      estado: estadoDe(desarenadorSerial + 1),
      subcuenca: cell.clave,
      subcuenca_nombre: cell.nombre,
      muestra: true,
    }));
    desarenadorSerial += 1;
  }

  for (let plant = 0; plant < cell.plantas_biobox; plant += 1) {
    const clave = `BB-${String(bioboxSerial).padStart(3, "0")}`;
    const point = bilinear(
      cell.corners,
      0.16 + ((plant + 0.5) / cell.plantas_biobox) * 0.68,
      0.12 + rand() * 0.28,
    );
    bioboxFeatures.push(pointFeature(clave, point, {
      clave,
      nombre: `BIOBOX ${cell.nombre}`,
      tipo: "biobox",
      tipo_etiqueta: "Planta modular BIOBOX",
      capacidad_lps: [2, 5, 5, 10][bioboxSerial % 4],
      estado: estadoDe(bioboxSerial + 2),
      subcuenca: cell.clave,
      subcuenca_nombre: cell.nombre,
      muestra: true,
    }));
    bioboxSerial += 1;
  }
});

function pointFeature(id, coordinates, properties) {
  return {
    type: "Feature",
    id,
    properties,
    geometry: { type: "Point", coordinates },
  };
}

function estadoDe(index) {
  const slot = index % 10;
  if (slot < 4) return "Programada";
  if (slot < 7) return "En obra";
  return "En operación";
}

function collection(name, features) {
  return { type: "FeatureCollection", name, features };
}

const subcuencaFeatures = cells.map((cell) => ({
  type: "Feature",
  id: cell.clave,
  properties: {
    clave: cell.clave,
    nombre: cell.nombre,
    vertiente: cell.vertiente,
    poblacion: cell.poblacion,
    viviendas: cell.viviendas,
    deficit_agua_viv: cell.deficit_agua_viv,
    deficit_agua_pct: cell.deficit_agua_pct,
    deficit_drenaje_viv: cell.deficit_drenaje_viv,
    deficit_drenaje_pct: cell.deficit_drenaje_pct,
    rsu_ton_dia: cell.rsu_ton_dia,
    arboles_nativos: cell.arboles_nativos,
    arboles_restauracion: cell.arboles_restauracion,
    arboles_urbanos: cell.arboles_urbanos,
    reforestacion_ha: cell.reforestacion_ha,
    especies: cell.arboles_restauracion > 0 ? ESPECIES : null,
    gaviones: cell.gaviones,
    desarenadores: cell.desarenadores,
    plantas_biobox: cell.plantas_biobox,
    dma: cell.dma,
    area_ha: cell.area_ha,
    centro_lon: cell.centro[0],
    centro_lat: cell.centro[1],
    muestra: true,
  },
  geometry: { type: "Polygon", coordinates: [cell.ring] },
}));

function sum(features, key) {
  return features.reduce((acc, feature) => acc + Number(feature.properties[key] || 0), 0);
}

const checks = [
  ["subcuencas", subcuencaFeatures.length, 53],
  ["dma", dmaFeatures.length, 298],
  ["obras", obraFeatures.length, 510],
  ["gaviones", obraFeatures.filter((feature) => feature.properties.tipo === "gavion").length, 375],
  ["desarenadores", obraFeatures.filter((feature) => feature.properties.tipo === "desarenador").length, 135],
  ["biobox", bioboxFeatures.length, 98],
  ["poblacion", sum(subcuencaFeatures, "poblacion"), 674311],
  ["area", Math.round(sum(subcuencaFeatures, "area_ha") * 100), 1679994],
  ["reforestacion", Math.round(sum(reforestFeatures, "area_ha") * 100), 271600],
  ["dma_attr", sum(subcuencaFeatures, "dma"), 298],
  ["gaviones_attr", sum(subcuencaFeatures, "gaviones"), 375],
  ["desarenadores_attr", sum(subcuencaFeatures, "desarenadores"), 135],
  ["biobox_attr", sum(subcuencaFeatures, "plantas_biobox"), 98],
];

for (const [label, actual, expected] of checks) {
  if (actual !== expected) {
    throw new Error(`${label}: ${actual} !== ${expected}`);
  }
}

if (!subcuencaFeatures.some((feature) => feature.properties.nombre === "Costa Azul")) {
  throw new Error("Falta la subcuenca de ejemplo Costa Azul");
}

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "data");
mkdirSync(root, { recursive: true });

const files = {
  "subcuencas_53.geojson": collection("subcuencas_53", subcuencaFeatures),
  "dma_298.geojson": collection("dma_298", dmaFeatures),
  "obras_pluviales_510.geojson": collection("obras_pluviales_510", obraFeatures),
  "plantas_biobox_98.geojson": collection("plantas_biobox_98", bioboxFeatures),
  "reforestacion_2716ha.geojson": collection("reforestacion_2716ha", reforestFeatures),
};

for (const [filename, geojson] of Object.entries(files)) {
  writeFileSync(join(root, filename), JSON.stringify(geojson));
}

const vertienteCount = subcuencaFeatures.reduce((acc, feature) => {
  acc[feature.properties.vertiente] = (acc[feature.properties.vertiente] || 0) + 1;
  return acc;
}, {});

console.log("GeoJSON de muestra escrito en public/data");
console.log(JSON.stringify({
  subcuencas: 53,
  poblacion: 674311,
  area_ha: 16799.94,
  dma: 298,
  biobox: 98,
  obras: 510,
  reforestacion_ha: 2716,
  vertientes: vertienteCount,
  geom_ha: Math.round(cells.reduce((acc, cell) => acc + cell.geomHa, 0)),
}, null, 2));
