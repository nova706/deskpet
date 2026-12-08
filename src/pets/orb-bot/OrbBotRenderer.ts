import { Emotion } from "../../core/contracts/Emotion";
import type { EngineSnapshot } from "../../core/contracts/EngineSnapshot";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH } from "../../core/contracts/HardwareHAL";
import type { PetRenderer } from "../../core/contracts/PetRenderer";
import { Trigger } from "../../core/contracts/Trigger";
import { LabyrinthPainter } from "./games/LabyrinthPainter";
import { OrbBodyPainter } from "./render/OrbBodyPainter";
import { OrbEmoteDirector, type OrbKinematics } from "./render/OrbEmoteDirector";
import { OrbEyePainter } from "./render/OrbEyePainter";
import { OrbInertiaPhysics, type InertiaState } from "./render/OrbInertiaPhysics";
import { OrbPoseCatalog, type OrbEyePose } from "./render/OrbPoseCatalog";

export class OrbBotRenderer implements PetRenderer {
    private readonly catalog = new OrbPoseCatalog();
    private readonly bodyPainter = new OrbBodyPainter();
    private readonly eyePainter = new OrbEyePainter();
    private readonly emoteDirector = new OrbEmoteDirector();
    private readonly inertia = new OrbInertiaPhysics();
    private readonly labyrinthPainter = new LabyrinthPainter();

    private currentPose: OrbEyePose = this.catalog.resolveEmotionPose(Emotion.CONTENT, 0);
    private kinematics: OrbKinematics = {
        offsetX: 0,
        offsetY: 0,
        yawSpin: 0,
        pitchSpin: 0,
        spinAngle: 0,
        spinAxisAngle: 0,
        roll: 0,
        scaleX: 1,
        scaleY: 1,
        gazeOffsetX: 0,
        gazeOffsetY: 0,
        vitality: 1,
        eyeOverride: null,
    };

    private inertiaState: InertiaState = {
        offsetX: 0,
        offsetY: 0,
        depthScale: 1,
        squashX: 1,
        squashY: 1,
        tiltRoll: 0,
        isBracing: false,
    };

    private smoothGaze = { x: 0, y: 0 };
    private gazeSnapTimer = 0;
    private blinkTimer = 2.5;
    private blinkAmount = 0;

    // Multi-touch directional pinch squish spring
    private pinchScale = 1;
    private pinchVelocity = 0;
    private pinchAngle = 0;

    // Mini-game shrink & rolling marble state
    private gameBlend = 0;
    private lastBallPos = { x: DISPLAY_WIDTH / 2, y: DISPLAY_HEIGHT / 2 };
    private rollYaw = 0;
    private rollPitch = 0;

