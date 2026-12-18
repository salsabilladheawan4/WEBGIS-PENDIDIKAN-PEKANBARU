/**
 * Modul pemuatan data spasial (src/js/data.js)
 * Mendukung format EsriJSON dan GeoJSON standar (koordinat WGS84 / EPSG:4326)
 * lalu mentransformasikannya ke proyeksi tampilan peta EPSG:3857.
 */
import EsriJSON from 'ol/format/EsriJSON';
import GeoJSON from 'ol/format/GeoJSON';

// Daftar konfigurasi 4 layer utama sesuai struktur folder public/data/
export const LAYER_CONFIGS = [
  {
    key: 'points',
    name: 'Titik Fasilitas Pendidikan',
    description: '30 titik sekolah & halte (survei Avenza Maps)',
    url: './data/01_data_point.json',
    defaultVisible: true,
    zIndex: 50,
  },
  {
    key: 'routes',
    name: 'Rute Akses Estimasi',
    description: '5 rute penghubung dari titik survei',
    url: './data/02_data_polyline.json',
    defaultVisible: true,
    zIndex: 40,
  },
  {
    key: 'zones',
    name: 'Zona Sekolah & Permukiman',
    description: '5 poligon zona sekolah (A02, A05) & permukiman (A01, A03, A04)',
    url: './data/03_data_polygon.json',
    defaultVisible: false,
    zIndex: 20,
  },
  {
    key: 'analysis',
    name: 'Zona Hasil Analisis',
    description: '5 zona dengan skor, rincian kondisi jalan & klasifikasi',
    url: './data/04_data_hasil_analisis.json',
    defaultVisible: true,
    zIndex: 30,
  },
];

const esriFormat = new EsriJSON();
const geoJsonFormat = new GeoJSON();

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '')
  .trim()
  .replace(/\/rest\/v1\/?$/i, '')
  .replace(/\/$/, '');
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

/**
 * Mengambil satu layer GeoJSON dari fungsi RPC Supabase (PostGIS).
 * Mengembalikan null bila kredensial belum diatur atau permintaan gagal.
 */
async function fetchFromSupabaseRpc(layerKey) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;

  try {
    const headers = {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
    };
    // Key format baru (sb_publishable_...) bukan JWT, jadi Authorization Bearer hanya untuk key JWT (eyJ...)
    if (SUPABASE_ANON_KEY.startsWith('eyJ')) {
      headers.Authorization = `Bearer ${SUPABASE_ANON_KEY}`;
    }

    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_layer_geojson`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ layer_name: layerKey }),
      cache: 'no-cache',
    });

    if (!response.ok) return null;
    const jsonData = await response.json();
    if (jsonData && Array.isArray(jsonData.features) && jsonData.features.length > 0) {
      return jsonData;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Membaca objek JSON (GeoJSON atau EsriJSON) menjadi array OpenLayers Feature
 * dengan transformasi koordinat dari EPSG:4326 ke EPSG:3857.
 */
function parseSpatialFeatures(jsonData, layerKey) {
  const readOptions = {
    dataProjection: 'EPSG:4326',
    featureProjection: 'EPSG:3857',
  };

  let features = [];

  if (jsonData && (jsonData.type === 'FeatureCollection' || jsonData.type === 'Feature')) {
    // Format GeoJSON standar
    features = geoJsonFormat.readFeatures(jsonData, readOptions);
  } else if (jsonData && Array.isArray(jsonData.features)) {
    // Format EsriJSON (ArcGIS JSON)
    features = esriFormat.readFeatures(jsonData, readOptions);
  }

  // Tandai asal layer pada setiap fitur untuk kebutuhan popup
  features.forEach((feature) => {
    feature.set('_layerKey', layerKey);
  });

  return features;
}

/**
 * Melengkapi atribut "Foto" dan "Sumber" dari berkas lokal bila baris di Supabase masih kosong,
 * agar pembaruan foto baru langsung tampil sambil menunggu sinkronisasi SQL Supabase.
 */
async function enrichMissingPhotosFromLocal(localUrl, features) {
  if (!features.some((f) => !String(f.get('Foto') || '').trim())) return;
  try {
    const res = await fetch(localUrl, { cache: 'no-cache' });
    if (!res.ok) return;
    const localJson = await res.json();
    const localMap = new Map();
    (localJson?.features || []).forEach((item) => {
      const attrs = item?.attributes || item?.properties || {};
      if (attrs.Kode && String(attrs.Foto || '').trim()) {
        localMap.set(attrs.Kode, {
          Foto: attrs.Foto,
          Sumber: attrs.Sumber,
        });
      }
    });
    features.forEach((f) => {
      if (String(f.get('Foto') || '').trim()) return;
      const patch = localMap.get(f.get('Kode'));
      if (patch) {
        f.set('Foto', patch.Foto);
        if (patch.Sumber) f.set('Sumber', patch.Sumber);
      }
    });
  } catch {
    // Abaikan jika berkas lokal tidak tersedia; data Supabase tetap digunakan apa adanya
  }
}

/**
 * Memuat satu layer data spasial secara aman.
 * Prioritas: Supabase PostGIS RPC -> fallback otomatis ke file lokal ./data/*.json.
 */
async function loadSingleLayer(config) {
  try {
    // 1. Coba muat dari database Supabase PostGIS bila konfigurasi tersedia
    const supabaseJson = await fetchFromSupabaseRpc(config.key);
    if (supabaseJson) {
      const features = parseSpatialFeatures(supabaseJson, config.key);
      if (config.key === 'points') {
        await enrichMissingPhotosFromLocal(config.url, features);
      }
      return {
        config,
        available: true,
        features,
        sourceOrigin: 'supabase',
        reason: null,
      };
    }

    // 2. Fallback ke berkas JSON lokal di public/data/
    const response = await fetch(config.url, { cache: 'no-cache' });
    if (!response.ok) {
      return {
        config,
        available: false,
        features: [],
        sourceOrigin: 'none',
        reason: `File ${config.url.replace('./', 'public/')} tidak ditemukan (HTTP ${response.status}).`,
      };
    }

    const rawText = await response.text();
    let jsonData;
    try {
      jsonData = JSON.parse(rawText);
    } catch {
      return {
        config,
        available: false,
        features: [],
        sourceOrigin: 'none',
        reason: `File ${config.url.replace('./', 'public/')} tidak tersedia atau bukan JSON valid.`,
      };
    }

    const features = parseSpatialFeatures(jsonData, config.key);
    return {
      config,
      available: true,
      features,
      sourceOrigin: 'local',
      reason: null,
    };
  } catch (err) {
    return {
      config,
      available: false,
      features: [],
      sourceOrigin: 'none',
      reason: `Gagal memuat ${config.url}: ${err.message}`,
    };
  }
}

/**
 * Memuat seluruh 4 layer secara paralel.
 * Mengembalikan objek peta hasil per key layer dan daftar layer yang tidak tersedia.
 */
export async function loadAllLayers() {
  const results = await Promise.all(LAYER_CONFIGS.map(loadSingleLayer));
  const datasets = {};
  const missingLayers = [];

  results.forEach((item) => {
    datasets[item.config.key] = item;
    if (!item.available) {
      missingLayers.push(item);
    }
  });

  return { datasets, missingLayers };
}
