-- ============================================================================
-- Setup Database Spasial PostGIS di Supabase
-- Proyek: WebGIS Aksesibilitas Fasilitas Pendidikan Kota Pekanbaru (Kelompok 3)
-- Sumber Data: public/data/01_data_point.json .. 04_data_hasil_analisis.json
-- ============================================================================

-- 1. Aktifkan ekstensi PostGIS untuk tipe data geometri (EPSG:4326)
CREATE EXTENSION IF NOT EXISTS postgis;

-- 2. Bersihkan objek lama agar skrip aman dijalankan ulang (idempoten)
DROP FUNCTION IF EXISTS public.get_layer_geojson(text);
DROP TABLE IF EXISTS public.titik_pendidikan CASCADE;
DROP TABLE IF EXISTS public.rute_akses CASCADE;
DROP TABLE IF EXISTS public.zona_pendidikan CASCADE;
DROP TABLE IF EXISTS public.zona_hasil_analisis CASCADE;

-- 3. Buat 4 tabel spasial
CREATE TABLE public.titik_pendidikan (
  id BIGSERIAL PRIMARY KEY,
  "Kode" TEXT NOT NULL UNIQUE,
  "Title" TEXT NOT NULL,
  "Nama" TEXT NOT NULL,
  "Jenis" TEXT NOT NULL,
  "Kond_Jalan" TEXT NOT NULL,
  "Pedestrian" TEXT NOT NULL,
  "Transport" TEXT NOT NULL,
  "Trans_Utama" TEXT NOT NULL,
  "Elevasi" DOUBLE PRECISION,
  "Latitude" DOUBLE PRECISION NOT NULL,
  "Longitude" DOUBLE PRECISION NOT NULL,
  "Tanggal" TEXT,
  "Foto" TEXT DEFAULT '',
  "Skor_Akses" DOUBLE PRECISION NOT NULL,
  "Kelas_Akses" TEXT NOT NULL,
  "Sumber" TEXT NOT NULL,
  geom geometry(Point, 4326) NOT NULL
);

CREATE TABLE public.rute_akses (
  id BIGSERIAL PRIMARY KEY,
  "Kode" TEXT NOT NULL UNIQUE,
  "Title" TEXT NOT NULL,
  "Dari" TEXT NOT NULL,
  "Tujuan" TEXT NOT NULL,
  "Kode_Tujuan" TEXT,
  "Via" TEXT,
  "Panjang_m" DOUBLE PRECISION NOT NULL,
  "Waktu_mnt" DOUBLE PRECISION NOT NULL,
  "Kond_Jalan" TEXT NOT NULL,
  "Pedestrian" TEXT NOT NULL,
  "Transport" TEXT NOT NULL,
  "Sumber" TEXT NOT NULL,
  geom geometry(LineString, 4326) NOT NULL
);

CREATE TABLE public.zona_pendidikan (
  id BIGSERIAL PRIMARY KEY,
  "Kode" TEXT NOT NULL UNIQUE,
  "Title" TEXT NOT NULL,
  "Nama" TEXT NOT NULL,
  "Jenis_Zona" TEXT NOT NULL,
  "Jml_Titik" INTEGER NOT NULL,
  "Jarak_m" DOUBLE PRECISION NOT NULL,
  "Waktu_mnt" DOUBLE PRECISION NOT NULL,
  "Kond_Jalan" TEXT NOT NULL,
  "Pedestrian" TEXT NOT NULL,
  "Transport" TEXT NOT NULL,
  "Luas_ha" DOUBLE PRECISION NOT NULL,
  "Sumber" TEXT NOT NULL,
  geom geometry(Polygon, 4326) NOT NULL
);

CREATE TABLE public.zona_hasil_analisis (
  id BIGSERIAL PRIMARY KEY,
  "Kode" TEXT NOT NULL UNIQUE,
  "Title" TEXT NOT NULL,
  "Nama" TEXT NOT NULL,
  "Jenis_Zona" TEXT NOT NULL,
  "Jml_Titik" INTEGER NOT NULL,
  "Jarak_m" DOUBLE PRECISION NOT NULL,
  "Waktu_mnt" DOUBLE PRECISION NOT NULL,
  "Kond_Jalan" TEXT NOT NULL,
  "Pedestrian" TEXT NOT NULL,
  "Transport" TEXT NOT NULL,
  "Luas_ha" DOUBLE PRECISION NOT NULL,
  "Join_Count" INTEGER NOT NULL,
  "S_Jarak" INTEGER NOT NULL,
  "S_Jalan" INTEGER NOT NULL,
  "S_Ped" INTEGER NOT NULL,
  "S_Trans" INTEGER NOT NULL,
  "Skor" DOUBLE PRECISION NOT NULL,
  "Kelas" TEXT NOT NULL,
  "Metode" TEXT NOT NULL,
  geom geometry(Polygon, 4326) NOT NULL
);

-- 4. Indeks spasial GIST untuk mempercepat query spasial
CREATE INDEX idx_titik_pendidikan_geom ON public.titik_pendidikan USING GIST (geom);
CREATE INDEX idx_rute_akses_geom ON public.rute_akses USING GIST (geom);
CREATE INDEX idx_zona_pendidikan_geom ON public.zona_pendidikan USING GIST (geom);
CREATE INDEX idx_zona_hasil_analisis_geom ON public.zona_hasil_analisis USING GIST (geom);

