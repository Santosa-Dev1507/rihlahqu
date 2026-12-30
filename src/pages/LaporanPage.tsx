import { Share2, Database, Info } from 'lucide-react';
import type { StudentProfile } from '../types/quran';
import { getBookmarks, getStudyDays, getTopMistake } from '../services/storage';

interface LaporanPageProps {
  profile: StudentProfile;
}

export function LaporanPage({ profile }: LaporanPageProps) {
  const isSekolah = (profile.mode || 'sekolah') === 'sekolah';
  const days = getStudyDays(profile.name);
  const mistake = getTopMistake(profile.name);
  const bookmarks = getBookmarks();

  const shareWhatsApp = () => {
    const text = isSekolah
      ? `*Laporan Belajar RihlahQu*%0A• Siswa: ${encodeURIComponent(profile.name)} (Kelas ${encodeURIComponent(profile.classNum)})%0A• Total Poin: ${profile.points}%0A• Hari Aktif: ${days.length} hari`
      : `*Catatan Belajar RihlahQu*%0A• Nama: ${encodeURIComponent(profile.name)}%0A• Hari Aktif: ${days.length} hari%0A• Bookmark Mushaf: ${bookmarks.length} ayat`;
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-4 pb-28">
      <div className="rounded-[20px] border border-[#2A3550] bg-[#111E36] p-5">
        <h2 className="text-xl font-extrabold text-[#FFC928]">Laporan Belajar</h2>
        <p className="mt-1 text-sm text-[#B8C2D6]">
          Ringkasan aktivitas belajarmu atas nama <strong className="text-white">{profile.name}</strong>
          {isSekolah ? ` (Kelas ${profile.classNum})` : ' (Jalur Belajar Mandiri)'}.
        </p>

        <div className={`mt-4 grid gap-3 text-center ${isSekolah ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {isSekolah && (
            <div className="rounded-[14px] border border-[#2A3550] bg-[#0B1528] p-4">
              <div className="text-2xl font-extrabold text-[#FFC928]">
                {profile.points.toLocaleString('id-ID')}
              </div>
              <div className="mt-1 text-xs font-medium text-[#B8C2D6] sm:text-sm">Total Poin</div>
            </div>
          )}
          <div className="rounded-[14px] border border-[#2A3550] bg-[#0B1528] p-4">
            <div className="text-2xl font-extrabold text-[#4EE6A8]">{days.length}</div>
            <div className="mt-1 text-xs font-medium text-[#B8C2D6] sm:text-sm">Hari Aktif</div>
          </div>
          <div className="rounded-[14px] border border-[#2A3550] bg-[#0B1528] p-4">
            <div className="text-2xl font-extrabold text-[#FFC928]">
              {isSekolah ? (mistake ? mistake.count : 0) : bookmarks.length}
            </div>
            <div className="mt-1 text-xs font-medium text-[#B8C2D6] sm:text-sm">
              {isSekolah ? 'Perlu Ulang' : 'Bookmark'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={shareWhatsApp}
          className="interactive-card mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#4EE6A8] py-3 text-sm font-extrabold text-[#0B1528] hover:opacity-90"
        >
          <Share2 className="h-4 w-4" aria-hidden="true" />
          <span>
            {isSekolah
              ? 'Kirim ke WhatsApp Guru atau Orang Tua'
              : 'Bagikan Catatan ke WhatsApp'}
          </span>
        </button>
      </div>

      <div className="rounded-[20px] border border-[#2A3550] bg-[#111E36] p-5 text-sm text-[#B8C2D6]">
        <div className="flex items-center gap-2 font-bold text-[#FFC928]">
          <Database className="h-4 w-4" aria-hidden="true" /> Penyimpanan Progres
        </div>
        <p className="mt-2 leading-relaxed">
          Progres, bookmark, dan riwayat belajar tersimpan di browser perangkat ini. Jika memakai HP lain, data tidak otomatis berpindah.
        </p>
      </div>

      <div className="rounded-[20px] border border-[#2A3550] bg-[#111E36] p-5 text-sm leading-relaxed text-[#B8C2D6]">
        <div className="mb-1.5 flex items-center gap-1.5 font-bold text-[#FFC928]">
          <Info className="h-4 w-4" aria-hidden="true" /> Sumber Data &amp; Kredit
        </div>
        Teks Al-Qur&apos;an: Tanzil Project (tanzil.net) &amp; QUL Tarteel (qul.tarteel.ai) · API &amp; Warna Tajwid: AlQuran.cloud &amp; Quran.com · Audio per ayat: EveryAyah (everyayah.com) · Audio per kata: audio.qurancdn.com.
      </div>
    </div>
  );
}
