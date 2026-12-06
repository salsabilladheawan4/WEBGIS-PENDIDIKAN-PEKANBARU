/**
 * Modul analisis spasial menggunakan Turf.js (src/js/analysis.js)
 * Mencakup:
 * 1) Spatial Join (booleanPointInPolygon) untuk merinci titik & kondisi jalan di tiap zona
 * 2) Ringkasan skor weighted scoring tiap zona & identifikasi zona prioritas (skor terendah)
 */
import * as turf from '@turf/turf';
import GeoJSON from 'ol/format/GeoJSON';
import { toLonLat } from 'ol/proj';

const geoJsonFormat = new GeoJSON();

/**
 * Menghitung rincian titik dan kondisi jalan di dalam setiap poligon zona
 * menggunakan Turf.js (booleanPointInPolygon), lalu menyimpannya pada atribut _zoneDetails.
 */
export function computeZoneDetails(zoneFeatures, allPointFeatures) {
  if (!zoneFeatures || !allPointFeatures) return;

  zoneFeatures.forEach((zoneFeature) => {
    const geom = zoneFeature.getGeometry();
    if (!geom) return;

    const polyGeoJson = geoJsonFormat.writeFeatureObject(zoneFeature, {
      dataProjection: 'EPSG:4326',
      featureProjection: 'EPSG:3857',
    });

    const roadCounts = {
      'Aspal Baik': 0,
      'Aspal Sedang': 0,
      'Aspal Berlubang': 0,
    };
    const pedCounts = {
      'Ada Trotoar': 0,
      'Tidak Ada': 0,
    };
    const transCounts = {};
    const pointsInside = [];

    allPointFeatures.forEach((ptFeature) => {
      const ptGeom = ptFeature.getGeometry();
      if (!ptGeom || ptGeom.getType() !== 'Point') return;

      const [lon, lat] = toLonLat(ptGeom.getCoordinates());
      const pt = turf.point([lon, lat]);

      if (turf.booleanPointInPolygon(pt, polyGeoJson)) {
        const kond = ptFeature.get('Kond_Jalan') || '-';
        const ped = ptFeature.get('Pedestrian') || '-';
        const trans = ptFeature.get('Trans_Utama') || '-';

        if (Object.hasOwn(roadCounts, kond)) roadCounts[kond] += 1;
        if (Object.hasOwn(pedCounts, ped)) pedCounts[ped] += 1;
        transCounts[trans] = (transCounts[trans] || 0) + 1;

        pointsInside.push({
          kode: ptFeature.get('Kode') || '-',
          nama: ptFeature.get('Nama') || '-',
          jenis: ptFeature.get('Jenis') || '-',
          kondJalan: kond,
          pedestrian: ped,
          transUtama: trans,
          skorAkses: ptFeature.get('Skor_Akses') ?? '-',
          kelasAkses: ptFeature.get('Kelas_Akses') || '-',
          feature: ptFeature,
        });
      }
    });

    pointsInside.sort((a, b) => a.kode.localeCompare(b.kode, 'id'));

    const scores = pointsInside
      .map((p) => Number(p.skorAkses))
      .filter((n) => !Number.isNaN(n));
    const avgPointScore =
      scores.length > 0
        ? (scores.reduce((acc, n) => acc + n, 0) / scores.length).toFixed(2)
        : '-';

    zoneFeature.set('_zoneDetails', {
      pointsInside,
      roadCounts,
      pedCounts,
      transCounts,
      avgPointScore,
    });
  });
}

/**
 * Merender panel ringkasan skor tiap zona dan daftar zona prioritas (skor terendah)
 * beserta rincian titik dan kondisi jalannya.
 */
