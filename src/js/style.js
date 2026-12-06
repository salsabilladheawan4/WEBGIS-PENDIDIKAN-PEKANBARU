/**
 * Modul simbologi & gaya layer peta (src/js/style.js)
 * - Titik: warna menurut Kond_Jalan, bentuk menurut Jenis, ukuran menurut Skor_Akses
 * - Rute: ketebalan garis menurut Panjang_m
 * - Zona sekolah & permukiman + zona analisis: warna menurut Kelas dengan label badge
 */
import Style from 'ol/style/Style';
import Fill from 'ol/style/Fill';
import Stroke from 'ol/style/Stroke';
import CircleStyle from 'ol/style/Circle';
import RegularShape from 'ol/style/RegularShape';
import Text from 'ol/style/Text';
import Point from 'ol/geom/Point';

// Palet warna kondisi jalan untuk titik fasilitas
export const ROAD_COLORS = {
  'Aspal Baik': '#16a34a',
  'Aspal Sedang': '#eab308',
  'Aspal Berlubang': '#dc2626',
};

// Palet warna kelas aksesibilitas zona
export const CLASS_COLORS = {
  Tinggi: { fill: 'rgba(22, 163, 74, 0.30)', stroke: '#15803d', hex: '#16a34a' },
  Sedang: { fill: 'rgba(234, 179, 8, 0.34)', stroke: '#a16207', hex: '#eab308' },
  Rendah: { fill: 'rgba(220, 38, 38, 0.32)', stroke: '#b91c1c', hex: '#dc2626' },
};

// Keterangan bentuk simbol per jenis fasilitas (karena public/icon/school.png tidak tersedia)
export const JENIS_SHAPES = {
  SD: 'Lingkaran',
  SMP: 'Persegi',
  SMA: 'Segitiga',
  SMK: 'Belah Ketupat',
  TK: 'Bintang',
  MI: 'Segilima',
  MA: 'Segienam',
  Halte: 'Tanda Plus',
};

/**
 * Menghitung ukuran simbol titik berdasarkan nilai Skor_Akses (rentang ~1.25 - 3.0).
 */
function getPointRadius(skor) {
  const num = Number(skor);
  if (Number.isNaN(num)) return 8;
  return Math.max(6, Math.min(13, 3.8 + num * 3));
}

/**
 * Membuat simbol OpenLayers berbeda untuk setiap nilai Jenis fasilitas.
 */
function createPointImage(jenis, fillColor, radius) {
  const fill = new Fill({ color: fillColor });
  const stroke = new Stroke({ color: '#ffffff', width: 2 });

  switch (jenis) {
    case 'SMP':
      return new RegularShape({
        fill,
        stroke,
        points: 4,
        radius: radius + 1,
        angle: Math.PI / 4,
      });
    case 'SMA':
      return new RegularShape({
        fill,
        stroke,
        points: 3,
        radius: radius + 2,
        angle: 0,
      });
    case 'SMK':
      return new RegularShape({
        fill,
        stroke,
        points: 4,
        radius: radius + 1.5,
        angle: 0,
      });
    case 'TK':
      return new RegularShape({
        fill,
        stroke,
        points: 5,
        radius: radius + 2,
        radius2: (radius + 2) * 0.48,
        angle: 0,
      });
    case 'MI':
      return new RegularShape({
        fill,
        stroke,
        points: 5,
        radius: radius + 1,
        angle: 0,
      });
    case 'MA':
      return new RegularShape({
        fill,
        stroke,
        points: 6,
        radius: radius + 1,
        angle: 0,
      });
    case 'Halte':
      return new RegularShape({
        fill,
        stroke,
        points: 4,
        radius: radius + 2,
        radius2: (radius + 2) * 0.35,
        angle: 0,
      });
    case 'SD':
    default:
      return new CircleStyle({
        fill,
        stroke,
        radius,
      });
  }
}

/**
 * Gaya dinamis untuk layer Titik Fasilitas Pendidikan.
 * Label kode titik hanya ditampilkan saat zoom cukup dekat (resolution < 2.6, sekitar zoom 16+)
 * agar tidak bertumpuk di area padat seperti A02 saat tampilan awal.
 */
