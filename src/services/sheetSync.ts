import type { AssessmentSession, StudentProfile } from '../types/quran';
import {
  getStarProgress,
  getStudentKey,
  getStudyDays,
  mergeStarProgress,
  type StarProgressMap,
} from './storage';

const SCRIPT_URL_KEY = 'espema_apps_script_url';
const SYNC_QUEUE_KEY = 'espema_sync_queue';
const LOCAL_LOGS_KEY = 'espema_local_eval_logs';
const APP_TOKEN = 'rihlahqu-smp-2026';

export interface LocalEvalLog {
  kategori: 'Susun Ayat' | 'Detektif Tajwid' | 'Setoran Mushaf';
  timestamp: string;
  nama: string;
  kelas: string;
  noAbsen: string;
  materi: string;
  skor: number;
  bintang: number;
  jenisSesi: string;
  kodeSesi: string;
}

export interface DashboardStudentRow {
  key: string;
  nama: string;
  kelas: string;
  noAbsen: string;
  totalPoin: number;
  hariAktif: number;
  lastSync: string;
}

export function getAppsScriptUrl(): string {
  try {
    const custom = localStorage.getItem(SCRIPT_URL_KEY);
    if (custom !== null) return custom.trim();
  } catch {
    // ignore
  }
  return (import.meta.env.VITE_APPS_SCRIPT_URL as string | undefined)?.trim() || '';
}

export function setAppsScriptUrl(url: string): void {
  localStorage.setItem(SCRIPT_URL_KEY, url.trim());
}

export function getLocalEvalLogs(): LocalEvalLog[] {
  try {
    const raw = localStorage.getItem(LOCAL_LOGS_KEY);
    return raw ? (JSON.parse(raw) as LocalEvalLog[]) : [];
  } catch {
    return [];
  }
}

function appendLocalLog(entry: LocalEvalLog): void {
  const list = getLocalEvalLogs();
  list.unshift(entry);
  localStorage.setItem(LOCAL_LOGS_KEY, JSON.stringify(list.slice(0, 150)));
}

export function getPendingQueueCount(): number {
  try {
    const raw = localStorage.getItem(SYNC_QUEUE_KEY);
    const list = raw ? (JSON.parse(raw) as unknown[]) : [];
    return list.length;
  } catch {
    return 0;
  }
}

async function postToAppsScript(payload: Record<string, unknown>): Promise<boolean> {
  const url = getAppsScriptUrl();
  if (!url) return false;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...payload, token: APP_TOKEN }),
    });
    if (!res.ok) return false;
    return true;
  } catch {
    return false;
  }
}

function enqueueSync(payload: Record<string, unknown>): void {
  try {
    const raw = localStorage.getItem(SYNC_QUEUE_KEY);
    const list = raw ? (JSON.parse(raw) as Record<string, unknown>[]) : [];
    list.push(payload);
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(list.slice(-100)));
  } catch {
    // ignore
  }
}

export async function flushSyncQueue(): Promise<number> {
  const url = getAppsScriptUrl();
  if (!url) return 0;

  let list: Record<string, unknown>[] = [];
  try {
    const raw = localStorage.getItem(SYNC_QUEUE_KEY);
    list = raw ? (JSON.parse(raw) as Record<string, unknown>[]) : [];
  } catch {
    return 0;
  }
  if (list.length === 0) return 0;

  const remaining: Record<string, unknown>[] = [];
  let sentCount = 0;

  for (const item of list) {
    const ok = await postToAppsScript(item);
    if (ok) sentCount++;
    else remaining.push(item);
  }

  localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(remaining));
  return sentCount;
}

async function dispatchSchoolSync(
  profile: StudentProfile,
  payload: Record<string, unknown>
): Promise<'synced' | 'queued' | 'local-only'> {
  if ((profile.mode || 'sekolah') === 'mandiri') return 'local-only';

  const fullPayload = {
    ...payload,
    timestamp: new Date().toLocaleString('sv-SE').replace(' ', 'T'),
    key: getStudentKey(profile),
    nama: profile.name,
    kelas: profile.classNum,
    noAbsen: profile.absentNum || '-',
    totalPoin: profile.points,
    stars: getStarProgress(profile.name),
    hariAktif: getStudyDays(profile.name).length,
  };

  if (!getAppsScriptUrl()) return 'local-only';

  const ok = await postToAppsScript(fullPayload);
  if (ok) return 'synced';
  enqueueSync(fullPayload);
  return 'queued';
}

export async function syncRihlahResult(
  profile: StudentProfile,
  session: AssessmentSession,
  params: { ayat: string; semester: string; skor: number; bintang: number; salah: number }
): Promise<'synced' | 'queued' | 'local-only'> {
  if ((profile.mode || 'sekolah') === 'mandiri') return 'local-only';

  const jenisSesi = session.mode === 'penilaian' ? 'Penilaian' : 'Latihan';
  appendLocalLog({
    kategori: 'Susun Ayat',
    timestamp: new Date().toLocaleString('id-ID'),
    nama: profile.name,
    kelas: profile.classNum,
    noAbsen: profile.absentNum || '-',
    materi: params.ayat,
    skor: params.skor,
    bintang: params.bintang,
    jenisSesi,
    kodeSesi: session.kodeSesi || '-',
  });

  return dispatchSchoolSync(profile, {
    jenis: 'rihlah',
    semester: params.semester,
    ayat: params.ayat,
    skor: params.skor,
    bintang: params.bintang,
    salah: params.salah,
    jenisSesi,
    kodeSesi: session.kodeSesi || '',
  });
}