    update(dtSec: number, snapshot: EngineSnapshot): void {
        // 1. Apply crash impulse if high jerk was detected this tick
        if (snapshot.firedTrigger === Trigger.CRASH) {
            this.inertia.applyCrashImpulse(snapshot.triggerPayload);
        } else if (snapshot.firedTrigger === Trigger.NUDGE && snapshot.triggerPayload?.dirX !== undefined) {
            this.gazeSnapTimer = 0.45;
            if (snapshot.emotion !== Emotion.SLEEPING && !snapshot.activeGame) {
                this.blinkAmount = 1;
            }
        }
        this.gazeSnapTimer = Math.max(0, this.gazeSnapTimer - dtSec);

        // Step spring-damped directional pinch squish
        const pinchTarget = snapshot.pinch.active && !snapshot.activeGame ? snapshot.pinch.ratio : 1;
        if (snapshot.pinch.active && !snapshot.activeGame) {
            if (Math.abs(this.pinchScale - 1) < 0.03) {
                this.pinchAngle = snapshot.pinch.angle;
            } else {
                const angleDiff = Math.atan2(
                    Math.sin(snapshot.pinch.angle - this.pinchAngle),
                    Math.cos(snapshot.pinch.angle - this.pinchAngle),
                );
                this.pinchAngle += angleDiff * (1 - Math.exp(-dtSec * 18));
            }
        }

        const pinchStiffness = snapshot.pinch.active ? 220 : 260;
        const pinchDamping = snapshot.pinch.active ? 26 : 11;
        const pinchSubSteps = Math.max(1, Math.ceil(dtSec / 0.016));
        const pinchH = Math.min(dtSec, 0.05) / pinchSubSteps;

        for (let i = 0; i < pinchSubSteps; i++) {
            const accel =
                pinchStiffness * (pinchTarget - this.pinchScale) - pinchDamping * this.pinchVelocity;
            this.pinchVelocity += accel * pinchH;
            this.pinchScale = Math.max(0.4, Math.min(1.8, this.pinchScale + this.pinchVelocity * pinchH));
        }

        if (
            !snapshot.pinch.active &&
            Math.abs(this.pinchScale - 1) < 0.001 &&
            Math.abs(this.pinchVelocity) < 0.01
        ) {
            this.pinchScale = 1;
            this.pinchVelocity = 0;
        }

        // 2. Step 3D spring-mass inertia physics (allow orb to reach screen edges)
        const fullRadius = Math.min(DISPLAY_WIDTH, DISPLAY_HEIGHT) * 0.4;
        const maxTravelX = DISPLAY_WIDTH / 2 - fullRadius * 0.82;
        const maxTravelY = DISPLAY_HEIGHT / 2 - fullRadius * 0.82;
        this.inertiaState = this.inertia.update(dtSec, snapshot.imu, maxTravelX, maxTravelY);

        // 3. Update emote kinematics (passing isBracing when fighting G-forces)
        this.kinematics = this.emoteDirector.update(
            dtSec,
            snapshot,
            this.inertiaState.isBracing && !snapshot.activeGame,
        );

        const vitality = this.kinematics.vitality;
        const isSleeping = snapshot.emotion === Emotion.SLEEPING;

        // 4. Blend eye pose (active emote override vs. base emotion)
        const targetPose = this.kinematics.eyeOverride
            ? this.catalog.getEmotePose(this.kinematics.eyeOverride)
            : this.catalog.resolveEmotionPose(snapshot.emotion, dtSec);

        const blendRate = this.kinematics.eyeOverride ? 16 : 5.0;
        const blendAlpha = 1 - Math.exp(-dtSec * blendRate);
        this.currentPose = this.catalog.lerp(this.currentPose, targetPose, blendAlpha);

        // 5. Smooth 3D gaze interpolation
        const targetGazeX = isSleeping
            ? 0
            : Math.max(-1, Math.min(1, snapshot.gaze.x + this.kinematics.gazeOffsetX));
        const targetGazeY = isSleeping
            ? 0.15
            : Math.max(-1, Math.min(1, snapshot.gaze.y + this.kinematics.gazeOffsetY));

        const gazeRate = this.gazeSnapTimer > 0 ? 22 : 4.0 + 4.5 * vitality;
        const gazeAlpha = 1 - Math.exp(-dtSec * gazeRate);
        this.smoothGaze.x += (targetGazeX - this.smoothGaze.x) * gazeAlpha;
        this.smoothGaze.y += (targetGazeY - this.smoothGaze.y) * gazeAlpha;

        // 6. Natural blinking
        this.blinkTimer -= dtSec * (0.6 + 0.4 * vitality);
        if (
            this.blinkTimer <= 0 &&
            !isSleeping &&
            !this.kinematics.eyeOverride &&
            !snapshot.activeGame
        ) {
            this.blinkAmount = 1;
            this.blinkTimer = (2.4 + Math.random() * 3.5) / vitality;
        }
        this.blinkAmount = Math.max(0, this.blinkAmount - dtSec * (6.5 + 3.0 * vitality));

        // 7. Mini-game zoom transition & marble rolling physics
        const targetBlend = snapshot.activeGame ? 1 : 0;
        this.gameBlend += (targetBlend - this.gameBlend) * (1 - Math.exp(-dtSec * 8));

        if (snapshot.activeGame) {
            const ball = snapshot.activeGame.entities.find((e) => e.kind === "ball");
            if (ball) {
                const dx = ball.x - this.lastBallPos.x;
                const dy = ball.y - this.lastBallPos.y;
                this.rollYaw += dx * 0.06;
                this.rollPitch += dy * 0.06;
                this.lastBallPos = { x: ball.x, y: ball.y };
            }
        } else {
            const unwindAlpha = 1 - Math.exp(-dtSec * 6);
            this.rollYaw *= 1 - unwindAlpha;
            this.rollPitch *= 1 - unwindAlpha;
        }
    }