export function pointStyleFunction(feature, resolution) {
  const kondJalan = feature.get('Kond_Jalan');
  const jenis = feature.get('Jenis');
  const skor = feature.get('Skor_Akses');
  const kode = feature.get('Kode') || '';

  const color = ROAD_COLORS[kondJalan] || '#64748b';
  const radius = getPointRadius(skor);
  const showLabel = resolution !== undefined ? resolution < 2.6 : true;

  return new Style({
    image: createPointImage(jenis, color, radius),
    text: showLabel
      ? new Text({
          text: kode,
          offsetY: -(radius + 9),
          font: '600 10px "Plus Jakarta Sans", system-ui, sans-serif',
          fill: new Fill({ color: '#0f172a' }),
          stroke: new Stroke({ color: '#ffffff', width: 3 }),
        })
      : undefined,
  });
}

/**
 * Gaya dinamis untuk layer Rute Akses (ketebalan garis berdasarkan Panjang_m).
 */
export function routeStyleFunction(feature) {
  const panjang = Number(feature.get('Panjang_m')) || 1000;
  let width = 3;
  if (panjang >= 1250) {
    width = 6.5;
  } else if (panjang >= 1100) {
    width = 4.5;
  }

  return [
    // Garis luar putih agar kontras pada basemap satelit maupun OSM
    new Style({
      stroke: new Stroke({
        color: 'rgba(255, 255, 255, 0.85)',
        width: width + 2.5,
      }),
    }),
    new Style({
      stroke: new Stroke({
        color: '#2563eb',
        width,
      }),
    }),
  ];
}

/**
 * Menentukan titik jangkar & perataan label tiap zona (A01-A05)
 * di tepi luar poligon agar tidak tertindih oleh titik-titik sekolah di dalamnya.
 */
function getZoneLabelPlacement(feature) {
  const geom = feature.getGeometry();
  if (!geom) return { point: null, textAlign: 'center', textBaseline: 'middle', offsetX: 0, offsetY: 0 };

  const [minX, minY, maxX, maxY] = geom.getExtent();
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  const kode = feature.get('Kode');

  switch (kode) {
    case 'A01':
    case 'A02':
      return { point: new Point([midX, maxY]), textAlign: 'center', textBaseline: 'bottom', offsetX: 0, offsetY: -8 };
    case 'A03':
      return { point: new Point([maxX, midY]), textAlign: 'left', textBaseline: 'middle', offsetX: 10, offsetY: 0 };
    case 'A04':
      return { point: new Point([minX, midY]), textAlign: 'right', textBaseline: 'middle', offsetX: -10, offsetY: 0 };
    case 'A05':
      return { point: new Point([midX, minY]), textAlign: 'center', textBaseline: 'top', offsetX: 0, offsetY: 8 };
    default:
      return { point: new Point([midX, maxY]), textAlign: 'center', textBaseline: 'bottom', offsetX: 0, offsetY: -8 };
  }
}

/**
 * Gaya untuk layer Zona Pendidikan dasar (03_data_polygon.json)
 * Membedakan Zona Sekolah (indigo) dan Zona Permukiman (oranye) dengan label badge jelas.
 */
export function zoneStyleFunction(feature) {
  const kode = feature.get('Kode') || '';
  const jenisZona = feature.get('Jenis_Zona') || 'Zona Sekolah';
  const jmlTitik = feature.get('Jml_Titik') ?? '-';
  const luas = feature.get('Luas_ha') ?? '-';
  const isPermukiman = jenisZona === 'Zona Permukiman';
  const borderColor = isPermukiman ? '#d97706' : '#4f46e5';
  const placement = getZoneLabelPlacement(feature);

  return [
    new Style({
      fill: new Fill({
        color: isPermukiman ? 'rgba(217, 119, 6, 0.14)' : 'rgba(79, 70, 229, 0.14)',
      }),
      stroke: new Stroke({
        color: borderColor,
        width: 2.4,
        lineDash: isPermukiman ? [6, 4] : undefined,
      }),
    }),
    new Style({
      geometry: placement.point,
      zIndex: 80,
      text: new Text({
        text: `${kode} · ${jenisZona}\n${jmlTitik} Titik · ${luas} ha`,
        font: '700 11px "Plus Jakarta Sans", system-ui, sans-serif',
        textAlign: placement.textAlign,
        textBaseline: placement.textBaseline,
        offsetX: placement.offsetX,
        offsetY: placement.offsetY,
        overflow: true,
        fill: new Fill({ color: isPermukiman ? '#92400e' : '#312e81' }),
        backgroundFill: new Fill({ color: 'rgba(255, 255, 255, 0.94)' }),
        backgroundStroke: new Stroke({ color: borderColor, width: 1.5 }),
        padding: [4, 7, 4, 7],
      }),
    }),
  ];
}

