import { Emotion } from "../../../core/contracts/Emotion";
import type { EngineSnapshot } from "../../../core/contracts/EngineSnapshot";
import { Trigger, type TriggerPayload } from "../../../core/contracts/Trigger";
import type { OrbEmoteType } from "./OrbPoseCatalog";

type SpinKind = "YAW_LEFT" | "YAW_RIGHT" | "PITCH_UP" | "PITCH_DOWN";

interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
    symbol: string;
    color: string;
}

export interface OrbKinematics {
    offsetX: number;
    offsetY: number;
    yawSpin: number;
    pitchSpin: number;
    spinAngle: number;
    spinAxisAngle: number;
    roll: number;
    scaleX: number;
    scaleY: number;
    gazeOffsetX: number;
    gazeOffsetY: number;
    vitality: number;
    eyeOverride: OrbEmoteType | null;
}

export class OrbEmoteDirector {
    private particles: Particle[] = [];
    private motionPhase = 0;

    private activeEmote: OrbEmoteType | null = null;
    private emoteRemaining = 0;

    private isSpinning = false;
    private spinAngle = 0;
    private spinVelocity = 0;
    private spinStiffness = 46;
    private spinDamping = 10.1;
    private spinAxisAngle = 0;
    private targetSpinAxisAngle = 0;
    private spinOffsetX = 0;
    private spinOffsetY = 0;
    private spinOffsetVx = 0;
    private spinOffsetVy = 0;
    private residualYaw = 0;
    private residualPitch = 0;

    private nodTimer = 0;
    private nodDuration = 0.95;
    private shakeNoTimer = 0;
    private shakeNoDuration = 1.25;
    private shakeNoCycles = 2;

    private dizzyTimer = 0;
    private squash = 0;

    private lookTimer = 2.0;
    private autonomousGaze = { x: 0, y: 0 };
    private tapGaze = { x: 0, y: 0 };
    private tapGazeTimer = 0;
    private tapGazeDuration = 0.45;
    private tapTiltRoll = 0;
    private ambientParticleTimer = 1.5;

