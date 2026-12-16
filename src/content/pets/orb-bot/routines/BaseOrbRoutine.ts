import { Vec3 } from "../../../../contracts/Grid3D";
import type { ResolvedSpot } from "../../../../scene/HabitatLayout";
import type { ActivityChoreography } from "../render/OrbActivityChoreographer";
import { PropDockingSequencer, type DockingOptions, type HopStyle } from "../render/OrbLocomotion";
import type { OrbEmoteType } from "../render/OrbPoseCatalog";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export interface ChoreographyPatch {
    readonly bounceY?: number;
    readonly roll?: number;
    readonly breathScale?: number;
    readonly squash?: number;
    readonly eyeOverride?: OrbEmoteType | null;
    readonly particleToSpawn?: { symbol: string; color: string } | null;
}

export abstract class BaseOrbRoutine implements OrbActivityRoutine {
    protected readonly docker = new PropDockingSequencer();

    private mode: "NONE" | "POINT" | "DOCK" = "NONE";
    private arrived = false;
    private travelElapsedSec = 0;
    private arrivalThreshold = 0.28;
    private travelTimeoutSec = 2.2;
    private particleTimer = 0;

    enter(ctx: RoutineContext): void {
        this.mode = "NONE";
        this.arrived = false;
        this.travelElapsedSec = 0;
        this.particleTimer = 0;
        this.onEnter(ctx);
    }

    update(ctx: RoutineContext): ActivityChoreography {
        if (this.mode === "DOCK") {
            if (!this.docker.update(ctx)) {
                return this.onTravelUpdate(ctx);
            }
            return this.onActiveUpdate(ctx);
        }

        if (this.mode === "POINT" && !this.arrived) {
            this.travelElapsedSec += ctx.dtSec;
            if (ctx.isAtTarget(this.arrivalThreshold) || this.travelElapsedSec > this.travelTimeoutSec) {
                this.arrived = true;
                this.onArrived(ctx);
            } else {
                return this.onTravelUpdate(ctx);
            }
        }

        return this.onActiveUpdate(ctx);
    }

    isDockedAtProp(): boolean {
        return this.mode === "DOCK" && this.docker.isDocked;
    }

    getActivePoiId(): string | undefined {
        return this.docker.currentSpot?.key;
    }

    /** Commands the pet to travel to a 3D point and transition from `onTravelUpdate` -> `onActiveUpdate`. */
    protected moveToPoint(
        ctx: RoutineContext,
        target: Partial<Vec3>,
        options: {
            speed?: number;
            hopStyle?: HopStyle | null;
            threshold?: number;
            timeoutSec?: number;
            undock?: boolean;
        } = {},
    ): void {
        this.mode = "POINT";
        this.arrived = false;
        this.travelElapsedSec = 0;
        this.arrivalThreshold = options.threshold ?? 0.28;
        this.travelTimeoutSec = options.timeoutSec ?? 2.2;

        if (options.hopStyle !== undefined) {
            ctx.navigator.setHopStyle(options.hopStyle);
        }
        if (options.undock !== false) {
            ctx.habitat?.setDockProp(null);
        }
        ctx.habitat?.setTarget(target, options.speed ?? 1.0);
    }

    /** Commands the pet to approach, align, and dock onto a prop/spot via `PropDockingSequencer`. */
    protected dockAtSpot(
        ctx: RoutineContext,
        spot: ResolvedSpot,
        options: DockingOptions & { hopStyle?: HopStyle | null } = {},
    ): void {
        this.mode = "DOCK";
        if (options.hopStyle !== undefined) {
            ctx.navigator.setHopStyle(options.hopStyle);
        }
        this.docker.start(ctx, spot, options);
    }

    protected resetParticleTimer(initialDelaySec: number): void {
        this.particleTimer = initialDelaySec;
    }

    /** Counts down and returns a particle payload whenever `nextIntervalSec` elapses. */
    protected tickParticle(
        dtSec: number,
        nextIntervalSec: number | (() => number),
        symbol: string | (() => string),
        color: string,
    ): { symbol: string; color: string } | null {
        this.particleTimer -= dtSec;
        if (this.particleTimer > 0) return null;
        this.particleTimer = typeof nextIntervalSec === "function" ? nextIntervalSec() : nextIntervalSec;
        return {
            symbol: typeof symbol === "function" ? symbol() : symbol,
            color,
        };
    }

    protected choreography(patch: ChoreographyPatch = {}): ActivityChoreography {
        return {
            bounceY: patch.bounceY ?? 0,
            roll: patch.roll ?? 0,
            breathScale: patch.breathScale ?? 0,
            squash: patch.squash ?? 0,
            eyeOverride: patch.eyeOverride ?? null,
            particleToSpawn: patch.particleToSpawn ?? null,
        };
    }

    protected abstract onEnter(ctx: RoutineContext): void;
    protected onArrived(_ctx: RoutineContext): void {}

    protected onTravelUpdate(_ctx: RoutineContext): ActivityChoreography {
        return this.choreography();
    }

    protected abstract onActiveUpdate(ctx: RoutineContext): ActivityChoreography;
}
