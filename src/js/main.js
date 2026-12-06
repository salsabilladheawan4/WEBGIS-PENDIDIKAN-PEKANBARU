/**
 * Entry point halaman peta interaktif (src/js/main.js)
 * Mengintegrasikan OpenLayers, kontrol 4 layer, filter chip, pencarian sekolah,
 * hover tooltip, popup beranimasi + foto, legenda dinamis, basemap OSM/Satelit, dan Turf.js.
 * Catatan: Tidak menggunakan localStorage maupun sessionStorage.
 */
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/outfit/600.css';
import '@fontsource/outfit/700.css';
import 'ol/ol.css';
import Map from 'ol/Map';
import View from 'ol/View';
import TileLayer from 'ol/layer/Tile';
import VectorLayer from 'ol/layer/Vector';
import VectorSource from 'ol/source/Vector';
import OSM from 'ol/source/OSM';
import XYZ from 'ol/source/XYZ';
import Overlay from 'ol/Overlay';
import { fromLonLat } from 'ol/proj';
import { extend as extendExtent, createEmpty as createEmptyExtent, isEmpty as isEmptyExtent } from 'ol/extent';

import { LAYER_CONFIGS, loadAllLayers } from './data.js';
import {
  ROAD_COLORS,
  CLASS_COLORS,
  JENIS_SHAPES,
  pointStyleFunction,
  routeStyleFunction,
  zoneStyleFunction,
  analysisStyleFunction,
  highlightStyleFunction,
} from './style.js';
import { initPointFilters } from './filter.js';
import {
  computeZoneDetails,
  renderZoneSummaryPanel,
} from './analysis.js';

// Koordinat awal Kota Pekanbaru (EPSG:4326 -> EPSG:3857)
const PEKANBARU_CENTER = fromLonLat([101.454, 0.520]);

// Warna penanda pada daftar layer sidebar
const LAYER_DOT_COLORS = {
  points: '#16a34a',
  routes: '#2563eb',
  zones: '#4f46e5',
  analysis: '#eab308',
};

// Pemetaan fungsi gaya untuk masing-masing layer
const STYLE_MAP = {
  points: pointStyleFunction,
  routes: routeStyleFunction,
  zones: zoneStyleFunction,
  analysis: analysisStyleFunction,
};

// State aplikasi di memori (tanpa localStorage/sessionStorage)
const appState = {
  layers: {},
  sources: {},
  allPointFeatures: [],
  toastTimer: null,
};

/**
 * Menampilkan notifikasi toast singkat di bagian bawah peta.
 */
function showToast(message) {
  const toastEl = document.getElementById('map-toast');
  if (!toastEl) return;

  toastEl.textContent = message;
  toastEl.classList.remove('hidden');

  if (appState.toastTimer) {
    clearTimeout(appState.toastTimer);
  }
  appState.toastTimer = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, 2400);
}

/**
 * Inisialisasi seluruh komponen peta setelah DOM siap.
 */
