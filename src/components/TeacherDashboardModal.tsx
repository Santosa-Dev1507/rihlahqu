import { useEffect, useState } from 'react';
import {
  Shield,
  X,
  Download,
  RefreshCw,
  CheckCircle2,
  Database,
  Users,
  ClipboardList,
} from 'lucide-react';
import {
  fetchTeacherDashboard,
  flushSyncQueue,
  getAppsScriptUrl,
  getLocalEvalLogs,
  getPendingQueueCount,
  setAppsScriptUrl,
  type DashboardStudentRow,
  type LocalEvalLog,
} from '../services/sheetSync';

interface TeacherDashboardModalProps {
  open: boolean;
  onClose: () => void;
}

type DashTab = 'logs' | 'students' | 'settings';

export function TeacherDashboardModal({ open, onClose }: TeacherDashboardModalProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [tab, setTab] = useState<DashTab>('logs');
  const [kelasFilter, setKelasFilter] = useState('Semua');
  const [jenisFilter, setJenisFilter] = useState<'Semua' | 'Penilaian' | 'Latihan'>('Semua');
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const [students, setStudents] = useState<DashboardStudentRow[]>([]);
  const [logs, setLogs] = useState<LocalEvalLog[]>([]);
  const [scriptUrlInput, setScriptUrlInput] = useState(() => getAppsScriptUrl());
  const [pendingCount, setPendingCount] = useState(() => getPendingQueueCount());

  useEffect(() => {
    if (!open) return;
    setPendingCount(getPendingQueueCount());
    setScriptUrlInput(getAppsScriptUrl());
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const loadData = async (pinToUse: string, kelas: string) => {
    setLoading(true);
    setStatusMsg('');
    const res = await fetchTeacherDashboard(pinToUse, kelas);
    setLoading(false);
    if (!res.ok) {
      setStatusMsg(res.error || 'Gagal memuat data.');
      setLogs(getLocalEvalLogs());
      return false;
    }
    setStudents(res.students);
    setLogs(res.logs);
    setStatusMsg(
      getAppsScriptUrl()
        ? 'Data live dari Google Sheets berhasil dimuat.'
        : 'Menampilkan log lokal perangkat (URL Apps Script belum diisi).'
    );
    return true;
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = pinInput.trim();
    if (!trimmed) {
      setPinError('Masukkan PIN Guru terlebih dahulu.');
      return;
    }

    if (!getAppsScriptUrl()) {
      if (trimmed !== 'guru2026') {
        setPinError('PIN Guru salah (default lokal: guru2026).');
        return;
      }
      setPinError('');
      setUnlocked(true);
      await loadData(trimmed, kelasFilter);
      return;
    }

    setLoading(true);
    const res = await fetchTeacherDashboard(trimmed, kelasFilter);
    setLoading(false);
    if (!res.ok) {
      setPinError(res.error || 'PIN Guru salah.');
      return;
    }
    setPinError('');
    setUnlocked(true);
    setStudents(res.students);
    setLogs(res.logs);
    setStatusMsg('Terhubung ke Google Sheets.');
  };

  const filteredLogs = logs.filter((l) => {
    const okKelas = kelasFilter === 'Semua' || l.kelas === kelasFilter;
    const okJenis = jenisFilter === 'Semua' || l.jenisSesi === jenisFilter;
    return okKelas && okJenis;
  });

  const exportCsv = () => {
    const header = 'Kategori,Timestamp,Nama,Kelas,NoAbsen,Materi,Skor,Bintang,JenisSesi,KodeSesi\n';
    const rows = filteredLogs
      .map((l) =>
        [
          l.kategori,
          l.timestamp,
          l.nama,
          l.kelas,
          l.noAbsen,
          l.materi,
          l.skor,
          l.bintang,
          l.jenisSesi,
          l.kodeSesi,
        ]
          .map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Rekap_RihlahQu_${kelasFilter}_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveScriptUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setAppsScriptUrl(scriptUrlInput);
    const flushed = await flushSyncQueue();
    setPendingCount(getPendingQueueCount());
    setStatusMsg(
      flushed > 0
        ? `URL disimpan dan ${flushed} antrean data berhasil dikirim ke Google Sheets.`
        : 'URL Apps Script disimpan.'
    );
    if (unlocked) {
      await loadData(pinInput.trim() || 'guru2026', kelasFilter);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="teacher-dash-title"
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-[20px] border border-[#FFC928]/40 bg-[#111E36] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#2A3550] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Shield className="h-5 w-5 text-[#FFC928]" aria-hidden="true" />
            <h3 id="teacher-dash-title" className="text-lg font-extrabold text-white">
              Dashboard Admin &amp; Guru PAI
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Dashboard Guru"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {!unlocked ? (
            <form onSubmit={handleUnlock} className="mx-auto max-w-sm space-y-4 py-6">
              <p className="text-sm leading-relaxed text-[#B8C2D6]">
                Masukkan PIN Guru untuk melihat rekap nilai siswa, memfilter kelas, mengunduh CSV, dan mengatur URL Google Apps Script.
              </p>
              <div>
                <label htmlFor="teacher-pin" className="mb-1.5 block text-xs font-semibold text-[#B8C2D6]">
                  PIN Guru
                </label>
                <input
                  id="teacher-pin"
                  type="password"
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    if (pinError) setPinError('');
                  }}
                  placeholder="Masukkan PIN (default: guru2026)"
                  className="min-h-[48px] w-full rounded-[14px] border border-[#2A3550] bg-[#0B1528] px-3.5 text-sm text-white"
                />
                {pinError && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-[#FF7A6B]">
                    {pinError}
                  </p>
                )}
              </div>
              <button
                type="submit"
                disabled={loading}
                className="interactive-card flex min-h-[48px] w-full items-center justify-center rounded-[14px] bg-[#FFC928] text-sm font-extrabold text-[#0B1528] disabled:opacity-60"
              >
                {loading ? 'Memeriksa...' : 'Masuk Dashboard Guru'}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Sub-tab Dashboard */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'logs', label: 'Log Nilai & Setoran', icon: ClipboardList },
                      { id: 'students', label: 'Ringkasan Siswa', icon: Users },
                      { id: 'settings', label: 'Database Sheets', icon: Database },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id)}
                        className={`flex min-h-[40px] items-center gap-1.5 rounded-[12px] border px-3 text-xs font-bold ${
                          active
                            ? 'border-[#FFC928] bg-[#FFC928] text-[#0B1528]'
                            : 'border-[#2A3550] bg-[#0B1528] text-[#B8C2D6] hover:text-white'
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                {tab !== 'settings' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Filter Kelas"
                      value={kelasFilter}
                      onChange={(e) => {
                        setKelasFilter(e.target.value);
                        loadData(pinInput.trim() || 'guru2026', e.target.value);
                      }}
                      className="min-h-[40px] rounded-[12px] border border-[#2A3550] bg-[#0B1528] px-3 text-xs font-semibold text-white"
                    >
                      <option value="Semua">Semua Kelas</option>
                      {['7A', '7B', '7C', '8A', '8B', '8C', '9A', '9B', '9C'].map((c) => (
                        <option key={c} value={c}>
                          Kelas {c}
                        </option>
                      ))}
                    </select>

                    {tab === 'logs' && (
                      <select
                        aria-label="Filter Jenis Sesi"
                        value={jenisFilter}
                        onChange={(e) =>
                          setJenisFilter(e.target.value as 'Semua' | 'Penilaian' | 'Latihan')
                        }
                        className="min-h-[40px] rounded-[12px] border border-[#2A3550] bg-[#0B1528] px-3 text-xs font-semibold text-[#FFC928]"
                      >
                        <option value="Semua">Semua Sesi</option>
                        <option value="Penilaian">Penilaian</option>
                        <option value="Latihan">Latihan</option>
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={() => loadData(pinInput.trim() || 'guru2026', kelasFilter)}
                      aria-label="Muat ulang data"
                      className="flex min-h-[40px] items-center gap-1 rounded-[12px] border border-[#2A3550] bg-[#0B1528] px-3 text-xs font-bold text-white"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                      <span>Segarkan</span>
                    </button>

                    <button
                      type="button"
                      onClick={exportCsv}
                      className="flex min-h-[40px] items-center gap-1.5 rounded-[12px] bg-[#4EE6A8] px-3 text-xs font-extrabold text-[#0B1528]"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Unduh CSV</span>
                    </button>
                  </div>
                )}
              </div>

              {statusMsg && (
                <div className="flex items-center gap-2 rounded-[12px] border border-[#4EE6A8]/40 bg-[#4EE6A8]/10 px-3.5 py-2 text-xs text-[#4EE6A8]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{statusMsg}</span>
                </div>
              )}

              {tab === 'logs' && (
                <div className="overflow-x-auto rounded-[14px] border border-[#2A3550] bg-[#0B1528]">
                  <table className="w-full text-left text-xs text-[#B8C2D6]">
                    <thead className="border-b border-[#2A3550] bg-[#111E36] text-[#FFC928]">
                      <tr>
                        <th className="px-3 py-2.5">Siswa</th>
                        <th className="px-3 py-2.5">Kls/Abs</th>
                        <th className="px-3 py-2.5">Kategori</th>
                        <th className="px-3 py-2.5">Materi</th>
                        <th className="px-3 py-2.5">Skor</th>
                        <th className="px-3 py-2.5">Sesi / Kode</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredLogs.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-3 py-6 text-center text-[#B8C2D6]">
                            Belum ada catatan evaluasi untuk filter ini.
                          </td>
                        </tr>
                      ) : (
                        filteredLogs.map((l, idx) => (
                          <tr key={idx} className="border-b border-[#2A3550]/60">
                            <td className="px-3 py-2 font-semibold text-white">{l.nama}</td>
                            <td className="px-3 py-2">
                              {l.kelas} / {l.noAbsen}
                            </td>
                            <td className="px-3 py-2">{l.kategori}</td>
                            <td className="px-3 py-2">{l.materi}</td>
                            <td className="px-3 py-2 font-bold text-[#4EE6A8]">{l.skor}</td>
                            <td className="px-3 py-2">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                  l.jenisSesi === 'Penilaian'
                                    ? 'bg-[#FFC928]/20 text-[#FFC928]'
                                    : 'bg-white/10 text-[#B8C2D6]'
                                }`}
                              >
                                {l.jenisSesi} {l.kodeSesi && l.kodeSesi !== '-' ? `(${l.kodeSesi})` : ''}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === 'students' && (
                <div className="overflow-x-auto rounded-[14px] border border-[#2A3550] bg-[#0B1528]">
                  <table className="w-full text-left text-xs text-[#B8C2D6]">
                    <thead className="border-b border-[#2A3550] bg-[#111E36] text-[#FFC928]">
                      <tr>
                        <th className="px-3 py-2.5">Kunci</th>
                        <th className="px-3 py-2.5">Nama Siswa</th>
                        <th className="px-3 py-2.5">Kelas</th>
                        <th className="px-3 py-2.5">No. Absen</th>
                        <th className="px-3 py-2.5">Total Poin</th>
                        <th className="px-3 py-2.5">Hari Aktif</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-3 py-6 text-center text-[#B8C2D6]">
                            {getAppsScriptUrl()
                              ? 'Belum ada data siswa di sheet Ringkasan Siswa.'
                              : 'Hubungkan URL Apps Script di tab Database Sheets untuk menarik rekap siswa lintas perangkat.'}
                          </td>
                        </tr>
                      ) : (
                        students.map((s) => (
                          <tr key={s.key} className="border-b border-[#2A3550]/60">
                            <td className="px-3 py-2 font-mono text-[11px]">{s.key}</td>
                            <td className="px-3 py-2 font-semibold text-white">{s.nama}</td>
                            <td className="px-3 py-2">{s.kelas}</td>
                            <td className="px-3 py-2">{s.noAbsen}</td>
                            <td className="px-3 py-2 font-bold text-[#FFC928]">{s.totalPoin}</td>
                            <td className="px-3 py-2 font-bold text-[#4EE6A8]">{s.hariAktif}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === 'settings' && (
                <form onSubmit={handleSaveScriptUrl} className="space-y-4 rounded-[14px] border border-[#2A3550] bg-[#0B1528] p-4">
                  <div>
                    <label htmlFor="apps-script-url" className="mb-1.5 block text-xs font-bold text-[#FFC928]">
                      URL Web App Google Apps Script (/exec)
                    </label>
                    <input
                      id="apps-script-url"
                      type="url"
                      value={scriptUrlInput}
                      onChange={(e) => setScriptUrlInput(e.target.value)}
                      placeholder="https://script.google.com/macros/s/.../exec"
                      className="min-h-[44px] w-full rounded-[12px] border border-[#2A3550] bg-[#111E36] px-3 text-xs text-white"
                    />
                    <p className="mt-1.5 text-xs text-[#B8C2D6]">
                      Salin kode dari file <code>apps-script/Code.gs</code> ke Google Sheets Anda, lalu deploy sebagai Web App (Access: Anyone).
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2A3550] pt-3">
                    <span className="text-xs text-[#B8C2D6]">
                      Antrean offline tertunda: <strong className="text-white">{pendingCount}</strong>
                    </span>
                    <button
                      type="submit"
                      className="min-h-[44px] rounded-[12px] bg-[#FFC928] px-4 text-xs font-extrabold text-[#0B1528]"
                    >
                      Simpan &amp; Sinkronkan Antrean
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