-- 5. Insert data 30 titik fasilitas pendidikan
INSERT INTO public.titik_pendidikan ("Kode", "Title", "Nama", "Jenis", "Kond_Jalan", "Pedestrian", "Transport", "Trans_Utama", "Elevasi", "Latitude", "Longitude", "Tanggal", "Foto", "Skor_Akses", "Kelas_Akses", "Sumber", geom) VALUES
  ('P01', 'P01_HALTE SDN 36 PEKANBARU', 'HALTE SDN 36 PEKANBARU', 'Halte', 'Aspal Baik', 'Ada Trotoar', 'Bus TMP / Angkot / Ojol / Motor Pribadi', 'Bus TMP', 21.68, 0.5250881, 101.458851, '2026-10-02T11:22:48+07:00', '', 3.0, 'Tinggi', 'Survei lapangan Avenza Maps', ST_SetSRID(ST_MakePoint(101.458851, 0.5250881), 4326)),
  ('P02', 'P02_SD KARTIKA PEKANBARU', 'SD KARTIKA PEKANBARU', 'SD', 'Aspal Sedang', 'Tidak Ada', 'Angkot / Ojol / Motor Pribadi', 'Angkot', 18.0, 0.5245914, 101.4566528, '2026-10-02T11:28:48+07:00', 'images/P02_01.jpg;images/P02_02.jpg', 1.92, 'Sedang', 'Survei lapangan Avenza Maps; Foto: Kemendikdasmen (Sekolah Kita)', ST_SetSRID(ST_MakePoint(101.4566528, 0.5245914), 4326)),
  ('P03', 'P03_SDN 36 PEKANBARU', 'SDN 36 PEKANBARU', 'SD', 'Aspal Baik', 'Ada Trotoar', 'Angkot / Bus TMP / Ojol / Motor Pribadi', 'Bus TMP', 21.11, 0.5252457, 101.4580541, '2026-10-02T11:21:02+07:00', 'images/P03_01.jpg;images/P03_02.jpg', 3.0, 'Tinggi', 'Survei lapangan Avenza Maps; Foto: Kemendikdasmen (Sekolah Kita)', ST_SetSRID(ST_MakePoint(101.4580541, 0.5252457), 4326)),
  ('P04', 'P04_SMA AL AZHAR PEKANBARU', 'SMA AL AZHAR PEKANBARU', 'SMA', 'Aspal Baik', 'Ada Trotoar', 'Bus TMP / Angkot / Ojol / Motor Pribadi', 'Bus TMP', 11.85, 0.5191424, 101.4588015, '2026-10-02T11:45:28+07:00', 'images/P04_01.jpg;images/P04_02.jpg', 3.0, 'Tinggi', 'Survei lapangan Avenza Maps; Foto: Kemendikdasmen (Sekolah Kita)', ST_SetSRID(ST_MakePoint(101.4588015, 0.5191424), 4326)),
  ('P05', 'P05_SMA HANDAYANI PEKANBARU', 'SMA HANDAYANI PEKANBARU', 'SMA', 'Aspal Sedang', 'Tidak Ada', 'Angkot / Ojol / Motor Pribadi', 'Angkot', 16.24, 0.523961, 101.4553444, '2026-10-02T11:41:01+07:00', 'images/P05_01.jpg;images/P05_02.jpg', 1.92, 'Sedang', 'Survei lapangan Avenza Maps; Foto: Kemendikdasmen (Sekolah Kita)', ST_SetSRID(ST_MakePoint(101.4553444, 0.523961), 4326)),
  ('P06', 'P06_SMAN 9 PEKANBARU', 'SMAN 9 PEKANBARU', 'SMA', 'Aspal Baik', 'Ada Trotoar', 'Bus TMP / Angkot / Ojol / Motor Pribadi', 'Bus TMP', 23.0, 0.5261601, 101.4580627, '2026-10-02T11:16:39+07:00', 'images/P06_01.jpg;images/P06_02.jpg', 3.0, 'Tinggi', 'Survei lapangan Avenza Maps; Foto: Kemendikdasmen (Sekolah Kita)', ST_SetSRID(ST_MakePoint(101.4580627, 0.5261601), 4326)),
  ('P07', 'P07_SMKN 1 PEKANBARU', 'SMKN 1 PEKANBARU', 'SMK', 'Aspal Baik', 'Ada Trotoar', 'Bus TMP / Angkot / Ojol / Motor Pribadi', 'Bus TMP', 23.04, 0.5260446, 101.4588767, '2026-10-02T11:19:14+07:00', 'images/P07_01.jpg;images/P07_02.jpg', 3.0, 'Tinggi', 'Survei lapangan Avenza Maps; Foto: Kemendikdasmen (Sekolah Kita)', ST_SetSRID(ST_MakePoint(101.4588767, 0.5260446), 4326)),
  ('P08', 'P08_SMKN 3 PEKANBARU', 'SMKN 3 PEKANBARU', 'SMK', 'Aspal Sedang', 'Tidak Ada', 'Angkot / Ojol / Motor Pribadi', 'Angkot', 18.73, 0.5217587, 101.4559459, '2026-10-02T11:37:09+07:00', 'images/P08_01.jpg;images/P08_02.jpg', 1.92, 'Sedang', 'Survei lapangan Avenza Maps; Foto: Kemendikdasmen (Sekolah Kita)', ST_SetSRID(ST_MakePoint(101.4559459, 0.5217587), 4326)),
  ('P09', 'P09_SMP KARTIKA PEKANBARU', 'SMP KARTIKA PEKANBARU', 'SMP', 'Aspal Sedang', 'Tidak Ada', 'Angkot / Ojol / Motor Pribadi', 'Angkot', 20.95, 0.5234378, 101.4566285, '2026-10-02T11:35:21+07:00', 'images/P09_01.jpg;images/P09_02.jpg', 1.92, 'Sedang', 'Survei lapangan Avenza Maps; Foto: Kemendikdasmen (Sekolah Kita)', ST_SetSRID(ST_MakePoint(101.4566285, 0.5234378), 4326)),
  ('P10', 'P10_SMPN 4 PEKANBARU', 'SMPN 4 PEKANBARU', 'SMP', 'Aspal Baik', 'Ada Trotoar', 'Angkot / Bus TMP / Ojol / Motor Pribadi', 'Bus TMP', 20.06, 0.5261119, 101.456405, '2026-10-02T11:13:07+07:00', 'images/P10_01.jpg;images/P10_02.jpg', 3.0, 'Tinggi', 'Survei lapangan Avenza Maps; Foto: Kemendikdasmen (Sekolah Kita)', ST_SetSRID(ST_MakePoint(101.456405, 0.5261119), 4326)),
  ('P11', 'P11_SMPN 10 PEKANBARU', 'SMPN 10 PEKANBARU', 'SMP', 'Aspal Sedang', 'Tidak Ada', 'Angkot / Ojol / Motor Pribadi', 'Angkot', 22.07, 0.5269671, 101.4562765, '2026-10-02T11:10:05+07:00', 'images/P11_01.jpg;images/P11_02.jpg', 1.92, 'Sedang', 'Survei lapangan Avenza Maps; Foto: Kemendikdasmen (Sekolah Kita)', ST_SetSRID(ST_MakePoint(101.4562765, 0.5269671), 4326)),
  ('P12', 'P12_TK KARTIKA PEKANBARU', 'TK KARTIKA PEKANBARU', 'TK', 'Aspal Sedang', 'Tidak Ada', 'Angkot / Ojol / Motor Pribadi', 'Angkot', 20.98, 0.5248481, 101.4569569, '2026-10-02T11:27:24+07:00', '', 1.92, 'Sedang', 'Survei lapangan Avenza Maps', ST_SetSRID(ST_MakePoint(101.4569569, 0.5248481), 4326)),
  ('P13', 'P13_TK PERTIWI PEKANBARU', 'TK PERTIWI PEKANBARU', 'TK', 'Aspal Baik', 'Ada Trotoar', 'Angkot / Ojol / Motor Pribadi', 'Angkot', 22.62, 0.5264894, 101.4580483, '2026-10-02T11:17:27+07:00', '', 3.0, 'Tinggi', 'Survei lapangan Avenza Maps', ST_SetSRID(ST_MakePoint(101.4580483, 0.5264894), 4326)),
  ('P14', 'P14_MADRASAH IBTIDAIYAH 1 PEKANBARU', 'MADRASAH IBTIDAIYAH 1 PEKANBARU', 'MI', 'Aspal Berlubang', 'Tidak Ada', 'Ojol / Motor Pribadi', 'Ojol', 17.19, 0.5133755, 101.4491033, '2026-10-02T11:36:15+07:00', 'images/P14_01.jpg;images/P14_02.jpg', 1.25, 'Rendah', 'Survei lapangan Avenza Maps', ST_SetSRID(ST_MakePoint(101.4491033, 0.5133755), 4326)),
  ('P15', 'P15_MAN 2 PEKANBARU', 'MAN 2 PEKANBARU', 'MA', 'Aspal Sedang', 'Tidak Ada', 'Angkot / Ojol / Motor Pribadi', 'Angkot', 16.89, 0.5101876, 101.4523675, '2026-10-02T10:59:54+07:00', 'images/P15_01.jpg;images/P15_02.jpg', 1.92, 'Sedang', 'Survei lapangan Avenza Maps', ST_SetSRID(ST_MakePoint(101.4523675, 0.5101876), 4326)),
  ('P16', 'P16_SDN 26 PEKANBARU', 'SDN 26 PEKANBARU', 'SD', 'Aspal Sedang', 'Ada Trotoar', 'Angkot / Ojol / Motor Pribadi', 'Angkot', 14.54, 0.509653, 101.4579793, '2026-10-02T10:43:47+07:00', 'images/P16_01.jpg;images/P16_02.jpg', 2.58, 'Tinggi', 'Survei lapangan Avenza Maps', ST_SetSRID(ST_MakePoint(101.4579793, 0.509653), 4326)),
  ('P17', 'P17_SDN 39 PEKANBARU', 'SDN 39 PEKANBARU', 'SD', 'Aspal Sedang', 'Tidak Ada', 'Angkot / Ojol / Motor Pribadi', 'Angkot', 17.97, 0.5121996, 101.4562988, '2026-10-02T10:32:58+07:00', 'images/P17_01.jpg', 1.92, 'Sedang', 'Survei lapangan Avenza Maps', ST_SetSRID(ST_MakePoint(101.4562988, 0.5121996), 4326)),
  ('P18', 'P18_SDN 51 PEKANBARU', 'SDN 51 PEKANBARU', 'SD', 'Aspal Sedang', 'Tidak Ada', 'Angkot / Ojol / Motor Pribadi', 'Angkot', 19.2, 0.5250547, 101.4556448, '2026-10-02T11:14:09+07:00', 'images/P18_01.jpg;images/P18_02.jpg', 1.92, 'Sedang', 'Survei lapangan Avenza Maps', ST_SetSRID(ST_MakePoint(101.4556448, 0.5250547), 4326)),
  ('P19', 'P19_SDN 88 PEKANBARU', 'SDN 88 PEKANBARU', 'SD', 'Aspal Berlubang', 'Tidak Ada', 'Angkot / Ojol / Motor Pribadi', 'Angkot', 12.59, 0.5205077, 101.4563708, '2026-10-02T11:10:48+07:00', 'images/P19_01.jpg;images/P19_02.jpg;images/P19_03.jpg', 1.5, 'Rendah', 'Survei lapangan Avenza Maps', ST_SetSRID(ST_MakePoint(101.4563708, 0.5205077), 4326)),
  ('P20', 'P20_SMAN 8 PEKANBARU', 'SMAN 8 PEKANBARU', 'SMA', 'Aspal Sedang', 'Tidak Ada', 'Angkot / Ojol / Motor Pribadi', 'Angkot', 16.86, 0.5096879, 101.4561462, '2026-10-02T10:58:56+07:00', 'images/P20_01.jpg;images/P20_02.jpg;images/P20_03.jpg;images/P20_04.jpg', 1.92, 'Sedang', 'Survei lapangan Avenza Maps', ST_SetSRID(ST_MakePoint(101.4561462, 0.5096879), 4326)),
  ('P21', 'P21_SMA SANTA MARIA PEKANBARU', 'SMA SANTA MARIA PEKANBARU', 'SMA', 'Aspal Baik', 'Ada Trotoar', 'Bus TMP / Angkot / Ojol / Motor Pribadi', 'Bus TMP', 20.46, 0.5132489, 101.4577248, '2026-10-02T10:23:18+07:00', 'images/P21_01.jpg;images/P21_02.jpg', 3.0, 'Tinggi', 'Survei lapangan Avenza Maps', ST_SetSRID(ST_MakePoint(101.4577248, 0.5132489), 4326)),
  ('P22', 'P22_SMAN 1 PEKANBARU', 'SMAN 1 PEKANBARU', 'SMA', 'Aspal Baik', 'Ada Trotoar', 'Bus TMP / Angkot / Ojol / Motor Pribadi', 'Bus TMP', 22.0, 0.5258737, 101.453797, '2026-10-02T11:46:36+07:00', 'images/P22_01.jpg;images/P22_02.jpg', 3.0, 'Tinggi', 'Survei lapangan Avenza Maps', ST_SetSRID(ST_MakePoint(101.453797, 0.5258737), 4326)),
  ('P23', 'P23_SMKN 2 PEKANBARU', 'SMKN 2 PEKANBARU', 'SMK', 'Aspal Sedang', 'Tidak Ada', 'Angkot / Ojol / Motor Pribadi', 'Angkot', 16.58, 0.510429, 101.455657, '2026-10-02T10:15:10+07:00', 'images/P23_01.jpg;images/P23_02.jpg;images/P23_03.jpg', 1.92, 'Sedang', 'Survei lapangan Avenza Maps', ST_SetSRID(ST_MakePoint(101.455657, 0.510429), 4326)),
  ('P24', 'P24_SMPN 5 PEKANBARU', 'SMPN 5 PEKANBARU', 'SMP', 'Aspal Sedang', 'Tidak Ada', 'Angkot / Ojol / Motor Pribadi', 'Angkot', 20.55, 0.5268996, 101.453719, '2026-10-02T11:24:04+07:00', 'images/P24_01.jpg;images/P24_02.jpg', 1.92, 'Sedang', 'Survei lapangan Avenza Maps', ST_SetSRID(ST_MakePoint(101.453719, 0.5268996), 4326)),
  ('P25', 'P25_SMPN 14 PEKANBARU', 'SMPN 14 PEKANBARU', 'SMP', 'Aspal Berlubang', 'Tidak Ada', 'Angkot / Ojol / Motor Pribadi', 'Angkot', 17.51, 0.52506, 101.4548878, '2026-10-02T11:15:44+07:00', 'images/P25_01.jpg;images/P25_02.jpg;images/P25_03.jpg', 1.5, 'Rendah', 'Survei lapangan Avenza Maps', ST_SetSRID(ST_MakePoint(101.4548878, 0.52506), 4326)),
  ('P26', 'P26_SMPN 13 PEKANBARU', 'SMPN 13 PEKANBARU', 'SMP', 'Aspal Sedang', 'Tidak Ada', 'Angkot / Ojol / Motor Pribadi', 'Angkot', 15.86, 0.5129562, 101.4574526, '2026-10-02T10:28:55+07:00', 'images/P26_01.jpg', 1.92, 'Sedang', 'Survei lapangan Avenza Maps', ST_SetSRID(ST_MakePoint(101.4574526, 0.5129562), 4326)),
  ('P27', 'P27_SMPN 1 PEKANBARU', 'SMPN 1 PEKANBARU', 'SMP', 'Aspal Baik', 'Ada Trotoar', 'Angkot / Bus TMP / Ojol / Motor Pribadi', 'Bus TMP', 19.74, 0.5265287, 101.4537484, '2026-10-02T11:25:29+07:00', 'images/P27_01.jpg;images/P27_02.jpg', 3.0, 'Tinggi', 'Survei lapangan Avenza Maps', ST_SetSRID(ST_MakePoint(101.4537484, 0.5265287), 4326)),
  ('P28', 'P28_SMA MUHAMMADIYAH 1 PEKANBARU', 'SMA MUHAMMADIYAH 1 PEKANBARU', 'SMA', 'Aspal Sedang', 'Tidak Ada', 'Angkot / Ojol / Motor Pribadi', 'Angkot', 18.5, 0.52115, 101.44251, '2026-10-02T11:50:00+07:00', 'images/P28_01.jpg;images/P28_02.jpg', 1.92, 'Sedang', 'Survei lapangan Avenza Maps; Foto: Kemendikdasmen (Sekolah Kita)', ST_SetSRID(ST_MakePoint(101.44251, 0.52115), 4326)),
  ('P29', 'P29_SMPN 2 PEKANBARU', 'SMPN 2 PEKANBARU', 'SMP', 'Aspal Baik', 'Ada Trotoar', 'Angkot / Bus TMP / Ojol / Motor Pribadi', 'Bus TMP', 21.0, 0.52843, 101.44812, '2026-10-02T11:55:00+07:00', 'images/P29_01.jpg;images/P29_02.jpg', 3.0, 'Tinggi', 'Survei lapangan Avenza Maps; Foto: Kemendikdasmen (Sekolah Kita)', ST_SetSRID(ST_MakePoint(101.44812, 0.52843), 4326)),
  ('P30', 'P30_SDN 1 PEKANBARU', 'SDN 1 PEKANBARU', 'SD', 'Aspal Sedang', 'Tidak Ada', 'Angkot / Ojol / Motor Pribadi', 'Angkot', 21.5, 0.53021, 101.44534, '2026-10-02T12:00:00+07:00', 'images/P30_01.jpg;images/P30_02.jpg', 1.92, 'Sedang', 'Survei lapangan Avenza Maps; Foto: Kemendikdasmen (Sekolah Kita)', ST_SetSRID(ST_MakePoint(101.44534, 0.53021), 4326));

