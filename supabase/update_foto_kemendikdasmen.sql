-- Pembaruan kolom "Foto" dan "Sumber" untuk 13 sekolah dari portal resmi Kemendikdasmen (Sekolah Kita)
-- Jalankan skrip ini di Supabase SQL Editor tanpa perlu menghapus tabel yang sudah ada.

UPDATE public.titik_pendidikan AS t
SET
  "Foto" = v.foto,
  "Sumber" = 'Survei lapangan Avenza Maps; Foto: Kemendikdasmen (Sekolah Kita)'
FROM (VALUES
  ('P02', 'images/P02_01.jpg;images/P02_02.jpg'),
  ('P03', 'images/P03_01.jpg;images/P03_02.jpg'),
  ('P04', 'images/P04_01.jpg;images/P04_02.jpg'),
  ('P05', 'images/P05_01.jpg;images/P05_02.jpg'),
  ('P06', 'images/P06_01.jpg;images/P06_02.jpg'),
  ('P07', 'images/P07_01.jpg;images/P07_02.jpg'),
  ('P08', 'images/P08_01.jpg;images/P08_02.jpg'),
  ('P09', 'images/P09_01.jpg;images/P09_02.jpg'),
  ('P10', 'images/P10_01.jpg;images/P10_02.jpg'),
  ('P11', 'images/P11_01.jpg;images/P11_02.jpg'),
  ('P28', 'images/P28_01.jpg;images/P28_02.jpg'),
  ('P29', 'images/P29_01.jpg;images/P29_02.jpg'),
  ('P30', 'images/P30_01.jpg;images/P30_02.jpg')
) AS v(kode, foto)
WHERE t."Kode" = v.kode;

-- Verifikasi jumlah titik yang sudah memiliki foto (harus 27 dari 30 titik)
SELECT
  COUNT(*) FILTER (WHERE COALESCE("Foto", '') <> '') AS titik_dengan_foto,
  COUNT(*) FILTER (WHERE COALESCE("Foto", '') = '') AS titik_tanpa_foto
FROM public.titik_pendidikan;
