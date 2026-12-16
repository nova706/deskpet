import type { StorageHAL } from "../contracts/HardwareHAL";

export class PersistenceStore {
    constructor(private readonly storage: StorageHAL) {}

    save<T>(key: string, value: T): void {
        try {
            this.storage.setItem(key, JSON.stringify(value));
        } catch {
            // Ignore serialization or storage errors
        }
    }

    load<T>(key: string, fallback: T): T {
        try {
            const raw = this.storage.getItem(key);
            if (raw === null) return fallback;
            return JSON.parse(raw) as T;
        } catch {
            return fallback;
        }
    }

    remove(key: string): void {
        try {
            this.storage.removeItem?.(key);
        } catch {
            // Ignore storage errors
        }
    }
}
