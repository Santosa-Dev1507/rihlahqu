import { Share2, Database, Info } from 'lucide-react';
import type { StudentProfile } from '../types/quran';
import { getStudyDays, getTopMistake } from '../services/storage';

interface LaporanPageProps {
  profile: StudentProfile;
}

export function LaporanPage({ profile }: LaporanPageProps) {
  const days = getStudyDays(profile.name);
  const mistake = getTopMistake(profile.name);

  const shareWhatsApp = () => {
    const text = `*Laporan Belajar RihlahQu*%0A• Siswa: ${encodeURIComponent(profile.name)} (Kelas ${encodeURIComponent(profile.classNum)})%0A• Total Poin: ${profile.points}%0A• Hari Aktif: ${days.length} hari`;
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-4 pb-28">
      <div className="rounded-2xl border border-amber-500/20 bg-[#101e36] p-5">
        <h2 className="text-xl font-extrabold text-amber-200">Laporan Belajar</h2>
        <p className="mt-1 text-sm text-slate-300">
          Ringkasan aktivitas belajarmu atas nama <strong className="text-white">{profile.name}</strong> (Kelas {profile.classNum}).
        </p>

        <div className="mt-4 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl bg-[#0a1628] p-4">
            <div className="text-2xl font-extrabold text-amber-300">
              {profile.points.toLocaleString('id-ID')}
            </div>
            <div className="mt-1 text-xs font-medium text-slate-300 sm:text-sm">Total Poin</div>
          </div>
          <div className="rounded-xl bg-[#0a1628] p-4">
            <div className="text-2xl font-extrabold text-emerald-300">{days.length}</div>
            <div className="mt-1 text-xs font-medium text-slate-300 sm:text-sm">Hari Aktif</div>
          </div>
          <div className="rounded-xl bg-[#0a1628] p-4">
            <div className="text-2xl font-extrabold text-amber-200">
              {mistake ? mistake.count : 0}
            </div>
            <div className="mt-1 text-xs font-medium text-slate-300 sm:text-sm">Perlu Ulang</div>
          </div>
        </div>

        <button
          type="button"
          onClick={shareWhatsApp}
          className="interactive-card mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-emerald-400"
        >
          <Share2 className="h-4 w-4" aria-hidden="true" />
          <span>Kirim ke WhatsApp Guru atau Orang Tua</span>
        </button>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#101e36] p-5 text-sm text-slate-200">
        <div className="flex items-center gap-2 font-bold text-amber-300">
          <Database className="h-4 w-4" aria-hidden="true" /> Penyimpanan Progres
        </div>
        <p className="mt-2 leading-relaxed text-slate-300">
          Poin, kalender belajar, dan catatan murajaah tersimpan di browser perangkat ini. Jika memakai HP lain, data tidak otomatis berpindah.
        </p>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#101e36] p-5 text-sm leading-relaxed text-slate-300">
        <div className="mb-1.5 flex items-center gap-1.5 font-bold text-amber-200">
          <Info className="h-4 w-4" aria-hidden="true" /> Sumber Data &amp; Kredit
        </div>
        Teks Al-Qur&apos;an: Tanzil Project (tanzil.net) &amp; QUL Tarteel (qul.tarteel.ai) · API &amp; Warna Tajwid: AlQuran.cloud &amp; Quran.com · Audio per ayat: EveryAyah (everyayah.com) · Audio per kata: audio.qurancdn.com.
      </div>
    </div>
  );
}