async function initApp() {
  // 1. Basemap OSM, Terang Minimalis (CartoDB Positron), dan Satelit (Esri World Imagery)
  const osmLayer = new TileLayer({
    source: new OSM(),
    visible: true,
    zIndex: 0,
  });

  const lightLayer = new TileLayer({
    source: new XYZ({
      url: 'https://{a-d}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
      attributions: '&copy; OpenStreetMap contributors &copy; CARTO',
      maxZoom: 20,
    }),
    visible: false,
    zIndex: 0,
  });

  const satelliteLayer = new TileLayer({
    source: new XYZ({
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attributions: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
      maxZoom: 19,
    }),
    visible: false,
    zIndex: 0,
  });

  // 2. Overlay popup untuk menampilkan atribut objek saat diklik
  const popupEl = document.getElementById('popup');
  const popupContentEl = document.getElementById('popup-content');
  const popupCloserEl = document.getElementById('popup-closer');
  const tooltipEl = document.getElementById('map-tooltip');

  const popupOverlay = new Overlay({
    element: popupEl,
    positioning: 'bottom-center',
    offset: [0, -14],
    autoPan: {
      margin: 105,
      animation: { duration: 280 },
    },
  });

  const closePopup = () => {
    popupOverlay.setPosition(undefined);
    popupEl.classList.add('hidden');
  };

  popupCloserEl.addEventListener('click', closePopup);

  // 3. Inisialisasi peta OpenLayers
  const map = new Map({
    target: 'map',
    layers: [osmLayer, lightLayer, satelliteLayer],
    overlays: [popupOverlay],
    view: new View({
      center: PEKANBARU_CENTER,
      zoom: 14,
      minZoom: 10,
      maxZoom: 19,
    }),
  });

  // 5. Muat 4 layer data spasial (otomatis melewati file yang tidak ada tanpa error)
  const { datasets, missingLayers } = await loadAllLayers();

  LAYER_CONFIGS.forEach((cfg) => {
    const result = datasets[cfg.key];
    const source = new VectorSource({
      features: result.available ? result.features : [],
    });

    const layer = new VectorLayer({
      source,
      style: STYLE_MAP[cfg.key],
      visible: result.available && cfg.defaultVisible,
      zIndex: cfg.zIndex,
    });
    layer.set('key', cfg.key);
    layer.set('available', result.available);

    appState.sources[cfg.key] = source;
    appState.layers[cfg.key] = layer;
    map.addLayer(layer);
  });

  appState.allPointFeatures = datasets.points?.features || [];

  // Hitung rincian titik dan kondisi jalan di dalam tiap poligon zona (point-in-polygon)
  computeZoneDetails(datasets.analysis?.features || [], appState.allPointFeatures);
  computeZoneDetails(datasets.zones?.features || [], appState.allPointFeatures);

  // Helper memfokuskan peta ke satu titik fasilitas lalu membuka popup-nya
  const focusPointFeature = (feature) => {
    const coords = feature.getGeometry()?.getCoordinates();
    if (!coords) return;

    if (appState.layers.points && !appState.layers.points.getVisible()) {
      appState.layers.points.setVisible(true);
      const cb = document.querySelector('input[data-layer-key="points"]');
      if (cb) cb.checked = true;
      updateLegend();
    }

    map.getView().animate(
      {
        center: coords,
        zoom: 17,
        duration: 450,
      },
      () => {
        showFeaturePopup(feature, coords, popupContentEl, popupOverlay, popupEl, focusPointFeature);
      }
    );
    showToast(`Menuju ${feature.get('Nama') || feature.get('Kode')}`);
  };

  // 6. Render kontrol layer (toggle switch), filter chip, pencarian, ringkasan zona, dan legenda
  renderLayerControls(datasets, missingLayers, () => {
    updateLegend();
  });

  initPointFilters(appState.allPointFeatures, appState.sources.points, (filtered, isReset) => {
    if (isReset) {
      showToast(`Filter direset — menampilkan ${filtered.length} titik`);
    }
  });

  initFacilitySearch(appState.allPointFeatures, focusPointFeature);

  renderZoneSummaryPanel(
    datasets.analysis?.features || [],
    (zoneFeature) => {
      const geom = zoneFeature.getGeometry();
      if (!geom) return;
      if (appState.layers.analysis && !appState.layers.analysis.getVisible()) {
        appState.layers.analysis.setVisible(true);
        const cb = document.querySelector('input[data-layer-key="analysis"]');
        if (cb) cb.checked = true;
        updateLegend();
      }
      map.getView().fit(geom.getExtent(), {
        padding: [65, 65, 65, 65],
        duration: 550,
        maxZoom: 16,
      });
      showToast(`Memfokuskan ${zoneFeature.get('Kode')} (${zoneFeature.get('Jenis_Zona')})`);
    },
    focusPointFeature
  );

  updateLegend();

  // 7. Fungsi "Zoom ke Semua Data"
  const zoomToAllData = (announce = false) => {
    const combinedExtent = createEmptyExtent();
    Object.values(appState.sources).forEach((source) => {
      if (source.getFeatures().length > 0) {
        extendExtent(combinedExtent, source.getExtent());
      }
    });
    if (!isEmptyExtent(combinedExtent)) {
      map.getView().fit(combinedExtent, {
        padding: [55, 55, 55, 55],
        duration: 550,
        maxZoom: 16,
      });
      if (announce) showToast('Menampilkan seluruh area data Pekanbaru');
    }
  };

  document.getElementById('btn-zoom-all').addEventListener('click', () => zoomToAllData(true));
  zoomToAllData(false);

  // 8. Switcher Basemap (OSM / Terang Minimalis / Satelit)
  const basemapLabels = {
    osm: 'Peta dasar: OpenStreetMap',
    terang: 'Peta dasar: Terang Minimalis',
    satelit: 'Peta dasar: Citra Satelit',
  };

  document.querySelectorAll('.basemap-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.basemap;
      osmLayer.setVisible(mode === 'osm');
      lightLayer.setVisible(mode === 'terang');
      satelliteLayer.setVisible(mode === 'satelit');
      document.querySelectorAll('.basemap-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      showToast(basemapLabels[mode] || 'Peta dasar diperbarui');
    });
  });

  // 9. Feature Overlay untuk Highlight saat Hover (sesuai Modul 8 OpenLayers)
  const featureOverlay = new VectorLayer({
    source: new VectorSource(),
    map,
    style: highlightStyleFunction,
    zIndex: 60,
  });

  let highlightedFeature = null;
  const highlightFeature = (feature) => {
    if (feature !== highlightedFeature) {
      if (highlightedFeature) {
        featureOverlay.getSource().removeFeature(highlightedFeature);
      }
      if (feature) {
        featureOverlay.getSource().addFeature(feature);
      }
      highlightedFeature = feature;
    }
  };

  // Interaksi Klik & Hover Tooltip pada Peta
  const priorityOrder = ['points', 'routes', 'analysis', 'zones'];

  const getTopFeatureAtPixel = (pixel) => {
    const hits = [];
    map.forEachFeatureAtPixel(
      pixel,
      (feature, layer) => {
        if (!layer || !layer.get('key')) return;
        hits.push({ feature, layerKey: layer.get('key') });
      },
      { hitTolerance: 6 }
    );
    if (hits.length === 0) return null;
    hits.sort((a, b) => priorityOrder.indexOf(a.layerKey) - priorityOrder.indexOf(b.layerKey));
    return hits[0];
  };

  map.on('singleclick', (evt) => {
    const topHit = getTopFeatureAtPixel(evt.pixel);
    if (!topHit) {
      closePopup();
      return;
    }

    showFeaturePopup(topHit.feature, evt.coordinate, popupContentEl, popupOverlay, popupEl, focusPointFeature);
  });

  // Hover tooltip mengambang + highlight featureOverlay saat pointermove
  map.on('pointermove', (evt) => {
    if (evt.dragging) {
      tooltipEl.classList.add('hidden');
      highlightFeature(null);
      return;
    }

    const topHit = getTopFeatureAtPixel(evt.pixel);
    highlightFeature(topHit ? topHit.feature : null);
    map.getTargetElement().style.cursor = topHit ? 'pointer' : '';

    if (!topHit) {
      tooltipEl.classList.add('hidden');
      return;
    }

    const f = topHit.feature;
    let label = '';
    if (topHit.layerKey === 'points') {
      label = `${f.get('Nama') || f.get('Kode')} · ${f.get('Jenis') || ''} · ${f.get('Kond_Jalan') || ''} · Skor ${f.get('Skor_Akses') ?? '-'}`;
    } else if (topHit.layerKey === 'routes') {
      label = `Rute ${f.get('Kode')}: ${f.get('Dari')} → ${f.get('Tujuan')} (${f.get('Panjang_m')} m)`;
    } else if (topHit.layerKey === 'analysis') {
      const det = f.get('_zoneDetails');
      const roadTxt = det
        ? ` · Jalan: ${det.roadCounts['Aspal Baik']} Baik, ${det.roadCounts['Aspal Sedang']} Sedang, ${det.roadCounts['Aspal Berlubang']} Berlubang`
        : '';
      label = `${f.get('Kode')} (${f.get('Jenis_Zona')}) · Skor ${f.get('Skor')} (${f.get('Kelas')})${roadTxt}`;
    } else if (topHit.layerKey === 'zones') {
      const det = f.get('_zoneDetails');
      const roadTxt = det
        ? ` · ${det.roadCounts['Aspal Baik']} Baik, ${det.roadCounts['Aspal Sedang']} Sedang, ${det.roadCounts['Aspal Berlubang']} Berlubang`
        : '';
      label = `${f.get('Kode')} · ${f.get('Jenis_Zona')} (${f.get('Jml_Titik')} titik${roadTxt})`;
    }

    tooltipEl.textContent = label;
    tooltipEl.style.left = `${evt.pixel[0]}px`;
    tooltipEl.style.top = `${evt.pixel[1]}px`;
    tooltipEl.classList.remove('hidden');
  });

  map.getViewport().addEventListener('mouseleave', () => {
    tooltipEl.classList.add('hidden');
    highlightFeature(null);
  });

  // 11. Interaksi UI: Tab Sidebar, Toggle Sidebar (Responsif HP), dan Toggle Legenda
  initUiControls(map);
}