export async function syncTajwidResult(
  profile: StudentProfile,
  session: AssessmentSession,
  params: {
    topik: string;
    semester: string;
    benar: number;
    totalSoal: number;
    skor: number;
    bintang: number;
  }
): Promise<'synced' | 'queued' | 'local-only'> {
  if ((profile.mode || 'sekolah') === 'mandiri') return 'local-only';

  const jenisSesi = session.mode === 'penilaian' ? 'Penilaian' : 'Latihan';
  appendLocalLog({
    kategori: 'Detektif Tajwid',
    timestamp: new Date().toLocaleString('id-ID'),
    nama: profile.name,
    kelas: profile.classNum,
    noAbsen: profile.absentNum || '-',
    materi: params.topik,
    skor: params.skor,
    bintang: params.bintang,
    jenisSesi,
    kodeSesi: session.kodeSesi || '-',
  });

  return dispatchSchoolSync(profile, {
    jenis: 'tajwid',
    semester: params.semester,
    topik: params.topik,
    benar: params.benar,
    totalSoal: params.totalSoal,
    skor: params.skor,
    bintang: params.bintang,
    jenisSesi,
    kodeSesi: session.kodeSesi || '',
  });
}

export async function syncSetoranResult(
  profile: StudentProfile,
  params: {
    halaman: number;
    surah: string;
    modeSetoran: string;
    kataTerbuka: number;
    totalKata: number;
    dibantu: number;
    status: string;
  }
): Promise<'synced' | 'queued' | 'local-only'> {
  if ((profile.mode || 'sekolah') === 'mandiri') return 'local-only';

  appendLocalLog({
    kategori: 'Setoran Mushaf',
    timestamp: new Date().toLocaleString('id-ID'),
    nama: profile.name,
    kelas: profile.classNum,
    noAbsen: profile.absentNum || '-',
    materi: `${params.surah} (Hal. ${params.halaman})`,
    skor: params.kataTerbuka,
    bintang: 0,
    jenisSesi: params.status,
    kodeSesi: params.modeSetoran,
  });

  return dispatchSchoolSync(profile, {
    jenis: 'setoran',
    ...params,
  });
}

export async function restoreStudentProgress(
  profile: StudentProfile
): Promise<{ restored: boolean; points: number }> {
  const url = getAppsScriptUrl();
  if (!url || (profile.mode || 'sekolah') === 'mandiri') {
    return { restored: false, points: profile.points };
  }

  try {
    const key = encodeURIComponent(getStudentKey(profile));
    const res = await fetch(`${url}?action=restore&key=${key}`);
    if (!res.ok) return { restored: false, points: profile.points };
    const json = (await res.json()) as {
      ok: boolean;
      found?: boolean;
      data?: { totalPoin?: number; stars?: StarProgressMap };
    };

    if (json.ok && json.found && json.data) {
      const serverPoin = Number(json.data.totalPoin) || 0;
      if (json.data.stars) {
        mergeStarProgress(profile.name, json.data.stars);
      }
      return { restored: true, points: Math.max(profile.points, serverPoin) };
    }
  } catch {
    // ignore network failure on restore
  }
  return { restored: false, points: profile.points };
}

export async function fetchTeacherDashboard(
  pin: string,
  kelasFilter: string
): Promise<{
  ok: boolean;
  error?: string;
  students: DashboardStudentRow[];
  logs: LocalEvalLog[];
}> {
  const url = getAppsScriptUrl();
  if (!url) {
    return {
      ok: true,
      students: [],
      logs: getLocalEvalLogs(),
    };
  }

  try {
    const res = await fetch(
      `${url}?action=dashboard&pin=${encodeURIComponent(pin)}&kelas=${encodeURIComponent(kelasFilter)}`
    );
    if (!res.ok) {
      return {
        ok: false,
        error: `Gagal terhubung ke Apps Script (HTTP ${res.status})`,
        students: [],
        logs: [],
      };
    }
    const json = (await res.json()) as {
      ok: boolean;
      error?: string;
      students?: DashboardStudentRow[];
      logs?: LocalEvalLog[];
    };
    if (!json.ok) {
      return {
        ok: false,
        error: json.error || 'PIN Guru salah atau akses ditolak.',
        students: [],
        logs: [],
      };
    }
    return {
      ok: true,
      students: json.students || [],
      logs: json.logs || [],
    };
  } catch {
    return {
      ok: false,
      error: 'Gagal menghubungi server Google Apps Script. Periksa URL & koneksi internet.',
      students: [],
      logs: [],
    };
  }
}
