"use client";

import { useSyncExternalStore } from "react";
import { seedState, upgradeState, type AppState } from "@/data/seed";
import type { Booking, StoredBooking } from "./types";

/**
 * Prototype persistence: the whole app state lives in this browser's localStorage.
 * Replace these functions with API calls when a backend exists.
 */
const KEY = "app.state.v2";
const LEGACY_BOOKINGS_KEY = "passport.bookings.v1";

const listeners = new Set<() => void>();
let state: AppState | null = null;

function load(): AppState {
  if (state) return state;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed.version === 5) state = parsed;
      else if (parsed.version === 2 || parsed.version === 3 || parsed.version === 4) {
        state = upgradeState(parsed); // add newer sample data, keep everything else
        persist();
      }
    }
  } catch {
    /* ignore and reseed */
  }
  if (!state) {
    state = seedState();
    // Carry over bookings made before accounts existed.
    try {
      const legacy = JSON.parse(window.localStorage.getItem(LEGACY_BOOKINGS_KEY) ?? "[]") as Booking[];
      const known = new Set(state.bookings.map((b) => b.code));
      state.bookings.push(...legacy.filter((b) => !known.has(b.code)).map((b) => ({ ...b, status: "confirmed" as const })));
    } catch {
      /* ignore */
    }
    persist();
  }
  return state;
}

function persist() {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable: keep in memory */
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      state = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function getState() {
  return load();
}

/** Apply a mutation to a copy of the state, persist it and notify subscribers. */
export function update(mutate: (draft: AppState) => void) {
  const next = structuredClone(load());
  mutate(next);
  state = next;
  persist();
  listeners.forEach((l) => l());
}

/** Restore the demo dataset (keeps nothing). */
export function resetDemoData() {
  state = seedState();
  persist();
  listeners.forEach((l) => l());
}

/** Whole app state, or null during server render / before hydration. */
export function useAppState(): AppState | null {
  return useSyncExternalStore(subscribe, load, () => null);
}

export function newId(prefix: string) {
  const v = new Uint32Array(2);
  crypto.getRandomValues(v);
  return `${prefix}_${v[0].toString(36)}${v[1].toString(36)}`;
}

export function findBooking(s: AppState, code: string): StoredBooking | undefined {
  return s.bookings.find((b) => b.code === code);
}