/**
 * Menginisialisasi kotak pencarian sekolah cepat dengan saran otomatis.
 */
function initFacilitySearch(allPointFeatures, onSelectFeature) {
  const input = document.getElementById('facility-search');
  const clearBtn = document.getElementById('btn-clear-search');
  const resultsBox = document.getElementById('search-results');

  const closeResults = () => resultsBox.classList.add('hidden');

  const renderMatches = (query) => {
    const q = query.trim().toLowerCase();
    clearBtn.classList.toggle('hidden', q.length === 0);

    if (q.length === 0) {
      closeResults();
      return;
    }

    const matches = allPointFeatures
      .filter((f) => {
        const nama = String(f.get('Nama') || '').toLowerCase();
        const kode = String(f.get('Kode') || '').toLowerCase();
        const jenis = String(f.get('Jenis') || '').toLowerCase();
        return nama.includes(q) || kode.includes(q) || jenis.includes(q);
      })
      .slice(0, 8);

    resultsBox.innerHTML = '';
    if (matches.length === 0) {
      resultsBox.innerHTML =
        '<div class="search-result-item"><div class="search-result-sub">Fasilitas tidak ditemukan.</div></div>';
      resultsBox.classList.remove('hidden');
      return;
    }

    matches.forEach((f) => {
      const item = document.createElement('div');
      item.className = 'search-result-item';
      item.innerHTML = `
        <div class="search-result-title">${escapeHtml(f.get('Kode') || '')} — ${escapeHtml(f.get('Nama') || '')}</div>
        <div class="search-result-sub">${escapeHtml(f.get('Jenis') || '')} · ${escapeHtml(f.get('Kond_Jalan') || '')} · Skor ${escapeHtml(String(f.get('Skor_Akses') ?? '-'))}</div>
      `;
      item.addEventListener('click', () => {
        input.value = f.get('Nama') || f.get('Kode') || '';
        closeResults();
        onSelectFeature(f);
      });
      resultsBox.appendChild(item);
    });

    resultsBox.classList.remove('hidden');
  };

  input.addEventListener('input', (e) => renderMatches(e.target.value));
  input.addEventListener('focus', () => {
    if (input.value.trim()) renderMatches(input.value);
  });

  clearBtn.addEventListener('click', () => {
    input.value = '';
    clearBtn.classList.add('hidden');
    closeResults();
    input.focus();
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.map-search-box')) {
      closeResults();
    }
  });
}