export function renderZoneSummaryPanel(analysisFeatures, onZoomToZone, onSelectPoint) {
  const priorityContainer = document.getElementById('priority-zones-list');
  const allZonesContainer = document.getElementById('all-zones-list');

  if (!analysisFeatures || analysisFeatures.length === 0) {
    priorityContainer.innerHTML = '<p class="empty-state">Data analisis zona tidak tersedia.</p>';
    allZonesContainer.innerHTML = '<p class="empty-state">Data analisis zona tidak tersedia.</p>';
    return;
  }

  // Urutkan zona dari skor terendah ke tertinggi
  const sorted = [...analysisFeatures].sort((a, b) => {
    const sa = Number(a.get('Skor')) || 0;
    const sb = Number(b.get('Skor')) || 0;
    return sa - sb;
  });

  // Zona prioritas: zona dengan kelas selain Tinggi (atau minimal 2 zona dengan skor terendah)
  let priorityZones = sorted.filter((f) => f.get('Kelas') !== 'Tinggi');
  if (priorityZones.length === 0) {
    priorityZones = sorted.slice(0, 2);
  }

  const createZoneCard = (feature, isPriority) => {
    const kode = feature.get('Kode') || '-';
    const nama = feature.get('Nama') || '-';
    const jenisZona = feature.get('Jenis_Zona') || '-';
    const skor = feature.get('Skor') ?? '-';
    const kelas = feature.get('Kelas') || '-';
    const sJarak = feature.get('S_Jarak') ?? '-';
    const sJalan = feature.get('S_Jalan') ?? '-';
    const sPed = feature.get('S_Ped') ?? '-';
    const sTrans = feature.get('S_Trans') ?? '-';
    const jmlTitik = feature.get('Jml_Titik') ?? '-';
    const details = feature.get('_zoneDetails');

    const badgeClass =
      kelas === 'Tinggi'
        ? 'badge-tinggi'
        : kelas === 'Sedang'
          ? 'badge-sedang'
          : 'badge-rendah';

    const barColor =
      kelas === 'Tinggi' ? '#16a34a' : kelas === 'Sedang' ? '#eab308' : '#dc2626';
    const pct = Math.max(8, Math.min(100, Math.round(((Number(skor) || 0) / 3) * 100)));

    const roadSummaryHtml = details
      ? `
        <div class="zone-road-pills">
          <span class="road-pill road-baik"><i class="color-dot" style="background:#16a34a"></i>Baik: ${details.roadCounts['Aspal Baik']}</span>
          <span class="road-pill road-sedang"><i class="color-dot" style="background:#eab308"></i>Sedang: ${details.roadCounts['Aspal Sedang']}</span>
          <span class="road-pill road-buruk"><i class="color-dot" style="background:#dc2626"></i>Berlubang: ${details.roadCounts['Aspal Berlubang']}</span>
        </div>
        <div class="zone-ped-info">
          Trotoar: <strong>${details.pedCounts['Ada Trotoar']} ada</strong> · <strong>${details.pedCounts['Tidak Ada']} tidak ada</strong> · Rata-rata skor titik: <strong>${details.avgPointScore}</strong>
        </div>
      `
      : '';

    const card = document.createElement('div');
    card.className = `zone-card${isPriority ? ' priority' : ''}`;
    card.title = 'Klik kartu untuk zoom ke zona ini';
    card.innerHTML = `
      <div class="zone-card-top">
        <span class="zone-card-title">${escapeHtml(kode)} · Skor ${escapeHtml(String(skor))} / 3.0</span>
        <span class="badge ${badgeClass}">${escapeHtml(kelas)}</span>
      </div>
      <div class="score-bar-track">
        <div class="score-bar-fill" style="width:${pct}%; background:${barColor};"></div>
      </div>
      <div class="zone-card-meta">
        <strong>${escapeHtml(nama)}</strong> (${escapeHtml(jenisZona)})<br/>
        Sub-skor — Jarak: ${escapeHtml(String(sJarak))}, Jalan: ${escapeHtml(String(sJalan))},
        Pedestrian: ${escapeHtml(String(sPed))}, Trans: ${escapeHtml(String(sTrans))} · ${escapeHtml(String(jmlTitik))} titik
      </div>
      ${roadSummaryHtml}
    `;

    // Daftar sekolah di dalam zona (klik item untuk langsung zoom ke titik sekolah)
    if (details && details.pointsInside.length > 0) {
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'zone-points-toggle';
      toggleBtn.textContent = `Lihat ${details.pointsInside.length} titik di dalam zona ▾`;

      const ptList = document.createElement('ul');
      ptList.className = 'zone-points-list hidden';

      details.pointsInside.forEach((pt) => {
        const dotColor =
          pt.kondJalan === 'Aspal Baik'
            ? '#16a34a'
            : pt.kondJalan === 'Aspal Sedang'
              ? '#eab308'
              : '#dc2626';

        const li = document.createElement('li');
        li.className = 'zone-point-item';
        li.title = 'Klik untuk menuju titik ini di peta';
        li.innerHTML = `
          <span class="color-dot" style="background:${dotColor}"></span>
          <span class="zone-point-name">${escapeHtml(pt.kode)} · ${escapeHtml(pt.nama)}</span>
          <span class="zone-point-road">${escapeHtml(pt.kondJalan.replace('Aspal ', ''))}</span>
        `;
        li.addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof onSelectPoint === 'function') {
            onSelectPoint(pt.feature);
          }
        });
        ptList.appendChild(li);
      });

      toggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isHidden = ptList.classList.toggle('hidden');
        toggleBtn.textContent = isHidden
          ? `Lihat ${details.pointsInside.length} titik di dalam zona ▾`
          : `Sembunyikan daftar titik ▴`;
      });

      card.appendChild(toggleBtn);
      card.appendChild(ptList);
    }

    card.addEventListener('click', () => {
      if (typeof onZoomToZone === 'function') {
        onZoomToZone(feature);
      }
    });

    return card;
  };

  priorityContainer.innerHTML = '';
  priorityZones.forEach((f) => priorityContainer.appendChild(createZoneCard(f, true)));

  allZonesContainer.innerHTML = '';
  sorted.forEach((f) => allZonesContainer.appendChild(createZoneCard(f, false)));
}

/**
 * Helper sanitasi HTML sederhana untuk mencegah injeksi teks atribut.
 */
function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
