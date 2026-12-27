import type { QariId } from '../types/quran';

export const QARI_OPTIONS: Array<{ id: QariId; label: string }> = [
  { id: 'Husary_Muallim_128kbps', label: 'Al-Husary Muallim (Pengajaran)' },
  { id: 'Minshawy_Teacher_128kbps', label: 'Al-Minshawi (Dengan Anak)' },
  { id: 'Husary_128kbps', label: 'Al-Husary (Pelan & Jelas)' },
  { id: 'Alafasy_128kbps', label: 'Mishari Alafasy' },
];

export function getEveryAyahUrl(qari: QariId, surah: number, ayah: number): string {
  const s = String(surah).padStart(3, '0');
  const a = String(ayah).padStart(3, '0');
  return `https://everyayah.com/data/${qari}/${s}${a}.mp3`;
}