/**
 * Merender daftar 4 layer dengan toggle switch modern pada panel samping.
 */
function renderLayerControls(datasets, missingLayers, onToggle) {
  const container = document.getElementById('layer-controls');
  const missingBanner = document.getElementById('missing-layer-info');
  container.innerHTML = '';

  LAYER_CONFIGS.forEach((cfg) => {
    const dataInfo = datasets[cfg.key];
    const layer = appState.layers[cfg.key];
    const isAvailable = dataInfo?.available;

    const label = document.createElement('label');
    label.className = `layer-item${isAvailable ? '' : ' disabled'}`;

    const left = document.createElement('div');
    left.className = 'layer-left';

    const dot = document.createElement('span');
    dot.className = 'layer-dot';
    dot.style.backgroundColor = LAYER_DOT_COLORS[cfg.key] || '#64748b';

    const meta = document.createElement('div');
    meta.className = 'layer-meta';

    const title = document.createElement('span');
    title.className = 'layer-name';
    title.textContent = isAvailable
      ? `${cfg.name} (${dataInfo.features.length})`
      : `${cfg.name} (Tidak tersedia)`;

    const desc = document.createElement('span');
    desc.className = 'layer-desc';
    desc.textContent = isAvailable
      ? cfg.description
      : 'File belum ada di public/data/ — dilewati otomatis.';

    meta.appendChild(title);
    meta.appendChild(desc);
    left.appendChild(dot);
    left.appendChild(meta);

    // Sakelar toggle switch (tetap menggunakan input checkbox semantik)
    const switchWrap = document.createElement('span');
    switchWrap.className = 'switch';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.dataset.layerKey = cfg.key;
    checkbox.checked = isAvailable && layer.getVisible();
    checkbox.disabled = !isAvailable;

    checkbox.addEventListener('change', () => {
      layer.setVisible(checkbox.checked);
      if (typeof onToggle === 'function') onToggle();
    });

    const slider = document.createElement('span');
    slider.className = 'switch-slider';

    switchWrap.appendChild(checkbox);
    switchWrap.appendChild(slider);

    label.appendChild(left);
    label.appendChild(switchWrap);
    container.appendChild(label);
  });

  if (missingLayers.length > 0) {
    const names = missingLayers.map((m) => m.config.url.replace('./', 'public/')).join(', ');
    missingBanner.textContent = `Info: ${names} belum tersedia. Layer terkait dilewati otomatis tanpa error.`;
    missingBanner.classList.remove('hidden');
  } else {
    missingBanner.classList.add('hidden');
  }
}

