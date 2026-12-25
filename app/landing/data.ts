export type Photo = { id: number; alt: string };

export const photoUrl = (photo: Photo, width = 900) =>
  `https://images.pexels.com/photos/${photo.id}/pexels-photo-${photo.id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`;

export const heroPhotos: Photo[][] = [
  [
    { id: 17529971, alt: "Tamu tersenyum berfoto bersama pengantin" },
    { id: 34677202, alt: "Momen hangat resepsi pernikahan saat matahari terbenam" },
    { id: 14079709, alt: "Tamu dan pengantin wanita berfoto selfie di resepsi" },
    { id: 8695488, alt: "Tamu melempar konfeti ke pengantin" },
    { id: 17529869, alt: "Deretan tamu duduk menyaksikan upacara pernikahan" },
    { id: 15530660, alt: "Pengantin berpelukan disambut tamu di tepi pantai" },
    { id: 30505250, alt: "Tamu dan pengantin berjoget di lantai dansa" },
    { id: 17403545, alt: "Tangan pengantin saling menggenggam dengan cincin" },
  ],
  [
    { id: 19717356, alt: "Tamu memotret pengantin dengan ponsel" },
    { id: 30146471, alt: "Pesta resepsi pernikahan di luar ruangan yang meriah" },
    { id: 39236690, alt: "Seseorang memotret pengantin lewat ponsel" },
    { id: 8790822, alt: "Tamu lanjut usia memotret acara pernikahan" },
    { id: 5971580, alt: "Pengantin berjalan di antara pepohonan saat sesi foto" },
    { id: 41768860, alt: "Pengantin dan keluarga berfoto bersama di halaman" },
    { id: 36723071, alt: "Pengantin berjalan menjauh di taman bunga" },
    { id: 15641351, alt: "Pengantin di upacara pernikahan saat senja" },
  ],
];

export const eventTypes: { title: string; note: string; photo: Photo }[] = [
  { title: "Akad", note: "Momen sakral yang diabadikan dari dekat oleh orang terdekat.", photo: { id: 34189123, alt: "Pengantin dalam busana tradisional Indonesia saat upacara pernikahan" } },
  { title: "Resepsi", note: "Tawa, pelukan, dan lantai dansa dari banyak sudut sekaligus.", photo: { id: 30146471, alt: "Pesta resepsi pernikahan di luar ruangan dengan lampu" } },
  { title: "Lamaran", note: "Detik ketika pertanyaan penting akhirnya diucapkan.", photo: { id: 19448252, alt: "Pasangan berpelukan saat momen lamaran" } },
  { title: "Prewedding", note: "Sesi foto berdua, lengkap dengan sudut pandang teman-teman.", photo: { id: 30792361, alt: "Pasangan melakukan sesi foto prewedding di hutan Indonesia" } },
  { title: "Momen bahagia lainnya", note: "Ulang tahun, kelulusan, syukuran, atau perayaan kecil yang layak dikenang.", photo: { id: 11196967, alt: "Pasangan berjalan menuruni tangga disambut konfeti" } },
];

export const albumPhotos: Photo[] = [
  { id: 35546899, alt: "Pengantin bertukar janji di upacara pernikahan luar ruangan" },
  { id: 30792361, alt: "Pasangan berfoto prewedding di hutan" },
  { id: 8695488, alt: "Pengantin keluar disambut konfeti para tamu" },
  { id: 37912250, alt: "Potret pasangan prewedding di luar ruangan" },
  { id: 33897420, alt: "Pengantin bergandengan tangan di tengah konfeti" },
  { id: 15641351, alt: "Pengantin di upacara pernikahan saat senja" },
  { id: 8296801, alt: "Pasangan berpose dalam balutan busana pengantin" },
  { id: 34677202, alt: "Suasana resepsi pernikahan saat matahari terbenam" },
];