-- 6. Insert data 5 rute akses estimasi
INSERT INTO public.rute_akses ("Kode", "Title", "Dari", "Tujuan", "Kode_Tujuan", "Via", "Panjang_m", "Waktu_mnt", "Kond_Jalan", "Pedestrian", "Transport", "Sumber", geom) VALUES
  ('L01', 'L01_Rute menuju SMPN 2 PEKANBARU', 'HALTE SDN 36 PEKANBARU', 'SMPN 2 PEKANBARU', 'P29', 'P02, P10, P22', 1405.7, 4.7, 'Aspal Baik', 'Ada Trotoar', 'Bus TMP', 'Estimasi: garis dibentuk dari titik-titik survei (belum mengikuti badan jalan)', ST_SetSRID(ST_GeomFromText('LINESTRING(101.458851 0.5250881, 101.4566528 0.5245914, 101.456405 0.5261119, 101.453797 0.5258737, 101.44812 0.52843)'), 4326)),
  ('L02', 'L02_Rute menuju SMA AL AZHAR PEKANBARU', 'SMPN 10 PEKANBARU', 'SMA AL AZHAR PEKANBARU', 'P04', 'P10, P03, P09', 1091.5, 3.6, 'Aspal Baik', 'Ada Trotoar', 'Bus TMP', 'Estimasi: garis dibentuk dari titik-titik survei (belum mengikuti badan jalan)', ST_SetSRID(ST_GeomFromText('LINESTRING(101.4562765 0.5269671, 101.456405 0.5261119, 101.4580541 0.5252457, 101.4566285 0.5234378, 101.4588015 0.5191424)'), 4326)),
  ('L03', 'L03_Rute menuju SDN 26 PEKANBARU', 'SMA AL AZHAR PEKANBARU', 'SDN 26 PEKANBARU', 'P16', 'P21, P26', 1077.4, 3.6, 'Aspal Sedang', 'Ada Trotoar', 'Angkot', 'Estimasi: garis dibentuk dari titik-titik survei (belum mengikuti badan jalan)', ST_SetSRID(ST_GeomFromText('LINESTRING(101.4588015 0.5191424, 101.4577248 0.5132489, 101.4574526 0.5129562, 101.4579793 0.509653)'), 4326)),
  ('L04', 'L04_Rute menuju MADRASAH IBTIDAIYAH 1 PEKANBARU', 'SDN 26 PEKANBARU', 'MADRASAH IBTIDAIYAH 1 PEKANBARU', 'P14', 'P20, P23', 1102.0, 2.8, 'Aspal Sedang', 'Tidak Ada', 'Ojol', 'Estimasi: garis dibentuk dari titik-titik survei (belum mengikuti badan jalan)', ST_SetSRID(ST_GeomFromText('LINESTRING(101.4579793 0.509653, 101.4561462 0.5096879, 101.455657 0.510429, 101.4491033 0.5133755)'), 4326)),
  ('L05', 'L05_Rute menuju SDN 88 PEKANBARU', 'SMKN 2 PEKANBARU', 'SDN 88 PEKANBARU', 'P19', 'P17', 1127.7, 3.8, 'Aspal Sedang', 'Tidak Ada', 'Angkot', 'Estimasi: garis dibentuk dari titik-titik survei (belum mengikuti badan jalan)', ST_SetSRID(ST_GeomFromText('LINESTRING(101.455657 0.510429, 101.4562988 0.5121996, 101.4563708 0.5205077)'), 4326));

