'use client';

import { useState, useEffect } from 'react';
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
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  return isHydrated ? storeValue : fallback;
}

/**
 * Returns true once the component has mounted in the browser and rehydrated from localStorage.
 */
export function useIsHydrated(): boolean {
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  return isHydrated;
}
