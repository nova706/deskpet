import { Activity } from "../../core/contracts/Activity";
import { Emotion } from "../../core/contracts/Emotion";
import type { EngineSnapshot } from "../../core/contracts/EngineSnapshot";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH } from "../../core/contracts/HardwareHAL";
import type { PetRenderer } from "../../core/contracts/PetRenderer";
import { Trigger } from "../../core/contracts/Trigger";
import { LabyrinthPainter } from "./games/LabyrinthPainter";
import {
    OrbActivityChoreographer,
    type ActivityChoreography,
} from "./render/OrbActivityChoreographer";
import { OrbBodyPainter } from "./render/OrbBodyPainter";
import { OrbEmoteDirector, type OrbKinematics } from "./render/OrbEmoteDirector";
import { OrbEyePainter } from "./render/OrbEyePainter";
import { OrbInertiaPhysics, type InertiaState } from "./render/OrbInertiaPhysics";
import { OrbNavigator3D, SpatialPose } from "./render/OrbNavigator3D";
import { OrbPoseCatalog, type OrbEyePose } from "./render/OrbPoseCatalog";

export class OrbBotRenderer implements PetRenderer {
    private readonly catalog = new OrbPoseCatalog();
    private readonly bodyPainter = new OrbBodyPainter();
    private readonly eyePainter = new OrbEyePainter();
    private readonly emoteDirector = new OrbEmoteDirector();
    private readonly activityChoreographer = new OrbActivityChoreographer();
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
        vitality: 1,
        eyeOverride: null,
    };

    private readonly navigator = new OrbNavigator3D();
    private spatialPose: SpatialPose = {
        x: 0,
        y: 0,
        z: 0,
        depthScale: 1,
        yaw: 0,
        pitch: 0,
        hopOffsetY: 0,
        bankRoll: 0
    };

    private activityMotion: ActivityChoreography = {
        bounceY: 0,
        roll: 0,
        breathScale: 0,
        squash: 0,
        eyeOverride: null,
        particleToSpawn: null,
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

    private pinchScale = 1;
    private pinchVelocity = 0;
    private pinchAngle = 0;

    private gameBlend = 0;
    private wasInGame = false;

    update(dtSec: number, snapshot: EngineSnapshot): void {
        if (snapshot.firedTrigger === Trigger.CRASH) {
            this.inertia.applyCrashImpulse(snapshot.triggerPayload);
        } else if (snapshot.firedTrigger === Trigger.NUDGE && snapshot.triggerPayload?.dirX !== undefined) {
            this.gazeSnapTimer = 0.45;
            if (snapshot.activity.type !== Activity.SLEEPING && !snapshot.activeGame) {
                this.blinkAmount = 1;
            }
        }
        this.gazeSnapTimer = Math.max(0, this.gazeSnapTimer - dtSec);

        // Spring-damped directional pinch squish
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

        // 3D spring-mass inertia physics
        const fullRadius = Math.min(DISPLAY_WIDTH, DISPLAY_HEIGHT) * 0.4;
        const maxTravelX = DISPLAY_WIDTH / 2 - fullRadius * 0.82;
        const maxTravelY = DISPLAY_HEIGHT / 2 - fullRadius * 0.82;
        this.inertiaState = this.inertia.update(dtSec, snapshot.imu, maxTravelX, maxTravelY);

        // Emote kinematics & Activity choreography (both drive OrbNavigator3D)
        this.kinematics = this.emoteDirector.update(
            dtSec,
            snapshot,
            this.inertiaState.isBracing && !snapshot.activeGame,
            this.navigator,
        );
        this.activityMotion = this.activityChoreographer.update(
            dtSec,
            snapshot,
            this.kinematics.vitality,
            this.navigator,
        );

        // Mini-game spatial navigation: drive OrbNavigator3D directly from ball coordinates
        const inGame = snapshot.activeGame !== null;
        this.navigator.setContinuousRoll(inGame);
        this.navigator.setEffectiveRadius(
            fullRadius * this.spatialPose.depthScale + (20 - fullRadius) * this.gameBlend,
        );

        if (snapshot.activeGame) {
            const ball = snapshot.activeGame.entities.find((e) => e.kind === "ball");
            if (ball) {
                this.navigator.moveTo(
                    ball.x - DISPLAY_WIDTH / 2,
                    ball.y - DISPLAY_HEIGHT / 2,
                    0,
                    "DIRECT",
                    28,
                );
                this.navigator.lookAt(0, 0);
            }
        } else if (this.wasInGame) {
            this.navigator.returnHome(false);
        }
        this.wasInGame = inGame;

        // Single 3D spatial & rolling update for activities, idle gaze, and mini-games
        this.spatialPose = this.navigator.update(dtSec);

        if (this.activityMotion.particleToSpawn && !snapshot.activeGame) {
            this.emoteDirector.spawnCustomParticle(
                this.activityMotion.particleToSpawn.symbol,
                this.activityMotion.particleToSpawn.color,
            );
        }

        const vitality = this.kinematics.vitality;
        const isSleeping = snapshot.activity.type === Activity.SLEEPING;

        // Layer eye pose: Short-lived emote -> Active activity pose -> Base stat emotion
        const activeEyeOverride = this.kinematics.eyeOverride ?? this.activityMotion.eyeOverride;
        const targetPose = activeEyeOverride
            ? this.catalog.getEmotePose(activeEyeOverride)
            : this.catalog.resolveEmotionPose(snapshot.emotion, dtSec);

        const blendRate = activeEyeOverride ? 16 : 5.0;
        const blendAlpha = 1 - Math.exp(-dtSec * blendRate);
        this.currentPose = this.catalog.lerp(this.currentPose, targetPose, blendAlpha);

        // Smooth user-input gaze (touch / IMU tilt)
        const targetGazeX = isSleeping ? 0 : snapshot.gaze.x;
        const targetGazeY = isSleeping ? 0 : snapshot.gaze.y;

        const gazeRate = this.gazeSnapTimer > 0 ? 22 : 4.0 + 4.5 * vitality;
        const gazeAlpha = 1 - Math.exp(-dtSec * gazeRate);
        this.smoothGaze.x += (targetGazeX - this.smoothGaze.x) * gazeAlpha;
        this.smoothGaze.y += (targetGazeY - this.smoothGaze.y) * gazeAlpha;

        // Natural blinking
        this.blinkTimer -= dtSec * (0.6 + 0.4 * vitality);
        if (
            this.blinkTimer <= 0 &&
            !isSleeping &&
            !activeEyeOverride &&
            !snapshot.activeGame
        ) {
            this.blinkAmount = 1;
            this.blinkTimer = (2.4 + Math.random() * 3.5) / vitality;
        }
        this.blinkAmount = Math.max(0, this.blinkAmount - dtSec * (6.5 + 3.0 * vitality));

        // Mini-game radius & arena blend
        const targetBlend = snapshot.activeGame ? 1 : 0;
        this.gameBlend += (targetBlend - this.gameBlend) * (1 - Math.exp(-dtSec * 8));
    }

    render(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        snapshot: EngineSnapshot,
    ): void {
        ctx.fillStyle = "#06070a";
        ctx.fillRect(0, 0, width, height);

        if (snapshot.activeGame && this.gameBlend > 0.02) {
            this.labyrinthPainter.draw(ctx, width, height, snapshot.activeGame, this.gameBlend);
        }

        const combinedDepthScale = Math.max(
            0.32,
            this.inertiaState.depthScale * this.spatialPose.depthScale,
        );

        const nonGameScale = 1 - this.gameBlend;
        const cx =
            width / 2 +
            this.spatialPose.x +
            (this.kinematics.offsetX + this.inertiaState.offsetX) * nonGameScale;
        const cy =
            height / 2 +
            this.spatialPose.y +
            (this.kinematics.offsetY +
                this.inertiaState.offsetY +
                this.activityMotion.bounceY +
                this.spatialPose.hopOffsetY) *
            nonGameScale;

        const fullRadius = Math.min(width, height) * 0.4 * combinedDepthScale;
        const baseRadius = fullRadius + (20 - fullRadius) * this.gameBlend;

        const activityLookWeight =
            snapshot.activity.type === Activity.INVESTIGATING ||
                snapshot.activity.type === Activity.SULKING
                ? 0.25
                : 1;

        const yaw =
            this.spatialPose.yaw +
            (this.smoothGaze.x * 0.65 * activityLookWeight + this.inertiaState.offsetX * 0.004) *
            nonGameScale +
            this.kinematics.yawSpin;
        const pitch =
            this.spatialPose.pitch +
            (this.smoothGaze.y * 0.45 * activityLookWeight + this.inertiaState.offsetY * 0.004) *
            nonGameScale +
            this.kinematics.pitchSpin;

        const totalRoll =
            (this.kinematics.roll + this.inertiaState.tiltRoll + this.activityMotion.roll) *
            nonGameScale;

        const displayPose: OrbEyePose = snapshot.lowBattery
            ? { ...this.currentPose, topLid: Math.min(0.75, this.currentPose.topLid + 0.14) }
            : this.currentPose;

        const rimAccent = snapshot.lowBattery ? "#ff4d5a" : displayPose.color;

        const stompWave = Math.sin(this.activityMotion.squash * Math.PI) * 0.12;
        const emoteScaleX =
            1 +
            (this.kinematics.scaleX - 1 + this.activityMotion.breathScale + stompWave) *
            (1 - this.gameBlend * 0.6);
        const emoteScaleY =
            1 +
            (this.kinematics.scaleY - 1 + this.activityMotion.breathScale * 0.8 - stompWave) *
            (1 - this.gameBlend * 0.6);
        const wallScaleX = 1 + (this.inertiaState.squashX - 1) * nonGameScale;
        const wallScaleY = 1 + (this.inertiaState.squashY - 1) * nonGameScale;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(emoteScaleX * wallScaleX, emoteScaleY * wallScaleY);

        const effectivePinchScale = 1 + (this.pinchScale - 1) * nonGameScale;
        if (Math.abs(effectivePinchScale - 1) > 0.001) {
            const sAlong = effectivePinchScale;
            const sPerp = 1 / Math.sqrt(effectivePinchScale);
            ctx.rotate(this.pinchAngle);
            ctx.scale(sAlong, sPerp);
            ctx.rotate(-this.pinchAngle);
        }

        const spinAngle = this.kinematics.spinAngle * nonGameScale;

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

        if (snapshot.activity.type === Activity.SLEEPING) {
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
            this.navigator,
        );
        ctx.restore();

        if (this.gameBlend < 0.3) {
            this.emoteDirector.drawParticles(ctx);
        }

        ctx.restore();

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
            ctx.fillText(`${snapshot.charging ? "⚡" : ""}${pct} %`, width - 16, 24);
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