    update(dtSec: number, snapshot: EngineSnapshot, isBracing: boolean): OrbKinematics {
        const vitality = 0.35 + (snapshot.stats.energy / 100) * 0.8;
        const isSleeping = snapshot.emotion === Emotion.SLEEPING;
        const justWokeUp =
            snapshot.transitioned &&
            snapshot.previousEmotion === Emotion.SLEEPING &&
            !isSleeping;

        this.motionPhase += dtSec * vitality;

        // 1. Trigger, Wake-up, & Transition Reactions
        if (snapshot.firedTrigger && snapshot.firedTrigger !== Trigger.NAP) {
            this.triggerEmote(snapshot.firedTrigger, snapshot.triggerPayload, justWokeUp);
        } else if (justWokeUp) {
            this.setEyeEmote("GROGGY_WAKE", 1.1);
            this.squash = 0.65;
        } else if (snapshot.transitioned && !isSleeping) {
            if (snapshot.emotion === Emotion.MAD || snapshot.emotion === Emotion.HURT) {
                this.setEyeEmote("SURPRISED", 0.55);
                this.squash = 0.8;
            }
        } else if (snapshot.touch.justPressed) {
            this.squash = 0.65 * vitality;
        }

        // 2. Autonomous look-around (suppressed while sleeping or bracing against G-forces)
        this.tapGazeTimer = Math.max(0, this.tapGazeTimer - dtSec);
        const userControllingGaze =
            snapshot.touch.down || this.tapGazeTimer > 0 || Math.hypot(snapshot.gaze.x, snapshot.gaze.y) > 0.08;

        if (isSleeping || userControllingGaze || isBracing) {
            this.autonomousGaze = { x: 0, y: 0 };
            this.lookTimer = 1.8 / vitality;
        } else {
            this.lookTimer -= dtSec * vitality;
            if (this.lookTimer <= 0) {
                this.lookTimer = (1.8 + Math.random() * 2.8) / vitality;
                if (Math.random() < 0.4) {
                    this.autonomousGaze = { x: 0, y: 0 };
                } else {
                    this.autonomousGaze = {
                        x: (Math.random() * 2 - 1) * (0.35 + 0.25 * vitality),
                        y: (Math.random() * 2 - 1) * (0.2 + 0.2 * vitality),
                    };
                }
            }
        }

        // 3. Decay active timers & step spin spring-damper physics
        const kinematicStep = dtSec * (0.65 + 0.35 * vitality);
        this.squash = Math.max(0, this.squash - kinematicStep * 4.2);
        this.dizzyTimer = Math.max(0, this.dizzyTimer - kinematicStep);
        this.nodTimer = Math.max(0, this.nodTimer - kinematicStep);
        this.shakeNoTimer = Math.max(0, this.shakeNoTimer - kinematicStep);

        if (this.isSpinning || this.spinOffsetX !== 0 || this.spinOffsetY !== 0 || this.spinOffsetVx !== 0 || this.spinOffsetVy !== 0) {
            const subSteps = Math.max(1, Math.ceil(kinematicStep / 0.016));
            const h = kinematicStep / subSteps;

            for (let i = 0; i < subSteps; i++) {
                if (this.isSpinning) {
                    const spinAcc =
                        this.spinStiffness * (Math.PI * 2 - this.spinAngle) -
                        this.spinDamping * this.spinVelocity;
                    this.spinVelocity += spinAcc * h;
                    this.spinAngle += this.spinVelocity * h;
                }

                const oxAcc = -44 * this.spinOffsetX - 9.8 * this.spinOffsetVx;
                const oyAcc = -44 * this.spinOffsetY - 9.8 * this.spinOffsetVy;
                this.spinOffsetVx += oxAcc * h;
                this.spinOffsetVy += oyAcc * h;
                this.spinOffsetX += this.spinOffsetVx * h;
                this.spinOffsetY += this.spinOffsetVy * h;
            }

            if (this.isSpinning) {
                const axisDiff = Math.atan2(
                    Math.sin(this.targetSpinAxisAngle - this.spinAxisAngle),
                    Math.cos(this.targetSpinAxisAngle - this.spinAxisAngle),
                );
                this.spinAxisAngle += axisDiff * (1 - Math.exp(-dtSec * 12));

                if (
                    Math.abs(this.spinAngle - Math.PI * 2) < 0.002 &&
                    Math.abs(this.spinVelocity) < 0.02
                ) {
                    this.isSpinning = false;
                    this.spinAngle = 0;
                    this.spinVelocity = 0;
                }
            }

            if (
                Math.hypot(this.spinOffsetX, this.spinOffsetY) < 0.05 &&
                Math.hypot(this.spinOffsetVx, this.spinOffsetVy) < 0.2
            ) {
                this.spinOffsetX = 0;
                this.spinOffsetY = 0;
                this.spinOffsetVx = 0;
                this.spinOffsetVy = 0;
            }
        }

        const residualDecay = Math.exp(-dtSec * 10);
        this.residualYaw = Math.abs(this.residualYaw) < 0.0005 ? 0 : this.residualYaw * residualDecay;
        this.residualPitch = Math.abs(this.residualPitch) < 0.0005 ? 0 : this.residualPitch * residualDecay;

        if (this.emoteRemaining > 0) {
            this.emoteRemaining = Math.max(0, this.emoteRemaining - dtSec);
            if (this.emoteRemaining === 0) this.activeEmote = null;
        }

        // 4. Compute State-Driven Base Motion
        const {
            offsetX,
            offsetY,
            roll: stateRoll,
            breathScale,
        } = this.computeStateMotion(snapshot.emotion, vitality);

        // 5. Overlay Emote Kinematics
        let yawSpin = this.residualYaw;
        let pitchSpin = this.residualPitch;
        let emoteRoll = 0;
        let emoteJumpX = this.spinOffsetX;
        let emoteJumpY = this.spinOffsetY;

        if (this.nodTimer > 0) {
            const p = 1 - this.nodTimer / this.nodDuration;
            const envelope = Math.sin(p * Math.PI);
            pitchSpin += Math.sin(p * Math.PI * 6) * 0.42 * envelope;
            emoteJumpY -= Math.abs(Math.sin(p * Math.PI * 3)) * (16 * vitality);
        } else if (this.shakeNoTimer > 0) {
            const p = 1 - this.shakeNoTimer / this.shakeNoDuration;
            const envelope = Math.sin(p * Math.PI);
            yawSpin += Math.sin(p * Math.PI * 2 * this.shakeNoCycles) * 0.52 * envelope;
            if (this.activeEmote === "DEFEATED") {
                pitchSpin += 0.24 * envelope;
            }
        } else if (this.dizzyTimer > 0) {
            yawSpin += Math.sin(this.dizzyTimer * 18) * 0.9 * this.dizzyTimer;
            emoteRoll = Math.sin(this.dizzyTimer * 26) * 0.2 * this.dizzyTimer;
        }

        if (this.tapGazeTimer > 0) {
            const p = 1 - this.tapGazeTimer / this.tapGazeDuration;
            emoteRoll += Math.sin(p * Math.PI) * this.tapTiltRoll;
        }

        const squashWave = Math.sin(this.squash * Math.PI) * 0.1;
        const scaleX = 1 + squashWave + breathScale;
        const scaleY = 1 - squashWave + breathScale * 0.8;

        // 6. Ambient Particles
        this.ambientParticleTimer -= dtSec;
        if (this.ambientParticleTimer <= 0) {
            if (isSleeping) {
                this.ambientParticleTimer = 1.4 + Math.random() * 0.8;
                this.spawnParticle("z", "#7b68ee");
            } else {
                this.ambientParticleTimer = (1.8 + Math.random() * 1.4) / vitality;
                if (snapshot.emotion === Emotion.INTIMATE) this.spawnParticle("♥", "#ff5ca8");
                else if (snapshot.emotion === Emotion.TIRED) this.spawnParticle("z", "#9b7eff");
            }
        }

        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.vx * dtSec;
            p.y += p.vy * dtSec;
            p.life -= dtSec;
            if (p.life <= 0) this.particles.splice(i, 1);
        }

