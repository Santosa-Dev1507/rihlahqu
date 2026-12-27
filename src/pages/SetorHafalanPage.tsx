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
          <ShieldCheck className="h-4 w-4" /> Latihan Setor Mandiri
        </span>
        <h2 className="mt-2.5 text-xl font-extrabold text-white">Setor Hafalan Suara</h2>
        <p className="mt-1 text-sm text-slate-300">
          Bacalah ayat pilihanmu dengan tartil. Rekaman suaramu diproses langsung di perangkat ini dan tidak dikirim ke mana pun.
        </p>

        <select
          value={selectedKey}
          onChange={(e) => setSelectedKey(e.target.value)}
          className="mt-4 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0a1628] px-3.5 py-2 text-sm text-white"
        >
          {Object.values(verses).map((v) => (
            <option key={v.id} value={v.id}>
              {v.nama}
            </option>
          ))}
        </select>
      </div>

      {verse && (
        <div className="rounded-2xl border border-white/10 bg-[#101e36] p-5 text-center">
          <div className="font-arabic rounded-xl bg-[#0a1628] p-4 text-right text-2xl leading-[2.4] text-white sm:text-3xl">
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
            <Mic className="h-5 w-5" />
            {listening ? 'Hentikan & Cek Bacaan' : 'Mulai Setor Bacaan'}
          </button>

          {status && (
            <div className={`mt-4 rounded-xl border p-4 text-left text-sm ${STATUS_BADGE[status]}`}>
              <div className="font-bold">Status Evaluasi: {status}</div>
              <p className="mt-1 opacity-90">
                Fitur penyimak suara otomatis sedang disiapkan. Gunakan hasil ini sebagai latihan sebelum menyetor langsung ke gurumu.
              </p>
            </div>
          )}
        </div>
      )}

      <div className="rounded-2xl border border-amber-500/20 bg-[#101e36] p-5 text-sm text-slate-200">
        <div className="flex items-center gap-2 font-bold text-amber-300">
          <AlertTriangle className="h-4 w-4" /> Prinsip Penilaian Aman (3 Status)
        </div>
        <ul className="mt-2.5 space-y-1.5 text-sm">
          <li>• <strong>Sesuai:</strong> Tidak ditemukan kesalahan terkonfirmasi.</li>
          <li>• <strong>Perlu diperiksa:</strong> Terdeteksi kemungkinan kesalahan, silakan ulangi.</li>
          <li className="flex items-center gap-1.5">
            <UserCheck className="h-4 w-4 shrink-0 text-amber-300" />
            <span><strong>Perlu bimbingan guru:</strong> Penilaian tajwid akhir tetap oleh guru PAI.</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
