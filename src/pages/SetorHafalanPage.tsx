import { useState } from 'react';
import { Mic, ShieldCheck, AlertTriangle, UserCheck } from 'lucide-react';
import type { TilawaEvalStatus, VerseData } from '../types/quran';

interface SetorHafalanPageProps {
  verses: Record<string, VerseData>;
}

const STATUS_BADGE: Record<TilawaEvalStatus, string> = {
  Sesuai: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200',
  'Perlu diperiksa': 'border-amber-400/50 bg-amber-500/15 text-amber-200',
  'Perlu bimbingan guru': 'border-sky-400/50 bg-sky-500/15 text-sky-200',
};

export function SetorHafalanPage({ verses }: SetorHafalanPageProps) {
  const firstVerse = Object.values(verses)[0];
  const [selectedKey, setSelectedKey] = useState(firstVerse?.id || '');
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState<TilawaEvalStatus | null>(null);

  const verse = verses[selectedKey];

  const toggleMicSimulation = () => {
    if (!listening) {
      setListening(true);
      setStatus(null);
    } else {
      setListening(false);
      setStatus('Perlu diperiksa');
    }
  };

  return (
    <div className="space-y-4 pb-28">
      <div className="rounded-2xl border border-amber-500/20 bg-[#101e36] p-5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Pratinjau Latihan Setoran
        </span>
        <h2 className="mt-2.5 text-xl font-extrabold text-white">Setor Hafalan Suara</h2>
        <p className="mt-1 text-sm leading-relaxed text-slate-300">
          Ruang latihan untuk membaca ayat dengan tartil sebelum menyetor langsung ke guru PAI. Fitur penyimak suara otomatis sedang dalam tahap pengembangan.
        </p>

        <div className="mt-4">
          <label
            htmlFor="setor-verse-select"
            className="mb-1.5 block text-xs font-semibold text-slate-300"
          >
            Pilih Ayat Setoran
          </label>
          <select
            id="setor-verse-select"
            value={selectedKey}
            onChange={(e) => {
              setSelectedKey(e.target.value);
              setStatus(null);
              setListening(false);
            }}
            className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0a1628] px-3.5 py-2 text-sm text-white"
          >
            {Object.values(verses).map((v) => (
              <option key={v.id} value={v.id}>
                {v.nama}
              </option>
            ))}
          </select>
        </div>
      </div>

      {verse && (
        <div className="rounded-2xl border border-white/10 bg-[#101e36] p-5 text-center">
          <div className="font-arabic rounded-xl bg-[#0a1628] p-5 text-right text-2xl leading-[2.4] text-white sm:text-3xl">
            {verse.makro.map((m) => m.arab).join(' ')}
          </div>

          <button
            type="button"
            onClick={toggleMicSimulation}
            className={`interactive-card mx-auto mt-5 flex min-h-[52px] items-center gap-2 rounded-full px-6 py-3 text-base font-extrabold shadow-lg ${
              listening
                ? 'animate-pulse bg-rose-500 text-white'
                : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
            }`}
          >
            <Mic className="h-5 w-5" aria-hidden="true" />
            <span>{listening ? 'Selesai & Lihat Contoh Status' : 'Simulasikan Setoran'}</span>
          </button>

          {status && (
            <div
              role="status"
              aria-live="polite"
              className={`mt-4 rounded-xl border p-4 text-left text-sm ${STATUS_BADGE[status]}`}
            >
              <div className="font-bold">Contoh Status: {status}</div>
              <p className="mt-1 opacity-95">
                Ini adalah tampilan simulasi. Pemeriksaan suara otomatis akan aktif setelah tahap pengujian selesai, sehingga bacaan akhir tetap dinilai oleh guru PAI.
              </p>
            </div>
          )}
        </div>
      )}

      <div className="rounded-2xl border border-amber-500/20 bg-[#101e36] p-5 text-sm text-slate-200">
        <div className="flex items-center gap-2 font-bold text-amber-300">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" /> Tiga Status Penilaian
        </div>
        <ul className="mt-2.5 space-y-2 text-sm">
          <li>
            <strong>Sesuai:</strong> Tidak ditemukan kesalahan bacaan pada pengecekan otomatis.
          </li>
          <li>
            <strong>Perlu diperiksa:</strong> Ada bagian bacaan yang sebaiknya kamu ulangi.
          </li>
          <li className="flex items-start gap-1.5">
            <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
            <span>
              <strong>Perlu bimbingan guru:</strong> Penilaian tajwid dan makhraj akhir tetap dilakukan guru PAI.
            </span>
          </li>
        </ul>
      </div>
    </div>
  );
}