        let pinchEyeOverride: OrbEmoteType | null = null;
        if (snapshot.pinch.active && !isSleeping) {
            if (snapshot.pinch.ratio > 1.15) {
                pinchEyeOverride = "SURPRISED";
            } else if (snapshot.pinch.ratio < 0.85) {
                pinchEyeOverride = "BRACE";
            }
        }

        // Use pinch reaction or BRACE eyes when fighting G-force / free-fall if no explicit emote is active
        const resolvedEyeOverride =
            pinchEyeOverride ?? this.activeEmote ?? (isBracing && !isSleeping ? "BRACE" : null);

        const tapFade = this.tapGazeTimer > 0 ? Math.min(1, this.tapGazeTimer / 0.15) : 0;
        const gazeOffsetX = this.tapGazeTimer > 0 ? this.tapGaze.x * tapFade : this.autonomousGaze.x;
        const gazeOffsetY = this.tapGazeTimer > 0 ? this.tapGaze.y * tapFade : this.autonomousGaze.y;

        return {
            offsetX: offsetX + emoteJumpX,
            offsetY: offsetY + emoteJumpY,
            yawSpin,
            pitchSpin,
            spinAngle: this.isSpinning ? this.spinAngle : 0,
            spinAxisAngle: this.isSpinning ? this.spinAxisAngle : 0,
            roll: stateRoll + emoteRoll,
            scaleX,
            scaleY,
            gazeOffsetX,
            gazeOffsetY,
            vitality,
            eyeOverride: resolvedEyeOverride,
        };
    }

    drawParticles(ctx: CanvasRenderingContext2D): void {
        for (const p of this.particles) {
            ctx.save();
            ctx.globalAlpha = Math.min(1, (p.life / p.maxLife) * 1.5);
            ctx.fillStyle = p.color;
            ctx.font = "bold 18px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(p.symbol, p.x, p.y);
            ctx.restore();
        }
    }

    private startSwipeOrRandomSpin(payload: TriggerPayload | null): void {
        let nextAxis: number;
        let intensity: number;

        if (payload && (payload.dirX !== undefined || payload.dirY !== undefined)) {
            const dx = payload.dirX ?? 0;
            const dy = payload.dirY ?? 0;
            nextAxis = Math.atan2(dy, dx);
            intensity = payload.intensity ?? 0.6;
        } else {
            const all: SpinKind[] = ["YAW_LEFT", "YAW_RIGHT", "PITCH_UP", "PITCH_DOWN"];
            const pick = all[Math.floor(Math.random() * all.length)];
            nextAxis =
                pick === "YAW_LEFT" ? 0 : pick === "YAW_RIGHT" ? Math.PI : pick === "PITCH_DOWN" ? Math.PI / 2 : -Math.PI / 2;
            intensity = 0.55;
        }

        const omega = 6.2 + intensity * 1.0;
        const zeta = 0.74;
        this.spinStiffness = omega * omega;
        this.spinDamping = 2 * zeta * omega;

        const initialVel = 17 + intensity * 7;

        if (this.isSpinning && this.spinAngle < Math.PI * 1.35) {
            this.targetSpinAxisAngle = nextAxis;
            this.spinVelocity = Math.max(this.spinVelocity, initialVel * 0.85);
        } else {
            if (this.isSpinning) {
                const residual = this.spinAngle - Math.PI * 2;
                this.residualYaw += residual * Math.cos(this.spinAxisAngle);
                this.residualPitch += residual * Math.sin(this.spinAxisAngle);
            }
            this.spinAngle = 0;
            this.spinVelocity = initialVel;
            this.spinAxisAngle = nextAxis;
            this.targetSpinAxisAngle = nextAxis;
            this.isSpinning = true;
        }

        const impulse = 105 + intensity * 100;
        this.spinOffsetVx += Math.cos(nextAxis) * impulse * 0.72;
        this.spinOffsetVy += Math.sin(nextAxis) * impulse * 0.72 - 110;
    }

    private computeStateMotion(
        emotion: Emotion,
        vitality: number,
    ): { offsetX: number; offsetY: number; roll: number; breathScale: number } {
        const t = this.motionPhase;
        switch (emotion) {
            case Emotion.SLEEPING:
                return {
                    offsetX: Math.sin(t * 1.4) * 3,
                    offsetY: 10 + Math.sin(t * 2.2) * 2.5,
                    roll: Math.sin(t * 1.4) * 0.04,
                    breathScale: Math.sin(t * 2.2) * 0.025,
                };
            case Emotion.JOYFUL:
                return {
                    offsetX: 0,
                    offsetY: -Math.abs(Math.sin(t * 4.5)) * (10 * vitality),
                    roll: Math.sin(t * 4.5) * (0.06 * vitality),
                    breathScale: 0,
                };
            case Emotion.INTIMATE:
            case Emotion.PEACEFUL:
                return {
                    offsetX: Math.sin(t * 1.8) * (5 * vitality),
                    offsetY: Math.cos(t * 1.8) * 3,
                    roll: Math.sin(t * 1.8) * (0.07 * vitality),
                    breathScale: Math.sin(t * 2.4) * 0.012,
                };
            case Emotion.HURT:
            case Emotion.DESPAIR:
                return {
                    offsetX: Math.sin(t * 44) * 2.2,
                    offsetY: 4,
                    roll: Math.sin(t * 36) * 0.02,
                    breathScale: 0,
                };
            case Emotion.DEPRESSED:
            case Emotion.DISAPPOINTED:
                return {
                    offsetX: Math.sin(t * 1.3) * 3,
                    offsetY: 8 + Math.sin(t * 1.6) * 2,
                    roll: Math.sin(t * 1.3) * 0.04,
                    breathScale: 0,
                };
            case Emotion.MAD:
                return {
                    offsetX: Math.sin(t * 38) * 1.5,
                    offsetY: Math.sin(t * 6) * 2,
                    roll: 0,
                    breathScale: 0,
                };
            case Emotion.TIRED:
                return {
                    offsetX: 0,
                    offsetY: 7 + Math.sin(t * 1.6) * 2,
                    roll: Math.sin(t * 1.2) * 0.04,
                    breathScale: Math.sin(t * 1.6) * 0.015,
                };
            default:
                return {
                    offsetX: 0,
                    offsetY: Math.sin(t * 2.4) * (5 * vitality),
                    roll: 0,
                    breathScale: 0,
                };
        }
    }

    private setEyeEmote(emote: OrbEmoteType, durationSec: number): void {
        this.activeEmote = emote;
        this.emoteRemaining = durationSec;
    }
    
    private triggerEmote(
        trigger: Trigger,
        payload: TriggerPayload | null,
        justWokeUp: boolean,
    ): void {

        this.squash = 1;

        if (justWokeUp && (trigger === Trigger.SHAKE || trigger === Trigger.LOUD_NOISE || trigger === Trigger.CRASH)) {
            this.setEyeEmote("SURPRISED", 1.1);
            this.dizzyTimer = 0.9;
            return;
        }

        switch (trigger) {
            case Trigger.WIN_GAME:
                this.setEyeEmote("HAPPY_POP", 1.3);
                this.nodDuration = 0.95;
                this.nodTimer = 0.95;
                this.spawnParticle("★", "#ffe047");
                break;
            case Trigger.LOSE_GAME:
                this.setEyeEmote("DEFEATED", 1.4);
                this.shakeNoDuration = 1.25;
                this.shakeNoCycles = 2;
                this.shakeNoTimer = 1.25;
                break;
            case Trigger.REFUSE_PLAY:
                this.setEyeEmote("FLINCH", 0.9);
                this.shakeNoDuration = 0.75;
                this.shakeNoCycles = 2.5;
                this.shakeNoTimer = 0.75;
                break;
            case Trigger.PLAY:
                this.setEyeEmote("HAPPY_POP", 1.05);
                this.startSwipeOrRandomSpin(payload);
                break;
            case Trigger.GIFT:
            case Trigger.PRAISE:
                this.setEyeEmote("HAPPY_POP", 1.1);
                this.startSwipeOrRandomSpin(null);
                break;
            case Trigger.CHARGE_START:
                this.setEyeEmote("HAPPY_POP", 1.15);
                this.startSwipeOrRandomSpin(null);
                this.spawnParticle("⚡", "#8cff9a");
                break;
            case Trigger.PET:
                this.setEyeEmote(justWokeUp ? "GROGGY_WAKE" : "LOVE_SQUINT", 0.85);
                if (Math.random() < 0.45) {
                    this.spawnParticle("♥", "#ff5ca8");
                }
                break;
            case Trigger.FEED:
                this.setEyeEmote("HAPPY_POP", 0.9);
                break;
            case Trigger.CRASH:
                this.setEyeEmote("FLINCH", 1.35);
                this.dizzyTimer = 1.2;
                this.spawnParticle("!", "#ff3b4e");
                break;
            case Trigger.SHAKE:
                this.setEyeEmote("DIZZY", 1.3);
                this.dizzyTimer = 1.1;
                break;
            case Trigger.LOUD_NOISE:
                this.setEyeEmote("SURPRISED", 0.85);
                this.dizzyTimer = 0.7;
                break;
            case Trigger.SCOLD:
                this.setEyeEmote("FLINCH", 0.9);
                this.dizzyTimer = 0.5;
                break;
            case Trigger.NUDGE:
                if (payload && payload.dirX !== undefined && payload.dirY !== undefined) {
                    this.setEyeEmote(justWokeUp ? "GROGGY_WAKE" : "SURPRISED", 0.45);
                    this.tapGaze = { x: payload.dirX, y: payload.dirY };
                    this.tapGazeDuration = 0.45;
                    this.tapGazeTimer = 0.45;
                    this.tapTiltRoll = Math.max(-0.18, Math.min(0.18, payload.dirX * 0.16));
                } else {
                    this.setEyeEmote(justWokeUp ? "GROGGY_WAKE" : "SURPRISED", 0.7);
                }
                break;
        }
    }

    private spawnParticle(symbol: string, color: string): void {
        this.particles.push({
            x: (Math.random() - 0.5) * 80,
            y: -75,
            vx: (Math.random() - 0.5) * 20,
            vy: -30,
            life: 1.0,
            maxLife: 1.0,
            symbol,
            color,
        });
    }
}