    render(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        snapshot: EngineSnapshot,
    ): void {
        ctx.fillStyle = "#06070a";
        ctx.fillRect(0, 0, width, height);

        // 1. Draw labyrinth arena behind the shrinking/rolling orb
        if (snapshot.activeGame && this.gameBlend > 0.02) {
            this.labyrinthPainter.draw(ctx, width, height, snapshot.activeGame, this.gameBlend);
        }

        // 2. Interpolate position & radius between full-screen inertial pet and miniature marble
        const fullCx = width / 2 + this.kinematics.offsetX + this.inertiaState.offsetX;
        const fullCy = height / 2 + this.kinematics.offsetY + this.inertiaState.offsetY;
        const fullRadius = Math.min(width, height) * 0.4 * this.inertiaState.depthScale;

        const cx = fullCx + (this.lastBallPos.x - fullCx) * this.gameBlend;
        const cy = fullCy + (this.lastBallPos.y - fullCy) * this.gameBlend;
        const baseRadius = fullRadius + (20 - fullRadius) * this.gameBlend;

        // 3. Combine gaze, inertia tilt, rolling marble rotation, & celebratory spins
        const yaw =
            (this.smoothGaze.x * 0.65 + this.inertiaState.offsetX * 0.004) * (1 - this.gameBlend) +
            this.rollYaw +
            this.kinematics.yawSpin;
        const pitch =
            (this.smoothGaze.y * 0.45 + this.inertiaState.offsetY * 0.004) * (1 - this.gameBlend) +
            this.rollPitch +
            this.kinematics.pitchSpin;

        const totalRoll = (this.kinematics.roll + this.inertiaState.tiltRoll) * (1 - this.gameBlend);

        // 4. Apply low-battery eyelid droop if unplugged and low
        const displayPose: OrbEyePose = snapshot.lowBattery
            ? { ...this.currentPose, topLid: Math.min(0.75, this.currentPose.topLid + 0.14) }
            : this.currentPose;

        const rimAccent = snapshot.lowBattery ? "#ff4d5a" : displayPose.color;

        // Combine emote squash with enclosure wall/glass squish
        const emoteScaleX = 1 + (this.kinematics.scaleX - 1) * (1 - this.gameBlend * 0.6);
        const emoteScaleY = 1 + (this.kinematics.scaleY - 1) * (1 - this.gameBlend * 0.6);
        const wallScaleX = 1 + (this.inertiaState.squashX - 1) * (1 - this.gameBlend);
        const wallScaleY = 1 + (this.inertiaState.squashY - 1) * (1 - this.gameBlend);

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(emoteScaleX * wallScaleX, emoteScaleY * wallScaleY);

        const effectivePinchScale = 1 + (this.pinchScale - 1) * (1 - this.gameBlend);
        if (Math.abs(effectivePinchScale - 1) > 0.001) {
            const sAlong = effectivePinchScale;
            const sPerp = 1 / Math.sqrt(effectivePinchScale);
            ctx.rotate(this.pinchAngle);
            ctx.scale(sAlong, sPerp);
            ctx.rotate(-this.pinchAngle);
        }

        const spinAngle = this.kinematics.spinAngle * (1 - this.gameBlend);

        this.bodyPainter.draw(ctx, {
            radius: baseRadius,
            yaw,
            pitch,
            roll: totalRoll,
            spinAngle,
            spinAxisAngle: this.kinematics.spinAxisAngle,
            accentColor: rimAccent,
        });

        ctx.save();
        ctx.rotate(totalRoll);

        if (snapshot.emotion === Emotion.SLEEPING) {
            ctx.globalAlpha = 0.65;
        } else if (snapshot.lowBattery) {
            const flicker = 0.62 + Math.sin(performance.now() * 0.012) * 0.14;
            ctx.globalAlpha = flicker;
        } else {
            ctx.globalAlpha = Math.min(1, 0.68 + 0.32 * this.kinematics.vitality);
        }

        this.eyePainter.draw(
            ctx,
            baseRadius,
            displayPose,
            yaw,
            pitch,
            this.kinematics.spinAxisAngle,
            this.blinkAmount,
            spinAngle,
        );
        ctx.restore();

        if (this.gameBlend < 0.3) {
            this.emoteDirector.drawParticles(ctx);
        }

        ctx.restore();

        // 5. Draw HUD overlays when not in active mini-game
        if (!snapshot.activeGame) {
            this.drawHud(ctx, width, height, snapshot);
        }
    }

    private drawHud(
        ctx: CanvasRenderingContext2D,
        width: number,
        _height: number,
        snapshot: EngineSnapshot,
    ): void {
        if (snapshot.lowBattery || snapshot.charging) {
            ctx.font = "12px monospace";
            ctx.textAlign = "right";
            ctx.fillStyle = snapshot.charging ? "#8cff9a" : "#ff5c5c";
            const pct = Math.round(snapshot.battery * 100);
            ctx.fillText(`${snapshot.charging ? "⚡" : ""}${pct}%`, width - 16, 24);
        }

        if (snapshot.wantsToPlay) {
            const pulse = 0.55 + Math.sin(performance.now() * 0.007) * 0.45;
            ctx.save();
            ctx.globalAlpha = pulse;
            ctx.fillStyle = "#ffe047";
            ctx.font = "bold 13px monospace";
            ctx.textAlign = "center";
            ctx.fillText("★ TAP TO PLAY! ★", width / 2, 30);
            ctx.restore();
        }
    }
}
