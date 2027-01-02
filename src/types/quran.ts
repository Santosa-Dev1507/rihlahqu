export type AppTab = 'home' | 'mushaf' | 'rihlah' | 'laporan';

export type UserMode = 'mandiri' | 'sekolah';

export type QariId =
  | 'Husary_Muallim_128kbps'
  | 'Minshawy_Teacher_128kbps'
  | 'Husary_128kbps'
  | 'Alafasy_128kbps';

export type TilawaEvalStatus =
  | 'Sesuai'
  | 'Perlu diperiksa'
  | 'Perlu bimbingan guru';

export interface BookmarkGroupItem {
  id: string;
}

export type BookmarkGroup = 'hafalan' | 'murajaah' | 'terakhir';

export interface MushafBookmark {
  surah: number;
  surahName: string;
  ayah: number;
  group: BookmarkGroup;
  savedAt: number;
}

export interface StudentProfile {
  name: string;
  classNum: string;
  absentNum?: string;
  points: number;
  mode?: UserMode;
}

export type SessionMode = 'latihan' | 'penilaian';

export interface AssessmentSession {
  mode: SessionMode;
  kodeSesi: string;
}

export interface MakroSegment {
  arab: string;
  terjemahan: string;
  transliterasi: string;
  mikro: string[];
  mikro_translit?: string[];
}

export interface VerseData {
  id: string;
  nama: string;
  kelas: string[];
  semester?: 'Gasal' | 'Genap';
  surah: number;
  ayah: number;
  kandungan?: string;
  makro: MakroSegment[];
  level3: {
    kosongkan: string[];
    pengecoh: Record<string, string[]>;
  };
  mufrodat: Array<{ arab: string; terjemahan: string }>;
}

export interface TajwidQuestion {
  id: number;
  kata: string;
  jawaban: string;
  pilihan: string[];
  penjelasan: string;
}

export interface TajwidData {
  topik: string;
  kelas: string;
  semester?: 'Gasal' | 'Genap';
  deskripsi_singkat: string;
  soal: TajwidQuestion[];
}