-- 7. Insert data 5 zona sekolah & permukiman
INSERT INTO public.zona_pendidikan ("Kode", "Title", "Nama", "Jenis_Zona", "Jml_Titik", "Jarak_m", "Waktu_mnt", "Kond_Jalan", "Pedestrian", "Transport", "Luas_ha", "Sumber", geom) VALUES
  ('A01', 'A01_Zona Pendidikan 1', 'Zona Pendidikan 1 (sekitar SMPN 2 PEKANBARU)', 'Zona Permukiman', 3, 432, 1.4, 'Aspal Sedang', 'Tidak Ada', 'Angkot', 62.02, 'Estimasi: convex hull titik survei + buffer 150 m (belum berupa batas permukiman sebenarnya)', ST_SetSRID(ST_GeomFromText('POLYGON((101.4411632 0.5211505, 101.4412092 0.5215014, 101.4440392 0.5305614, 101.4441739 0.5308884, 101.444388 0.5311691, 101.444667 0.5313845, 101.4449919 0.5315198, 101.4453405 0.5315659, 101.4456891 0.5315195, 101.4460139 0.5313839, 101.4487939 0.5296039, 101.4490727 0.5293884, 101.4492867 0.5291075, 101.4494211 0.5287804, 101.4494668 0.5284295, 101.4494208 0.5280786, 101.4492861 0.5277516, 101.449072 0.5274709, 101.443462 0.5201909, 101.443183 0.5199755, 101.4428581 0.5198402, 101.4425095 0.5197941, 101.4421609 0.5198405, 101.4418361 0.5199761, 101.4415573 0.5201916, 101.4413433 0.5204725, 101.4412089 0.5207996, 101.4411632 0.5211505))'), 4326)),
  ('A02', 'A02_Zona Pendidikan 2', 'Zona Pendidikan 2 (sekitar SMPN 4 PEKANBARU)', 'Zona Sekolah', 16, 67.6, 0.2, 'Aspal Baik', 'Tidak Ada', 'Angkot', 45.38, 'Estimasi: convex hull titik survei + buffer 150 m (belum berupa batas permukiman sebenarnya)', ST_SetSRID(ST_GeomFromText('POLYGON((101.4523721 0.5269001, 101.4524182 0.527251, 101.4525529 0.527578, 101.452767 0.5278587, 101.453046 0.528074, 101.4533709 0.5282094, 101.4537195 0.5282554, 101.456277 0.5283229, 101.4566256 0.5282766, 101.4583974 0.5277989, 101.4587222 0.5276633, 101.4595505 0.5272185, 101.4598294 0.5270029, 101.4600433 0.526722, 101.4601777 0.526395, 101.4602235 0.5260441, 101.4601978 0.5250876, 101.4601518 0.5247367, 101.4600171 0.5244097, 101.459803 0.524129, 101.4595239 0.5239137, 101.4573014 0.5222634, 101.4569766 0.5221281, 101.456628 0.522082, 101.4562794 0.5221283, 101.4549953 0.5226515, 101.4546705 0.522787, 101.4543917 0.5230026, 101.4528443 0.5249153, 101.4526304 0.5251962, 101.452496 0.5255233, 101.4524502 0.5258742, 101.4523721 0.5269001))'), 4326)),
  ('A03', 'A03_Zona Pendidikan 3', 'Zona Pendidikan 3 (sekitar SDN 88 PEKANBARU)', 'Zona Permukiman', 3, 99.8, 0.3, 'Aspal Berlubang', 'Tidak Ada', 'Angkot', 21.79, 'Estimasi: convex hull titik survei + buffer 150 m (belum berupa batas permukiman sebenarnya)', ST_SetSRID(ST_GeomFromText('POLYGON((101.4545991 0.5217593, 101.4546452 0.5221102, 101.4547798 0.5224371, 101.454994 0.5227178, 101.455273 0.5229332, 101.4555979 0.5230685, 101.4559465 0.5231146, 101.456295 0.5230682, 101.4566198 0.5229327, 101.4568987 0.5227171, 101.4597542 0.5201007, 101.4599682 0.5198199, 101.4601026 0.5194928, 101.4601483 0.5191419, 101.4601023 0.518791, 101.4599676 0.518464, 101.4597535 0.5181833, 101.4594745 0.5179679, 101.4591496 0.5178326, 101.458801 0.5177866, 101.4584524 0.5178329, 101.4581277 0.5179685, 101.455697 0.5193338, 101.4554181 0.5195494, 101.4552042 0.5198302, 101.4550698 0.5201573, 101.4546449 0.5214083, 101.4545991 0.5217593))'), 4326)),
  ('A04', 'A04_Zona Pendidikan 4', 'Zona Pendidikan 4 (sekitar MAN 2 PEKANBARU)', 'Zona Permukiman', 2, 253.3, 0.6, 'Aspal Berlubang', 'Tidak Ada', 'Ojol', 22.18, 'Estimasi: convex hull titik survei + buffer 150 m (belum berupa batas permukiman sebenarnya)', ST_SetSRID(ST_GeomFromText('POLYGON((101.4477565 0.513376, 101.4478025 0.5137269, 101.4479372 0.5140539, 101.4481513 0.5143346, 101.4484304 0.51455, 101.4487552 0.5146853, 101.4491038 0.5147313, 101.4494524 0.514685, 101.4497772 0.5145494, 101.450056 0.5143339, 101.4533202 0.5111459, 101.4535342 0.510865, 101.4536686 0.510538, 101.4537143 0.5101871, 101.4536683 0.5098362, 101.4535336 0.5095092, 101.4533195 0.5092285, 101.4530405 0.5090131, 101.4527156 0.5088778, 101.452367 0.5088317, 101.4520184 0.5088781, 101.4516937 0.5090136, 101.4514148 0.5092292, 101.4481506 0.5124171, 101.4479367 0.512698, 101.4478023 0.5130251, 101.4477565 0.513376))'), 4326)),
  ('A05', 'A05_Zona Pendidikan 5', 'Zona Pendidikan 5 (sekitar SDN 39 PEKANBARU)', 'Zona Sekolah', 6, 139, 0.5, 'Aspal Sedang', 'Tidak Ada', 'Angkot', 30.53, 'Estimasi: convex hull titik survei + buffer 150 m (belum berupa batas permukiman sebenarnya)', ST_SetSRID(ST_GeomFromText('POLYGON((101.4543102 0.5104295, 101.4543562 0.5107804, 101.454998 0.5125511, 101.4551327 0.512878, 101.4553468 0.5131587, 101.4556259 0.5133741, 101.4570518 0.5144233, 101.4573767 0.5145587, 101.4577253 0.5146047, 101.4580739 0.5145584, 101.4583986 0.5144228, 101.4586775 0.5142072, 101.4588914 0.5139264, 101.4590258 0.5135993, 101.4590716 0.5132484, 101.4593261 0.5096524, 101.4592801 0.5093015, 101.4591454 0.5089746, 101.4589313 0.5086939, 101.4586522 0.5084785, 101.4583274 0.5083432, 101.4579788 0.5082971, 101.4561457 0.5083321, 101.4557972 0.5083784, 101.4554724 0.508514, 101.4551935 0.5087295, 101.4549796 0.5090104, 101.4544904 0.5097515, 101.4543559 0.5100786, 101.4543102 0.5104295))'), 4326));