/**
 * Memperbarui isi legenda secara dinamis mengikuti layer yang sedang aktif.
 */
function updateLegend() {
  const legendContent = document.getElementById('legend-content');
  const sections = [];

  if (appState.layers.points?.getVisible()) {
    const roadRows = Object.entries(ROAD_COLORS)
      .map(
        ([label, color]) => `
        <div class="legend-row">
          <span class="color-dot" style="background:${color}; width:11px; height:11px;"></span>
          <span>${label}</span>
        </div>`
      )
      .join('');

    const shapeItems = Object.entries(JENIS_SHAPES)
      .map(([jenis, bentuk]) => `<div><strong>${jenis}</strong>: ${bentuk}</div>`)
      .join('');

    sections.push(`
      <div>
        <div class="legend-group-title">Titik Fasilitas (Kondisi Jalan)</div>
        ${roadRows}
        <div class="legend-shapes-grid">${shapeItems}</div>
        <div style="margin-top:4px; font-size:0.69rem; color:#64748b;">
          Ukuran titik mengikuti <strong>Skor_Akses</strong>.
        </div>
      </div>
    `);
  }

  if (appState.layers.routes?.getVisible()) {
    sections.push(`
      <div>
        <div class="legend-group-title">Rute Akses (Panjang_m)</div>
        <div class="legend-row"><span class="legend-line" style="height:3px;"></span><span>&lt; 1.100 m</span></div>
        <div class="legend-row"><span class="legend-line" style="height:5px;"></span><span>1.100 – 1.250 m</span></div>
        <div class="legend-row"><span class="legend-line" style="height:7px;"></span><span>&gt; 1.250 m</span></div>
      </div>
    `);
  }

  if (appState.layers.analysis?.getVisible()) {
    const classRows = Object.entries(CLASS_COLORS)
      .map(
        ([kelas, pal]) => `
        <div class="legend-row">
          <span class="legend-swatch" style="background:${pal.fill}; border-color:${pal.stroke};"></span>
          <span>Kelas ${kelas}</span>
        </div>`
      )
      .join('');

    sections.push(`
      <div>
        <div class="legend-group-title">Zona Hasil Analisis</div>
        ${classRows}
        <div style="margin-top:4px; font-size:0.69rem; color:#64748b;">
          Garis solid: Zona Sekolah · Putus-putus: Zona Permukiman.
        </div>
      </div>
    `);
  }

  if (appState.layers.zones?.getVisible()) {
    sections.push(`
      <div>
        <div class="legend-group-title">Zona Sekolah &amp; Permukiman</div>
        <div class="legend-row">
          <span class="legend-swatch" style="background:rgba(79,70,229,0.16); border:2px solid #4f46e5;"></span>
          <span>Zona Sekolah (A02, A05)</span>
        </div>
        <div class="legend-row">
          <span class="legend-swatch" style="background:rgba(217,119,6,0.16); border:2px dashed #d97706;"></span>
          <span>Zona Permukiman (A01, A03, A04)</span>
        </div>
      </div>
    `);
  }

  legendContent.innerHTML =
    sections.length > 0
      ? sections.join('')
      : '<span style="color:#64748b;">Tidak ada layer aktif.</span>';
}

/**
 * Menampilkan popup kartu interaktif modern saat objek pada peta diklik.
 * - Foto tampil langsung di bagian atas (tanpa perlu scroll)
 * - Status kelas akses & kondisi jalan tampil sebagai badge warna
 * - Rincian teknis (koordinat, sumber) dikemas dalam accordion ringkas
 */
