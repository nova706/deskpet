export class WakeLockManager {
    private sentinel: WakeLockSentinel | null = null;
    private enabled = false;

    async enable(): Promise<boolean> {
        this.enabled = true;
        return this.acquire();
    }

    async disable(): Promise<void> {
        this.enabled = false;
        if (this.sentinel) {
            await this.sentinel.release().catch(() => {});
            this.sentinel = null;
        }
    }

    bindVisibilityReacquire(): void {
        document.addEventListener("visibilitychange", () => {
            if (this.enabled && document.visibilityState === "visible") {
                void this.acquire();
            }
        });
    }

    private async acquire(): Promise<boolean> {
        if (!("wakeLock" in navigator)) return false;
        if (this.sentinel && !this.sentinel.released) return true;

        try {
            this.sentinel = await navigator.wakeLock.request("screen");
            this.sentinel.addEventListener("release", () => {
                this.sentinel = null;
            });
            return true;
        } catch {
            // Can fail if Low Power Mode is active or page isn't visible yet
            return false;
        }
    }
}