-- 8. Insert data 5 zona hasil analisis weighted scoring
INSERT INTO public.zona_hasil_analisis ("Kode", "Title", "Nama", "Jenis_Zona", "Jml_Titik", "Jarak_m", "Waktu_mnt", "Kond_Jalan", "Pedestrian", "Transport", "Luas_ha", "Join_Count", "S_Jarak", "S_Jalan", "S_Ped", "S_Trans", "Skor", "Kelas", "Metode", geom) VALUES
  ('A01', 'A01_Zona Pendidikan 1', 'Zona Pendidikan 1 (sekitar SMPN 2 PEKANBARU)', 'Zona Permukiman', 3, 432, 1.4, 'Aspal Sedang', 'Tidak Ada', 'Angkot', 62.02, 6, 3, 2, 1, 3, 2.35, 'Tinggi', 'Weighted scoring: Jarak 40% + Kondisi Jalan 25% + Pedestrian 20% + Transportasi 15%', ST_SetSRID(ST_GeomFromText('POLYGON((101.4411632 0.5211505, 101.4412092 0.5215014, 101.4440392 0.5305614, 101.4441739 0.5308884, 101.444388 0.5311691, 101.444667 0.5313845, 101.4449919 0.5315198, 101.4453405 0.5315659, 101.4456891 0.5315195, 101.4460139 0.5313839, 101.4487939 0.5296039, 101.4490727 0.5293884, 101.4492867 0.5291075, 101.4494211 0.5287804, 101.4494668 0.5284295, 101.4494208 0.5280786, 101.4492861 0.5277516, 101.449072 0.5274709, 101.443462 0.5201909, 101.443183 0.5199755, 101.4428581 0.5198402, 101.4425095 0.5197941, 101.4421609 0.5198405, 101.4418361 0.5199761, 101.4415573 0.5201916, 101.4413433 0.5204725, 101.4412089 0.5207996, 101.4411632 0.5211505))'), 4326)),
  ('A02', 'A02_Zona Pendidikan 2', 'Zona Pendidikan 2 (sekitar SMPN 4 PEKANBARU)', 'Zona Sekolah', 16, 67.6, 0.2, 'Aspal Baik', 'Tidak Ada', 'Angkot', 45.38, 19, 3, 3, 1, 3, 2.6, 'Tinggi', 'Weighted scoring: Jarak 40% + Kondisi Jalan 25% + Pedestrian 20% + Transportasi 15%', ST_SetSRID(ST_GeomFromText('POLYGON((101.4523721 0.5269001, 101.4524182 0.527251, 101.4525529 0.527578, 101.452767 0.5278587, 101.453046 0.528074, 101.4533709 0.5282094, 101.4537195 0.5282554, 101.456277 0.5283229, 101.4566256 0.5282766, 101.4583974 0.5277989, 101.4587222 0.5276633, 101.4595505 0.5272185, 101.4598294 0.5270029, 101.4600433 0.526722, 101.4601777 0.526395, 101.4602235 0.5260441, 101.4601978 0.5250876, 101.4601518 0.5247367, 101.4600171 0.5244097, 101.459803 0.524129, 101.4595239 0.5239137, 101.4573014 0.5222634, 101.4569766 0.5221281, 101.456628 0.522082, 101.4562794 0.5221283, 101.4549953 0.5226515, 101.4546705 0.522787, 101.4543917 0.5230026, 101.4528443 0.5249153, 101.4526304 0.5251962, 101.452496 0.5255233, 101.4524502 0.5258742, 101.4523721 0.5269001))'), 4326)),
  ('A03', 'A03_Zona Pendidikan 3', 'Zona Pendidikan 3 (sekitar SDN 88 PEKANBARU)', 'Zona Permukiman', 3, 99.8, 0.3, 'Aspal Berlubang', 'Tidak Ada', 'Angkot', 21.79, 21, 3, 1, 1, 3, 2.1, 'Sedang', 'Weighted scoring: Jarak 40% + Kondisi Jalan 25% + Pedestrian 20% + Transportasi 15%', ST_SetSRID(ST_GeomFromText('POLYGON((101.4545991 0.5217593, 101.4546452 0.5221102, 101.4547798 0.5224371, 101.454994 0.5227178, 101.455273 0.5229332, 101.4555979 0.5230685, 101.4559465 0.5231146, 101.456295 0.5230682, 101.4566198 0.5229327, 101.4568987 0.5227171, 101.4597542 0.5201007, 101.4599682 0.5198199, 101.4601026 0.5194928, 101.4601483 0.5191419, 101.4601023 0.518791, 101.4599676 0.518464, 101.4597535 0.5181833, 101.4594745 0.5179679, 101.4591496 0.5178326, 101.458801 0.5177866, 101.4584524 0.5178329, 101.4581277 0.5179685, 101.455697 0.5193338, 101.4554181 0.5195494, 101.4552042 0.5198302, 101.4550698 0.5201573, 101.4546449 0.5214083, 101.4545991 0.5217593))'), 4326)),
  ('A04', 'A04_Zona Pendidikan 4', 'Zona Pendidikan 4 (sekitar MAN 2 PEKANBARU)', 'Zona Permukiman', 2, 253.3, 0.6, 'Aspal Berlubang', 'Tidak Ada', 'Ojol', 22.18, 8, 3, 1, 1, 2, 1.95, 'Sedang', 'Weighted scoring: Jarak 40% + Kondisi Jalan 25% + Pedestrian 20% + Transportasi 15%', ST_SetSRID(ST_GeomFromText('POLYGON((101.4477565 0.513376, 101.4478025 0.5137269, 101.4479372 0.5140539, 101.4481513 0.5143346, 101.4484304 0.51455, 101.4487552 0.5146853, 101.4491038 0.5147313, 101.4494524 0.514685, 101.4497772 0.5145494, 101.450056 0.5143339, 101.4533202 0.5111459, 101.4535342 0.510865, 101.4536686 0.510538, 101.4537143 0.5101871, 101.4536683 0.5098362, 101.4535336 0.5095092, 101.4533195 0.5092285, 101.4530405 0.5090131, 101.4527156 0.5088778, 101.452367 0.5088317, 101.4520184 0.5088781, 101.4516937 0.5090136, 101.4514148 0.5092292, 101.4481506 0.5124171, 101.4479367 0.512698, 101.4478023 0.5130251, 101.4477565 0.513376))'), 4326)),
  ('A05', 'A05_Zona Pendidikan 5', 'Zona Pendidikan 5 (sekitar SDN 39 PEKANBARU)', 'Zona Sekolah', 6, 139, 0.5, 'Aspal Sedang', 'Tidak Ada', 'Angkot', 30.53, 9, 3, 2, 1, 3, 2.35, 'Tinggi', 'Weighted scoring: Jarak 40% + Kondisi Jalan 25% + Pedestrian 20% + Transportasi 15%', ST_SetSRID(ST_GeomFromText('POLYGON((101.4543102 0.5104295, 101.4543562 0.5107804, 101.454998 0.5125511, 101.4551327 0.512878, 101.4553468 0.5131587, 101.4556259 0.5133741, 101.4570518 0.5144233, 101.4573767 0.5145587, 101.4577253 0.5146047, 101.4580739 0.5145584, 101.4583986 0.5144228, 101.4586775 0.5142072, 101.4588914 0.5139264, 101.4590258 0.5135993, 101.4590716 0.5132484, 101.4593261 0.5096524, 101.4592801 0.5093015, 101.4591454 0.5089746, 101.4589313 0.5086939, 101.4586522 0.5084785, 101.4583274 0.5083432, 101.4579788 0.5082971, 101.4561457 0.5083321, 101.4557972 0.5083784, 101.4554724 0.508514, 101.4551935 0.5087295, 101.4549796 0.5090104, 101.4544904 0.5097515, 101.4543559 0.5100786, 101.4543102 0.5104295))'), 4326));