function showFeaturePopup(feature, coordinate, contentEl, overlay, popupEl, onSelectPoint) {
  const layerKey = feature.get('_layerKey');
  const props = feature.getProperties();

  const title = props.Nama || props.Title || props.Kode || 'Detail Objek';

  const getRoadDotColor = (kond) => {
    if (kond === 'Aspal Baik') return '#16a34a';
    if (kond === 'Aspal Sedang') return '#eab308';
    if (kond === 'Aspal Berlubang') return '#dc2626';
    return '#64748b';
  };

  const getKelasBadgeClass = (kelas) => {
    if (kelas === 'Tinggi') return 'badge-tinggi';
    if (kelas === 'Sedang') return 'badge-sedang';
    return 'badge-rendah';
  };

  contentEl.innerHTML = '';

  // 1. Header Kartu + Badge Ringkas
  const headerEl = document.createElement('div');
  headerEl.className = 'popup-header';

  const tagsEl = document.createElement('div');
  tagsEl.className = 'popup-tags';

  if (props.Kode) {
    const codeBadge = document.createElement('span');
    codeBadge.className = 'popup-tag-code';
    codeBadge.textContent = props.Kode;
    tagsEl.appendChild(codeBadge);
  }

  if (layerKey === 'points' && props.Jenis) {
    const typeBadge = document.createElement('span');
    typeBadge.className = 'popup-tag-type';
    typeBadge.textContent = props.Jenis;
    tagsEl.appendChild(typeBadge);
  } else if (props.Jenis_Zona) {
    const typeBadge = document.createElement('span');
    typeBadge.className = 'popup-tag-type';
    typeBadge.textContent = props.Jenis_Zona;
    tagsEl.appendChild(typeBadge);
  } else if (layerKey === 'routes') {
    const typeBadge = document.createElement('span');
    typeBadge.className = 'popup-tag-type';
    typeBadge.textContent = 'Rute Estimasi';
    tagsEl.appendChild(typeBadge);
  }

  const kelasVal = props.Kelas_Akses || props.Kelas;
  const skorVal = props.Skor_Akses ?? props.Skor;
  if (kelasVal) {
    const statusBadge = document.createElement('span');
    statusBadge.className = `badge ${getKelasBadgeClass(kelasVal)}`;
    statusBadge.textContent = skorVal !== undefined ? `Skor ${skorVal} · ${kelasVal}` : kelasVal;
    tagsEl.appendChild(statusBadge);
  }

  const titleEl = document.createElement('div');
  titleEl.className = 'popup-title';
  titleEl.textContent = String(title);

  headerEl.appendChild(tagsEl);
  headerEl.appendChild(titleEl);
  contentEl.appendChild(headerEl);

  // 2. Galeri Foto Lapangan langsung di bagian atas (khusus titik yang memiliki foto)
  if (layerKey === 'points' && props.Foto && String(props.Foto).trim() !== '') {
    const photoPaths = String(props.Foto)
      .split(';')
      .map((p) => p.trim())
      .filter(Boolean)
      .map((rawPath) => (rawPath.startsWith('./') || rawPath.startsWith('/') ? rawPath : `./${rawPath}`));

    if (photoPaths.length > 0) {
      const gallery = document.createElement('div');
      gallery.className = 'popup-gallery';

      let activeIdx = 0;
      const heroWrap = document.createElement('div');
      heroWrap.className = 'popup-hero-wrap';

      const heroImg = document.createElement('img');
      heroImg.className = 'popup-hero-img';
      heroImg.src = photoPaths[0];
      heroImg.alt = `Foto ${title}`;
      heroImg.title = 'Klik untuk memperbesar foto';

      const photoCounter = document.createElement('span');
      photoCounter.className = 'popup-photo-counter';
      photoCounter.textContent = `1 / ${photoPaths.length} · Klik perbesar`;

      heroImg.addEventListener('click', () => {
        openPhotoLightbox(photoPaths[activeIdx], `${title} — Foto ${activeIdx + 1}`);
      });

      heroImg.onerror = () => {
        gallery.remove();
      };

      heroWrap.appendChild(heroImg);
      heroWrap.appendChild(photoCounter);
      gallery.appendChild(heroWrap);

      if (photoPaths.length > 1) {
        const thumbs = document.createElement('div');
        thumbs.className = 'popup-thumbs';

        photoPaths.forEach((src, idx) => {
          const thumb = document.createElement('img');
          thumb.src = src;
          thumb.alt = `Thumbnail ${idx + 1}`;
          thumb.className = idx === 0 ? 'popup-thumb active' : 'popup-thumb';
          thumb.addEventListener('click', () => {
            activeIdx = idx;
            heroImg.src = src;
            photoCounter.textContent = `${idx + 1} / ${photoPaths.length} · Klik perbesar`;
            thumbs.querySelectorAll('.popup-thumb').forEach((t, i) => {
              t.classList.toggle('active', i === idx);
            });
          });
          thumbs.appendChild(thumb);
        });

        gallery.appendChild(thumbs);
      }

      contentEl.appendChild(gallery);
    }
  }

  // 3. Grid Metrik Ringkas (2 kolom)
  const metricsEl = document.createElement('div');
  metricsEl.className = 'popup-metrics';

  const addMetric = (label, value, dotColor = null) => {
    if (value === undefined || value === null || String(value) === '') return;
    const item = document.createElement('div');
    item.className = 'popup-metric-item';
    const dotHtml = dotColor ? `<i class="color-dot" style="background:${dotColor}"></i>` : '';
    item.innerHTML = `
      <span class="popup-metric-label">${escapeHtml(label)}</span>
      <span class="popup-metric-val">${dotHtml}${escapeHtml(String(value))}</span>
    `;
    metricsEl.appendChild(item);
  };

  if (layerKey === 'points') {
    addMetric('Kondisi Jalan', props.Kond_Jalan, getRoadDotColor(props.Kond_Jalan));
    addMetric('Pedestrian', props.Pedestrian);
    addMetric('Trans. Utama', props.Trans_Utama);
    addMetric('Moda Tersedia', props.Transport);
  } else if (layerKey === 'routes') {
    addMetric('Asal', props.Dari);
    addMetric('Tujuan', props.Tujuan);
    addMetric('Panjang Rute', props.Panjang_m ? `${props.Panjang_m} m` : '-');
    addMetric('Waktu Tempuh', props.Waktu_mnt ? `${props.Waktu_mnt} mnt` : '-');
    addMetric('Kondisi Jalan', props.Kond_Jalan, getRoadDotColor(props.Kond_Jalan));
    addMetric('Transportasi', props.Transport);
  } else if (layerKey === 'analysis') {
    addMetric('Jarak (40%)', `Skor ${props.S_Jarak ?? '-'}`);
    addMetric('Jalan (25%)', `Skor ${props.S_Jalan ?? '-'}`);
    addMetric('Pedestrian (20%)', `Skor ${props.S_Ped ?? '-'}`);
    addMetric('Trans. (15%)', `Skor ${props.S_Trans ?? '-'}`);
  } else if (layerKey === 'zones') {
    addMetric('Jarak Rata-rata', props.Jarak_m ? `${props.Jarak_m} m` : '-');
    addMetric('Waktu Tempuh', props.Waktu_mnt ? `${props.Waktu_mnt} mnt` : '-');
    addMetric('Luas Area', props.Luas_ha ? `${props.Luas_ha} ha` : '-');
    addMetric('Jumlah Titik', props.Jml_Titik);
  }

  if (metricsEl.children.length > 0) {
    contentEl.appendChild(metricsEl);
  }

  // 4. Rincian Titik & Kondisi Jalan untuk layer Zona
  if ((layerKey === 'analysis' || layerKey === 'zones') && props._zoneDetails) {
    const det = props._zoneDetails;
    const zoneSection = document.createElement('div');
    zoneSection.className = 'popup-zone-details';

    zoneSection.innerHTML = `
      <div class="popup-section-heading">Rincian Titik &amp; Kondisi Jalan di Zona Ini</div>
      <div class="zone-road-pills">
        <span class="road-pill"><i class="color-dot" style="background:#16a34a"></i>Baik: ${det.roadCounts['Aspal Baik']}</span>
        <span class="road-pill"><i class="color-dot" style="background:#eab308"></i>Sedang: ${det.roadCounts['Aspal Sedang']}</span>
        <span class="road-pill"><i class="color-dot" style="background:#dc2626"></i>Berlubang: ${det.roadCounts['Aspal Berlubang']}</span>
      </div>
      <div class="zone-ped-info">
        Trotoar: <strong>${det.pedCounts['Ada Trotoar']} ada</strong> · <strong>${det.pedCounts['Tidak Ada']} tidak ada</strong> · Rata-rata skor titik: <strong>${det.avgPointScore}</strong>
      </div>
    `;

    if (det.pointsInside.length > 0) {
      const listEl = document.createElement('ul');
      listEl.className = 'zone-points-list';

      det.pointsInside.forEach((pt) => {
        const dotColor = getRoadDotColor(pt.kondJalan);
        const li = document.createElement('li');
        li.className = 'zone-point-item';
        li.title = 'Klik untuk menuju titik ini';
        li.innerHTML = `
          <span class="color-dot" style="background:${dotColor}"></span>
          <span class="zone-point-name">${escapeHtml(pt.kode)} · ${escapeHtml(pt.nama)}</span>
          <span class="zone-point-road">${escapeHtml(pt.kondJalan.replace('Aspal ', ''))}</span>
        `;
        li.addEventListener('click', () => {
          if (typeof onSelectPoint === 'function') {
            onSelectPoint(pt.feature);
          }
        });
        listEl.appendChild(li);
      });

      zoneSection.appendChild(listEl);
    }

    contentEl.appendChild(zoneSection);
  }

  // 5. Accordion Rincian Teknis (koordinat, elevasi, tanggal, sumber)
  const techFieldsByLayer = {
    points: [
      ['Elevasi', 'Elevasi (m)'],
      ['Latitude', 'Latitude'],
      ['Longitude', 'Longitude'],
      ['Tanggal', 'Tanggal Survei'],
      ['Sumber', 'Sumber'],
    ],
    routes: [
      ['Via', 'Melalui Titik'],
      ['Pedestrian', 'Pedestrian'],
      ['Sumber', 'Sumber'],
    ],
    zones: [
      ['Kond_Jalan', 'Kondisi Dominan'],
      ['Pedestrian', 'Pedestrian'],
      ['Transport', 'Transportasi'],
      ['Sumber', 'Sumber'],
    ],
    analysis: [
      ['Luas_ha', 'Luas Area (ha)'],
      ['Metode', 'Metode'],
    ],
  };

  const techFields = (techFieldsByLayer[layerKey] || []).filter(
    ([key]) => props[key] !== undefined && props[key] !== null && String(props[key]) !== ''
  );

  if (techFields.length > 0) {
    const detailsEl = document.createElement('details');
    detailsEl.className = 'popup-tech-details';

    const summaryEl = document.createElement('summary');
    summaryEl.textContent = 'Rincian Teknis & Sumber Data';
    detailsEl.appendChild(summaryEl);

    const tableRows = techFields
      .map(
        ([key, label]) => `
        <tr>
          <th>${escapeHtml(label)}</th>
          <td>${escapeHtml(String(props[key]))}</td>
        </tr>`
      )
      .join('');

    const tbl = document.createElement('table');
    tbl.className = 'popup-table';
    tbl.innerHTML = tableRows;
    detailsEl.appendChild(tbl);

    contentEl.appendChild(detailsEl);
  }

  // Picu ulang animasi pop-in tiap kali popup dibuka
  popupEl.classList.add('hidden');
  void popupEl.offsetWidth;
  popupEl.classList.remove('hidden');
  overlay.setPosition(coordinate);
}

