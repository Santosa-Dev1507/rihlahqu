import { useEffect, useState } from 'react';

interface WakeLockSentinelLike {
  release: () => Promise<void>;
  addEventListener: (event: string, listener: () => void) => void;
}

/**
 * Menjaga layar HP/tablet tetap menyala saat siswa membaca atau menyetor hafalan.
 */
export function useWakeLock(active: boolean): boolean {
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    if (!active) {
      setLocked(false);
      return;
    }

    let sentinel: WakeLockSentinelLike | null = null;
    let cancelled = false;

    const requestLock = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
        };
        if (!nav.wakeLock || document.visibilityState !== 'visible') return;
        const l = await nav.wakeLock.request('screen');
        if (cancelled) {
          l.release().catch(() => {});
          return;
        }
        sentinel = l;
        setLocked(true);
        l.addEventListener('release', () => {
          sentinel = null;
          if (!cancelled) setLocked(false);
        });
      } catch {
        setLocked(false);
      }
    };

    requestLock();
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && !sentinel) {
        requestLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (sentinel) {
        sentinel.release().catch(() => {});
        sentinel = null;
      }
      setLocked(false);
    };
  }, [active]);

  return locked;
}