-- 9. Aktifkan Row Level Security (RLS) agar akses publik hanya Read-Only (SELECT)
ALTER TABLE public.titik_pendidikan ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Publik baca titik_pendidikan" ON public.titik_pendidikan FOR SELECT USING (true);
GRANT SELECT ON public.titik_pendidikan TO anon, authenticated;
ALTER TABLE public.rute_akses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Publik baca rute_akses" ON public.rute_akses FOR SELECT USING (true);
GRANT SELECT ON public.rute_akses TO anon, authenticated;
ALTER TABLE public.zona_pendidikan ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Publik baca zona_pendidikan" ON public.zona_pendidikan FOR SELECT USING (true);
GRANT SELECT ON public.zona_pendidikan TO anon, authenticated;
ALTER TABLE public.zona_hasil_analisis ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Publik baca zona_hasil_analisis" ON public.zona_hasil_analisis FOR SELECT USING (true);
GRANT SELECT ON public.zona_hasil_analisis TO anon, authenticated;

-- 10. Fungsi RPC untuk mengambil setiap layer sebagai GeoJSON FeatureCollection (EPSG:4326)
CREATE OR REPLACE FUNCTION public.get_layer_geojson(layer_name text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  SELECT CASE layer_name
    WHEN 'points' THEN (
      SELECT jsonb_build_object(
        'type', 'FeatureCollection',
        'features', COALESCE(jsonb_agg(
          jsonb_build_object(
            'type', 'Feature',
            'geometry', ST_AsGeoJSON(t.geom)::jsonb,
            'properties', to_jsonb(t) - 'geom' - 'id'
          )
          ORDER BY t."Kode"
        ), '[]'::jsonb)
      ) FROM public.titik_pendidikan t
    )
    WHEN 'routes' THEN (
      SELECT jsonb_build_object(
        'type', 'FeatureCollection',
        'features', COALESCE(jsonb_agg(
          jsonb_build_object(
            'type', 'Feature',
            'geometry', ST_AsGeoJSON(t.geom)::jsonb,
            'properties', to_jsonb(t) - 'geom' - 'id'
          )
          ORDER BY t."Kode"
        ), '[]'::jsonb)
      ) FROM public.rute_akses t
    )
    WHEN 'zones' THEN (
      SELECT jsonb_build_object(
        'type', 'FeatureCollection',
        'features', COALESCE(jsonb_agg(
          jsonb_build_object(
            'type', 'Feature',
            'geometry', ST_AsGeoJSON(t.geom)::jsonb,
            'properties', to_jsonb(t) - 'geom' - 'id'
          )
          ORDER BY t."Kode"
        ), '[]'::jsonb)
      ) FROM public.zona_pendidikan t
    )
    WHEN 'analysis' THEN (
      SELECT jsonb_build_object(
        'type', 'FeatureCollection',
        'features', COALESCE(jsonb_agg(
          jsonb_build_object(
            'type', 'Feature',
            'geometry', ST_AsGeoJSON(t.geom)::jsonb,
            'properties', to_jsonb(t) - 'geom' - 'id'
          )
          ORDER BY t."Kode"
        ), '[]'::jsonb)
      ) FROM public.zona_hasil_analisis t
    )
    ELSE jsonb_build_object('type', 'FeatureCollection', 'features', '[]'::jsonb)
  END;
$$;

GRANT EXECUTE ON FUNCTION public.get_layer_geojson(text) TO anon, authenticated;

-- 11. Verifikasi jumlah baris pada ke-4 tabel spasial
SELECT 'titik_pendidikan' AS nama_tabel, COUNT(*) AS jumlah_fitur FROM public.titik_pendidikan
UNION ALL
SELECT 'rute_akses', COUNT(*) FROM public.rute_akses
UNION ALL
SELECT 'zona_pendidikan', COUNT(*) FROM public.zona_pendidikan
UNION ALL
SELECT 'zona_hasil_analisis', COUNT(*) FROM public.zona_hasil_analisis;
