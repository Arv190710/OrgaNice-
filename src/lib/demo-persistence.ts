import { useOrganiceStore } from './store';
import { getDataMode } from './auth/config';

const key = 'organice-storage-v1';
type RecoveryResult = { success: true } | { success: false; message: string };

export async function restoreDemo(): Promise<RecoveryResult> {
  if (getDataMode() !== 'demo') return { success: false, message: 'Demo storage is unavailable in live mode.' };
  try {
    // Validate the envelope before Zustand can replace an unreadable snapshot.
    const raw = window.localStorage.getItem(key);
    if (raw !== null) {
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object' || !saved.state || typeof saved.state !== 'object' || Array.isArray(saved.state)
        || (saved.version !== undefined && saved.version !== 1)) throw new Error('Unsupported demo snapshot');
    }
    if (!useOrganiceStore.persist.hasHydrated() || !useOrganiceStore.getState()._hasHydrated) {
      await useOrganiceStore.persist.rehydrate();
    }
    if (!useOrganiceStore.persist.hasHydrated()) throw new Error('Demo restoration failed');
    return { success: true };
  } catch {
    return { success: false, message: 'Your saved demo could not be loaded. The saved copy has not been deleted. Download it for recovery, or start a fresh demo.' };
  }
}

export function getDemoBackup(): string | null {
  if (getDataMode() !== 'demo') return null;
  return window.localStorage.getItem(key);
}

export function restartDemo(): RecoveryResult {
  if (getDataMode() !== 'demo') return { success: false, message: 'Demo recovery is unavailable in live mode.' };
  try {
    const raw = window.localStorage.getItem(key);
    // Do not discard the original if the backup cannot be stored.
    if (raw !== null) window.localStorage.setItem(`${key}-recovery-${crypto.randomUUID()}`, raw);
    window.localStorage.removeItem(key);
    return { success: true };
  } catch {
    return { success: false, message: 'Browser storage is unavailable or full. Download a backup and allow browser storage before restarting.' };
  }
}
