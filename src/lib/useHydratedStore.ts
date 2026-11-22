'use client';

import { useSyncExternalStore } from 'react';
import { useOrganiceStore, OrganiceStore } from './store';

/**
 * Hook to safely read from the persisted Zustand store without SSR hydration mismatch.
 *
 * In Next.js App Router, components evaluate on the server with initial state, but
 * the browser's localStorage may contain modified persisted state. This hook prevents
 * the initial client render mismatch by waiting until DOM mount before returning
 * client-persisted values.
 *
 * @param selector - Function to select the desired slice from OrganiceStore
 * @param fallback - Optional fallback value returned before client hydration finishes
 */
export function useHydratedStore<T>(
  selector: (state: OrganiceStore) => T,
  fallback: T
): T;
export function useHydratedStore<T>(
  selector: (state: OrganiceStore) => T
): T | undefined;
export function useHydratedStore<T>(
  selector: (state: OrganiceStore) => T,
  fallback?: T
): T | undefined {
  const storeValue = useOrganiceStore(selector);
  const isHydrated = useIsHydrated();

  return isHydrated ? storeValue : fallback;
}

/**
 * Returns true after React hydrates in the browser. Persisted store readiness is
 * tracked separately by the store's _hasHydrated flag.
 */
export function useIsHydrated(): boolean {
  return useSyncExternalStore(subscribeHydration, clientSnapshot, serverSnapshot);
}

const subscribeHydration = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;