/**
 * Membuka pratinjau foto ukuran penuh (lightbox) saat foto di popup diklik.
 */
function openPhotoLightbox(src, caption) {
  let modal = document.getElementById('photo-lightbox');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'photo-lightbox';
    modal.className = 'photo-lightbox';
    modal.innerHTML = `
      <div class="photo-lightbox-card" role="dialog" aria-modal="true" aria-label="Pratinjau Foto">
        <button type="button" class="photo-lightbox-close" aria-label="Tutup foto">&times;</button>
        <img class="photo-lightbox-img" src="" alt="" />
        <div class="photo-lightbox-caption"></div>
      </div>
    `;
    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.classList.contains('photo-lightbox-close')) {
        modal.classList.add('hidden');
      }
    });
    document.body.appendChild(modal);
  }

  modal.querySelector('.photo-lightbox-img').src = src;
  modal.querySelector('.photo-lightbox-img').alt = caption;
  modal.querySelector('.photo-lightbox-caption').textContent = caption;
  modal.classList.remove('hidden');
}

/**
 * Mengatur tab sidebar, tombol buka/tutup sidebar responsif, dan toggle legenda.
 */
function initUiControls(map) {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      document.querySelectorAll('.tab-panel').forEach((panel) => {
        panel.classList.toggle('active', panel.id === targetId);
      });
    });
  });

  const sidebar = document.getElementById('sidebar');
  if (window.innerWidth <= 820) {
    sidebar.classList.add('collapsed');
  }

  document.getElementById('btn-toggle-sidebar').addEventListener('click', () => {
    sidebar.classList.toggle('collapsed');
    setTimeout(() => map.updateSize(), 300);
  });

  const legendPanel = document.getElementById('legend-panel');
  const legendToggleBtn = document.getElementById('btn-toggle-legend');
  legendToggleBtn.addEventListener('click', () => {
    const minimized = legendPanel.classList.toggle('minimized');
    legendToggleBtn.textContent = minimized ? '+' : '−';
  });
}

/**
 * Helper sanitasi HTML untuk mencegah injeksi teks atribut.
 */
function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Jalankan inisialisasi aplikasi
initApp();