/**
 * Gaya dinamis untuk layer Zona Hasil Analisis (04_data_hasil_analisis.json)
 * berdasarkan field Kelas (Tinggi=hijau, Sedang=kuning, Rendah=merah)
 * dengan garis batas solid untuk Zona Sekolah, putus-putus untuk Zona Permukiman,
 * serta label badge di tepi zona agar jelas dan tidak bertumpuk dengan titik.
 */
export function analysisStyleFunction(feature) {
  const kelas = feature.get('Kelas') || '-';
  const kode = feature.get('Kode') || '';
  const skor = feature.get('Skor');
  const jenisZona = feature.get('Jenis_Zona') || '';
  const jmlTitik = feature.get('Jml_Titik') ?? '-';
  const isPermukiman = jenisZona === 'Zona Permukiman';
  const palette = CLASS_COLORS[kelas] || {
    fill: 'rgba(100, 116, 139, 0.28)',
    stroke: '#475569',
  };

  const labelShort = isPermukiman ? 'Zona Permukiman' : 'Zona Sekolah';
  const line2 = skor !== undefined ? `Skor ${skor} (${kelas}) · ${jmlTitik} Titik` : `${kelas} · ${jmlTitik} Titik`;
  const placement = getZoneLabelPlacement(feature);

  return [
    new Style({
      fill: new Fill({ color: palette.fill }),
      stroke: new Stroke({
        color: palette.stroke,
        width: 2.5,
        lineDash: isPermukiman ? [7, 5] : undefined,
      }),
    }),
    new Style({
      geometry: placement.point,
      zIndex: 90,
      text: new Text({
        text: `${kode} · ${labelShort}\n${line2}`,
        font: '700 11px "Plus Jakarta Sans", system-ui, sans-serif',
        textAlign: placement.textAlign,
        textBaseline: placement.textBaseline,
        offsetX: placement.offsetX,
        offsetY: placement.offsetY,
        overflow: true,
        fill: new Fill({ color: '#0f172a' }),
        backgroundFill: new Fill({ color: 'rgba(255, 255, 255, 0.95)' }),
        backgroundStroke: new Stroke({ color: palette.stroke, width: 1.8 }),
        padding: [4, 8, 4, 8],
      }),
    }),
  ];
}

/**
 * Gaya highlight untuk featureOverlay saat kursor melayang (pointermove)
 * di atas titik, rute, atau poligon zona (sesuai konsep Modul 8 OpenLayers).
 */
export function highlightStyleFunction(feature) {
  const geomType = feature.getGeometry()?.getType();

  if (geomType === 'Point') {
    return new Style({
      image: new CircleStyle({
        radius: 15,
        fill: new Fill({ color: 'rgba(27, 54, 93, 0.18)' }),
        stroke: new Stroke({ color: '#1b365d', width: 2.5 }),
      }),
    });
  }

  if (geomType === 'LineString' || geomType === 'MultiLineString') {
    return [
      new Style({
        stroke: new Stroke({ color: 'rgba(255, 255, 255, 0.95)', width: 9 }),
      }),
      new Style({
        stroke: new Stroke({ color: '#1b365d', width: 5 }),
      }),
    ];
  }

  // Highlight poligon zona
  return [
    new Style({
      fill: new Fill({ color: 'rgba(255, 255, 255, 0.18)' }),
      stroke: new Stroke({ color: 'rgba(255, 255, 255, 0.92)', width: 5 }),
    }),
    new Style({
      stroke: new Stroke({ color: '#1b365d', width: 2.5 }),
    }),
  ];
}
