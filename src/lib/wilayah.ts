// Kecamatan dan kelurahan Kota Semarang (16 kecamatan, 177 kelurahan) untuk dropdown alamat.
// Sumber: Pemerintah Kota Semarang, sebagaimana dikutip dalam BAB II skripsi Undip (eprints2.undip.ac.id/48874);
// Semarang Barat dilengkapi Cabean dan Ngaliyan memakai ejaan resmi Purwoyoso.
// Dengan memilih dari daftar, alamat di database seragam dan bisa dipakai untuk ongkir atau segmentasi wilayah.
export const WILAYAH_SEMARANG: Record<string, readonly string[]> = {
  Banyumanik: ['Banyumanik', 'Gedawang', 'Jabungan', 'Ngesrep', 'Padangsari', 'Pedalangan', 'Pudakpayung', 'Srondol Kulon', 'Srondol Wetan', 'Sumurboto', 'Tinjomoyo'],
  Candisari: ['Candi', 'Jatingaleh', 'Jomblang', 'Kaliwiru', 'Karanganyar Gunung', 'Tegalsari', 'Wonotingal'],
  Gajahmungkur: ['Bendan Duwur', 'Bendan Ngisor', 'Bendungan', 'Gajahmungkur', 'Karangrejo', 'Lempongsari', 'Petompon', 'Sampangan'],
  Gayamsari: ['Gayamsari', 'Kaligawe', 'Pandean Lamper', 'Sambirejo', 'Sawah Besar', 'Siwalan', 'Tambakrejo'],
  Genuk: ['Banjardowo', 'Bangetayu Kulon', 'Bangetayu Wetan', 'Gebangsari', 'Genuksari', 'Karangroto', 'Kudu', 'Muktiharjo Lor', 'Penggaron Lor', 'Sambungharjo', 'Terboyo', 'Terboyo Wetan', 'Trimulyo'],
  Gunungpati: ['Cepoko', 'Gunungpati', 'Jatirejo', 'Kalisegoro', 'Kandri', 'Mangunsari', 'Ngijo', 'Nongkosawit', 'Pakintelan', 'Patemon', 'Plalangan', 'Pongangan', 'Sadeng', 'Sekaran', 'Sukorejo', 'Sumurrejo'],
  Mijen: ['Bubakan', 'Cangkiran', 'Jatibarang', 'Jatisari', 'Karangmalang', 'Kedungpane', 'Mijen', 'Ngadirgo', 'Pesantren', 'Polaman', 'Purwosari', 'Tambangan', 'Wonolopo', 'Wonoplumbon'],
  Ngaliyan: ['Bambankerep', 'Beringin', 'Gondoriyo', 'Kalipancur', 'Ngaliyan', 'Podorejo', 'Purwoyoso', 'Tambakaji', 'Wates', 'Wonosari'],
  Pedurungan: ['Gemah', 'Kalicari', 'Muktiharjo Kidul', 'Palebon', 'Pedurungan Kidul', 'Pedurungan Lor', 'Pedurungan Tengah', 'Penggaron Kidul', 'Plamongansari', 'Tlogomulyo', 'Tlogosari Kulon', 'Tlogosari Wetan'],
  'Semarang Barat': ['Bojong Salaman', 'Bongsari', 'Cabean', 'Gisikdrono', 'Kalibanteng Kidul', 'Kalibanteng Kulon', 'Karangayu', 'Kembangarum', 'Krapyak', 'Krobokan', 'Manyaran', 'Ngemplak Simongan', 'Salaman Mloyo', 'Tambakharjo', 'Tawang Mas', 'Tawangsari'],
  'Semarang Selatan': ['Barusari', 'Bulustalan', 'Lamper Kidul', 'Lamper Lor', 'Lamper Tengah', 'Mugassari', 'Peterongan', 'Pleburan', 'Randusari', 'Wonodri'],
  'Semarang Tengah': ['Bangunharjo', 'Brumbungan', 'Gabahan', 'Jagalan', 'Karang Kidul', 'Kauman', 'Kembangsari', 'Kranggan', 'Miroto', 'Pandansari', 'Pekunden', 'Pendrikan Kidul', 'Pendrikan Lor', 'Purwodinatan', 'Sekayu'],
  'Semarang Timur': ['Bugangan', 'Karangtempel', 'Karangturi', 'Kebonagung', 'Kemijen', 'Mlatibaru', 'Mlatiharjo', 'Rejomulyo', 'Rejosari', 'Sarirejo'],
  'Semarang Utara': ['Bandarharjo', 'Bulu Lor', 'Dadapsari', 'Kuningan', 'Panggung Kidul', 'Panggung Lor', 'Plombokan', 'Purwosari', 'Tanjung Mas'],
  Tembalang: ['Bulusan', 'Jangli', 'Kedungmundu', 'Kramas', 'Mangunharjo', 'Meteseh', 'Rowosari', 'Sambiroto', 'Sendangguwo', 'Sendangmulyo', 'Tandang', 'Tembalang'],
  Tugu: ['Jerakah', 'Karanganyar', 'Mangkang Kulon', 'Mangkang Wetan', 'Mangunharjo', 'Randugarut', 'Tugurejo'],
}

export const KECAMATAN = Object.keys(WILAYAH_SEMARANG)

export function wilayahValid(kecamatan: string, kelurahan: string): boolean {
  return WILAYAH_SEMARANG[kecamatan]?.includes(kelurahan) ?? false
}

// Satu baris alamat seragam: "Jl. Mawar No. 1, Kel. Bulusan, Kec. Tembalang, Kota Semarang".
export function susunAlamat(jalan: string, kelurahan: string, kecamatan: string): string {
  const j = jalan.trim().replace(/\s+/g, ' ')
  return [j, `Kel. ${kelurahan}`, `Kec. ${kecamatan}`, 'Kota Semarang'].filter(Boolean).join(', ')
}
