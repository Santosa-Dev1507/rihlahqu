import { useEffect, useState } from 'react';
import curriculumRaw from './data/pai-curriculum.json';
import type {
  AppTab,
  AssessmentSession,
  StudentProfile,
  TajwidData,
  UserMode,
  VerseData,
} from './types/quran';
import {
  getActiveProfile,
  getSavedProfiles,
  getStudentKey,
  hasSavedActiveProfile,
  saveActiveProfile,
} from './services/storage';
import { flushSyncQueue, restoreStudentProgress } from './services/sheetSync';
import { TopBar } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { TeacherDashboardModal } from './components/TeacherDashboardModal';
import { OnboardingPage } from './pages/OnboardingPage';
import { HomeHub } from './pages/HomeHub';
import { MushafPage } from './pages/MushafPage';
import { ArenaPage } from './pages/ArenaPage';
import { LaporanPage } from './pages/LaporanPage';

const CURRICULUM = curriculumRaw as {
  DATA_AYAT: Record<string, VerseData>;
  DATA_TAJWID: Record<string, TajwidData>;
};
const VERSES = CURRICULUM.DATA_AYAT;
const TAJWID = CURRICULUM.DATA_TAJWID;

export function App() {
  const [hasSetup, setHasSetup] = useState<boolean>(() => hasSavedActiveProfile());
  const [profile, setProfile] = useState<StudentProfile>(() => getActiveProfile());
  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    const initial = getActiveProfile();
    return (initial.mode || 'sekolah') === 'mandiri' ? 'mushaf' : 'home';
  });

  const [session, setSession] = useState<AssessmentSession>({
    mode: 'latihan',
    kodeSesi: '',
  });
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [kodeInput, setKodeInput] = useState('');
  const [kodeError, setKodeError] = useState('');

  const [teacherDashOpen, setTeacherDashOpen] = useState(false);
  const [rihlahVerseKey, setRihlahVerseKey] = useState<string | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [newMode, setNewMode] = useState<UserMode>(() => profile.mode || 'sekolah');
  const [newName, setNewName] = useState('');
  const [newClass, setNewClass] = useState('7A');
  const [newAbsent, setNewAbsent] = useState('');
  const [nameError, setNameError] = useState('');

  useEffect(() => {
    void flushSyncQueue();
    const onOnline = () => void flushSyncQueue();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  useEffect(() => {
    if (!profileModalOpen && !sessionModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProfileModalOpen(false);
        setSessionModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [profileModalOpen, sessionModalOpen]);

  const applyProfile = (next: StudentProfile) => {
    const mode: UserMode = next.mode || 'sekolah';
    const normalized: StudentProfile = { ...next, mode };
    setProfile(normalized);
    saveActiveProfile(normalized);
    setHasSetup(true);
    setActiveTab(mode === 'mandiri' ? 'mushaf' : 'home');

    if (mode === 'sekolah') {
      void restoreStudentProgress(normalized).then((res) => {
        if (res.restored) {
          const synced: StudentProfile = { ...normalized, points: res.points };
          setProfile(synced);
          saveActiveProfile(synced);
        }
      });
    }
  };

  if (!hasSetup) {
    return <OnboardingPage onComplete={applyProfile} />;
  }

  const currentMode: UserMode = profile.mode || 'sekolah';

  const handleAddPoints = (pts: number) => {
    const updated = { ...profile, points: profile.points + pts };
    setProfile(updated);
    saveActiveProfile(updated);
  };

  const handleStartVerse = (verseKey: string) => {
    setRihlahVerseKey(verseKey);
    setActiveTab('rihlah');
  };

  const handleCreateProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    const trimmedAbs = newAbsent.trim();
    if (newMode === 'sekolah' && !trimmed) {
      setNameError('Tulis nama siswa terlebih dahulu.');
      return;
    }
    if (newMode === 'sekolah' && !trimmedAbs) {
      setNameError('Tulis nomor absen siswa.');
      return;
    }
    const next: StudentProfile = {
      name: trimmed || "Sahabat Qur'an",
      classNum: newMode === 'sekolah' ? newClass : '-',
      absentNum: newMode === 'sekolah' ? trimmedAbs : '',
      points: 0,
      mode: newMode,
    };
    applyProfile(next);
    setNewName('');
    setNewAbsent('');
    setNameError('');
    setProfileModalOpen(false);
  };

  const handleActivatePenilaian = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = kodeInput.trim().toUpperCase();
    if (!clean) {
      setKodeError('Masukkan kode sesi dari guru (contoh: BAB6-8A).');
      return;
    }
    setSession({ mode: 'penilaian', kodeSesi: clean });
    setKodeError('');
    setSessionModalOpen(false);
  };

  const savedProfiles = getSavedProfiles();

  return (
    <div className="min-h-screen bg-[#0B1528] text-white">
      <TopBar
        profile={profile}
        session={session}
        onOpenProfileModal={() => {
          setNameError('');
          setNewMode(currentMode);
          setProfileModalOpen(true);
        }}
        onOpenSessionModal={() => {
          setKodeError('');
          setKodeInput(session.kodeSesi);
          setSessionModalOpen(true);
        }}
      />

      <main className="mx-auto max-w-5xl px-4 pt-5">
        {currentMode === 'sekolah' && activeTab === 'home' && (
          <HomeHub
            profile={profile}
            verses={VERSES}
            onNavigate={setActiveTab}
            onStartVerse={handleStartVerse}
          />
        )}
        {activeTab === 'mushaf' && <MushafPage profile={profile} verses={VERSES} />}
        {currentMode === 'sekolah' && activeTab === 'rihlah' && (
          <ArenaPage
            profile={profile}
            session={session}
            verses={VERSES}
            tajwidMap={TAJWID}
            initialVerseKey={rihlahVerseKey}
            showLatin={true}
            showArti={true}
            onAddPoints={handleAddPoints}
          />
        )}
        {activeTab === 'laporan' && (
          <LaporanPage
            profile={profile}
            onOpenTeacherDashboard={() => setTeacherDashOpen(true)}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        mode={currentMode}
        onSelectTab={(tab) => {
          if (tab !== 'rihlah') setRihlahVerseKey(null);
          setActiveTab(tab);
        }}
      />

      <TeacherDashboardModal
        open={teacherDashOpen}
        onClose={() => setTeacherDashOpen(false)}
      />

      {/* Modal Sesi Latihan vs Penilaian */}
      {sessionModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setSessionModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="session-modal-title"
            className="w-full max-w-md rounded-[20px] border border-[#2A3550] bg-[#111E36] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="session-modal-title" className="text-lg font-extrabold text-[#FFC928]">
              Mode Sesi Belajar
            </h3>
            <p className="mt-1 text-sm text-[#B8C2D6]">
              Gunakan <strong>Mode Latihan</strong> untuk belajar harian, atau masukkan <strong>Kode Sesi</strong> dari guru saat pengambilan nilai.
            </p>

            <button
              type="button"
              onClick={() => {
                setSession({ mode: 'latihan', kodeSesi: '' });
                setSessionModalOpen(false);
              }}
              className={`mt-4 min-h-[44px] w-full rounded-[12px] border px-4 text-sm font-bold ${
                session.mode === 'latihan'
                  ? 'border-[#4EE6A8] bg-[#4EE6A8]/15 text-[#4EE6A8]'
                  : 'border-[#2A3550] bg-[#0B1528] text-[#B8C2D6]'
              }`}
            >
              Mode Latihan Harian (Bantuan Aktif)
            </button>

            <form
              onSubmit={handleActivatePenilaian}
              className="mt-4 space-y-3 border-t border-[#2A3550] pt-4"
            >
              <label htmlFor="kode-sesi-input" className="block text-xs font-bold text-[#FF7A6B]">
                Masuk Sesi Penilaian (Ujian Kelas)
              </label>
              <input
                id="kode-sesi-input"
                type="text"
                value={kodeInput}
                onChange={(e) => {
                  setKodeInput(e.target.value);
                  if (kodeError) setKodeError('');
                }}
                placeholder="Contoh: BAB6-8A"
                className="min-h-[44px] w-full rounded-[12px] border border-[#2A3550] bg-[#0B1528] px-3.5 text-sm uppercase text-white"
              />
              {kodeError && (
                <p role="alert" className="text-xs font-medium text-[#FF7A6B]">
                  {kodeError}
                </p>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSessionModalOpen(false)}
                  className="min-h-[44px] flex-1 rounded-[12px] border border-[#2A3550] text-sm font-bold text-[#B8C2D6]"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] flex-1 rounded-[12px] bg-[#FFC928] text-sm font-extrabold text-[#0B1528]"
                >
                  Aktifkan Penilaian
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Profil & Jalur */}
      {profileModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setProfileModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-modal-title"
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[20px] border border-[#2A3550] bg-[#111E36] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="profile-modal-title" className="text-lg font-extrabold text-[#FFC928]">
              Profil &amp; Jalur Belajar
            </h3>
            <p className="mt-1 text-sm text-[#B8C2D6]">
              Ganti jalur antara Belajar Mandiri dan Siswa PAI Sekolah atau pilih profil tersimpan.
            </p>

            {/* Tombol Ganti Cepat Jalur Saat Ini */}
            <div className="mt-4 grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'mandiri', label: 'Belajar Mandiri' },
                  { id: 'sekolah', label: 'Siswa PAI Sekolah' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    applyProfile({
                      ...profile,
                      mode: m.id,
                      classNum: m.id === 'sekolah' && profile.classNum === '-' ? '7A' : profile.classNum,
                    });
                    setProfileModalOpen(false);
                  }}
                  className={`min-h-[44px] rounded-[12px] border px-3 text-xs font-bold transition ${
                    currentMode === m.id
                      ? 'border-[#FFC928] bg-[#FFC928]/15 text-[#FFC928]'
                      : 'border-[#2A3550] bg-[#0B1528] text-[#B8C2D6] hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {savedProfiles.length > 0 && (
              <div className="mt-4">
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-[#B8C2D6]">
                  Profil Tersimpan
                </div>
                <div className="flex flex-wrap gap-2">
                  {savedProfiles.map((p) => (
                    <button
                      key={getStudentKey(p)}
                      type="button"
                      onClick={() => {
                        applyProfile(p);
                        setProfileModalOpen(false);
                      }}
                      className="interactive-card min-h-[40px] rounded-[12px] border border-[#FFC928]/35 bg-[#0B1528] px-3 py-1.5 text-xs font-semibold text-white hover:border-[#FFC928]"
                    >
                      {p.name} (
                      {(p.mode || 'sekolah') === 'mandiri'
                        ? 'Mandiri'
                        : `${p.classNum}${p.absentNum ? ` · ${p.absentNum}` : ''}`}
                      )
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleCreateProfile} className="mt-5 space-y-3 border-t border-[#2A3550] pt-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#B8C2D6]">
                Buat Profil Baru
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(['mandiri', 'sekolah'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setNewMode(m)}
                    className={`min-h-[40px] rounded-[12px] border text-xs font-bold ${
                      newMode === m
                        ? 'border-[#4EE6A8] bg-[#4EE6A8]/15 text-[#4EE6A8]'
                        : 'border-[#2A3550] bg-[#0B1528] text-[#B8C2D6]'
                    }`}
                  >
                    {m === 'mandiri' ? 'Mandiri' : 'Siswa PAI'}
                  </button>
                ))}
              </div>

              <div>
                <label
                  htmlFor="profile-name-input"
                  className="mb-1 block text-xs font-semibold text-[#B8C2D6]"
                >
                  {newMode === 'sekolah' ? 'Nama Lengkap Siswa' : 'Nama Panggilan (opsional)'}
                </label>
                <input
                  id="profile-name-input"
                  type="text"
                  placeholder={newMode === 'sekolah' ? 'Contoh: Ahmad Fauzan' : "Sahabat Qur'an"}
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    if (nameError) setNameError('');
                  }}
                  className="min-h-[44px] w-full rounded-[12px] border border-[#2A3550] bg-[#0B1528] px-3.5 py-2 text-sm text-white placeholder:text-[#B8C2D6]/60"
                />
                {nameError && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-[#FF7A6B]">
                    {nameError}
                  </p>
                )}
              </div>

              {newMode === 'sekolah' && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="profile-class-select"
                      className="mb-1 block text-xs font-semibold text-[#B8C2D6]"
                    >
                      Kelas
                    </label>
                    <select
                      id="profile-class-select"
                      value={newClass}
                      onChange={(e) => setNewClass(e.target.value)}
                      className="min-h-[44px] w-full rounded-[12px] border border-[#2A3550] bg-[#0B1528] px-3 py-2 text-sm text-white"
                    >
                      {['7A', '7B', '7C', '8A', '8B', '8C', '9A', '9B', '9C'].map((c) => (
                        <option key={c} value={c}>
                          Kelas {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="profile-absent-input"
                      className="mb-1 block text-xs font-semibold text-[#B8C2D6]"
                    >
                      No. Absen
                    </label>
                    <input
                      id="profile-absent-input"
                      type="number"
                      min={1}
                      max={45}
                      placeholder="12"
                      value={newAbsent}
                      onChange={(e) => {
                        setNewAbsent(e.target.value);
                        if (nameError) setNameError('');
                      }}
                      className="min-h-[44px] w-full rounded-[12px] border border-[#2A3550] bg-[#0B1528] px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(false)}
                  className="interactive-card min-h-[44px] flex-1 rounded-[12px] border border-[#2A3550] py-2.5 text-sm font-bold text-[#B8C2D6] hover:text-white"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="interactive-card min-h-[44px] flex-1 rounded-[12px] bg-[#FFC928] py-2.5 text-sm font-extrabold text-[#0B1528]"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
