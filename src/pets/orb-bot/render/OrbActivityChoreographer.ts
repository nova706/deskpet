import { Activity } from "../../../core/contracts/Activity";
import type { EngineSnapshot } from "../../../core/contracts/EngineSnapshot";
import type { OrbNavigator3D } from "./OrbNavigator3D";
import type { OrbEmoteType } from "./OrbPoseCatalog";

export interface ActivityChoreography {
    bounceY: number;
    roll: number;
    breathScale: number;
    squash: number;
    eyeOverride: OrbEmoteType | null;
    particleToSpawn: { symbol: string; color: string } | null;
}

export class OrbActivityChoreographer {
    private waypointTimer = 0;
    private particleTimer = 1.0;
    private lastActivity: Activity = Activity.NONE;
    private sulkSide = 1;
    private phase = 0;

    update(
        dtSec: number,
        snapshot: EngineSnapshot,
        vitality: number,
        navigator: OrbNavigator3D,
    ): ActivityChoreography {
        const act = snapshot.activity.type;
        const justStarted = act !== this.lastActivity;
        const justStopped = act === Activity.NONE && this.lastActivity !== Activity.NONE;
        this.lastActivity = act;

        this.phase += dtSec * (0.7 + 0.3 * vitality);
        this.waypointTimer -= dtSec;
        this.particleTimer -= dtSec;

        let bounceY = 0;
        let roll = 0;
        let breathScale = 0;
        let squash = 0;
        let eyeOverride: OrbEmoteType | null = null;
        let particleToSpawn: { symbol: string; color: string } | null = null;

        if (act === Activity.NONE) {
            if (justStopped) {
                navigator.returnHome(snapshot.activity.interrupted);
            }
        } else if (act === Activity.SLEEPING) {
            if (justStarted) {
                navigator.moveTo(0, 18, -0.25, "GLIDE", 2.8);
                navigator.lookAt(0, 0.18);
            }
            bounceY = Math.sin(this.phase * 2.0) * 2.5;
            roll = Math.sin(this.phase * 1.3) * 0.04;
            breathScale = Math.sin(this.phase * 2.0) * 0.025;
            eyeOverride = "SLEEPING";

            if (this.particleTimer <= 0) {
                this.particleTimer = 1.4 + Math.random() * 0.8;
                particleToSpawn = { symbol: "z", color: "#7b68ee" };
            }
        } else if (act === Activity.INVESTIGATING) {
            if (justStarted) {
                this.waypointTimer = 2.4;
                const side = Math.random() < 0.5 ? -1 : 1;
                navigator.moveTo(side * 95, -55, -0.75, "BOUNCE", 3.0);
                navigator.lookAt(side * 1.15, -0.35);
            } else if (this.waypointTimer <= 0) {
                this.waypointTimer = 2.2 + Math.random() * 1.6;
                const tx = (Math.random() * 2 - 1) * 105;
                const ty = (Math.random() * 2 - 1) * 85;
                const tz = -0.62 - Math.random() * 0.18;
                navigator.moveTo(tx, ty, tz, "BOUNCE", 3.0);
                navigator.lookAt((tx / 105) * 1.1 + (Math.random() - 0.5) * 0.4, (ty / 85) * 0.45);
            }

            bounceY = Math.sin(this.phase * 3.8) * 3.5;
            eyeOverride = "CURIOUS";

            if (this.particleTimer <= 0) {
                this.particleTimer = 1.7 + Math.random() * 1.1;
                particleToSpawn = { symbol: "?", color: "#68e8ff" };
            }
        } else if (act === Activity.JAMMING) {
            if (justStarted) {
                navigator.moveTo(0, 6, -0.2, "BOUNCE", 3.6);
            }
            navigator.lookAt(
                Math.sin(this.phase * 3.6) * 0.35,
                -Math.abs(Math.sin(this.phase * 7.2)) * 0.18,
            );

            const beat = Math.abs(Math.sin(this.phase * 7.2));
            bounceY = -beat * 14 * vitality;
            roll = Math.sin(this.phase * 3.6) * 0.14;
            squash = beat > 0.88 ? 0.35 : 0;
            eyeOverride = "LOVE_SQUINT";

            if (this.particleTimer <= 0) {
                this.particleTimer = 0.9 + Math.random() * 0.6;
                particleToSpawn = {
                    symbol: Math.random() < 0.5 ? "♪" : "♫",
                    color: "#52f7b8",
                };
            }
        } else if (act === Activity.TANTRUM) {
            if (justStarted || this.waypointTimer <= 0) {
                this.waypointTimer = 0.8 + Math.random() * 0.5;
                const tx = (Math.random() * 2 - 1) * 95;
                navigator.moveTo(tx, 88, -0.45, "STOMP", 6.5);
                navigator.lookAt((tx / 95) * 0.55, 0.15);
            }

            const stomp = Math.abs(Math.sin(this.phase * 11));
            bounceY = -stomp * 16;
            roll = Math.sin(this.phase * 16) * 0.12;
            squash = stomp < 0.18 ? 0.85 : 0;
            eyeOverride = stomp < 0.3 ? "FLINCH" : null;

            if (this.particleTimer <= 0) {
                this.particleTimer = 0.75;
                particleToSpawn = { symbol: "💢", color: "#ff3b4e" };
            }
        } else if (act === Activity.SULKING) {
            if (justStarted) {
                this.sulkSide = Math.random() < 0.5 ? -1 : 1;
                navigator.moveTo(this.sulkSide * 105, 110, -0.78, "SLINK", 2.2);
                navigator.lookAt(this.sulkSide * 1.15, 0.32);
            }

            roll = this.sulkSide * 0.08;
        }

        return {
            bounceY,
            roll,
            breathScale,
            squash,
            eyeOverride,
            particleToSpawn,
        };
    }
}
