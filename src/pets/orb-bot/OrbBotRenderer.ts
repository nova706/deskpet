import { Emotion } from "../../core/contracts/Emotion";
import type { EngineSnapshot } from "../../core/contracts/EngineSnapshot";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH } from "../../core/contracts/HardwareHAL";
import type { HabitatController, PetRenderer } from "../../core/contracts/PetRenderer";
import { Trigger } from "../../core/contracts/Trigger";
import { HABITAT_STAGE, HabitatLayout, projectEnclosurePoint } from "../../core/habitat/HabitatLayout";
import { OrbActivity } from "./activities/OrbActivityIds";
import { LabyrinthPainter } from "./games/LabyrinthPainter";
import { HabitatAtmospherePainter } from "../../core/habitat/HabitatAtmospherePainter";
import { HabitatEnclosurePainter } from "../../core/habitat/HabitatEnclosurePainter";
import { HabitatPropPainter } from "../../core/habitat/HabitatPropPainter";
import {
    OrbActivityChoreographer,
    type ActivityChoreography,
} from "./render/OrbActivityChoreographer";
import { OrbBodyPainter } from "./render/OrbBodyPainter";
import { OrbEmoteDirector, type OrbKinematics } from "./render/OrbEmoteDirector";
import { OrbEyePainter } from "./render/OrbEyePainter";
import { OrbNavigator3D, type OrientationPose } from "./render/OrbNavigator3D";
import { OrbPoseCatalog, type OrbEyePose } from "./render/OrbPoseCatalog";
import { CYBER_LOFT_THEME, HabitatThemePalette } from "../../core/contracts/HabitatTheme";

export class OrbBotRenderer implements PetRenderer {
    private readonly catalog = new OrbPoseCatalog();
    private readonly bodyPainter = new OrbBodyPainter();
    private readonly eyePainter = new OrbEyePainter();
    private readonly emoteDirector = new OrbEmoteDirector();
    private readonly activityChoreographer: OrbActivityChoreographer;
    private readonly enclosurePainter: HabitatEnclosurePainter;
    private readonly labyrinthPainter = new LabyrinthPainter();
    private readonly navigator = new OrbNavigator3D();
    private readonly atmospherePainter = new HabitatAtmospherePainter(); 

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

    private orientation: OrientationPose = {
        yaw: 0,
        pitch: 0,
        bankRoll: 0,
        hopOffsetY: 0,
    };

    private activityMotion: ActivityChoreography = {
        bounceY: 0,
        roll: 0,
        breathScale: 0,
        squash: 0,
        eyeOverride: null,
        particleToSpawn: null,
    };

    private smoothGaze = { x: 0, y: 0 };
    private gazeSnapTimer = 0;
    private blinkTimer = 2.5;
    private blinkAmount = 0;

    private pinchScale = 1;
    private pinchVelocity = 0;
    private pinchAngle = 0;

    private gameBlend = 0;

    private renderWidth = DISPLAY_WIDTH;
    private renderHeight = DISPLAY_HEIGHT;

    constructor(
        private readonly layout: HabitatLayout,
        private readonly propPainter: HabitatPropPainter,
        private readonly theme: HabitatThemePalette = CYBER_LOFT_THEME,
    ) {
        this.activityChoreographer = new OrbActivityChoreographer(this.layout);
        this.enclosurePainter = new HabitatEnclosurePainter(this.layout, this.theme);
    }

    update(dtSec: number, snapshot: EngineSnapshot, habitat?: HabitatController): void {
        this.enclosurePainter.update(dtSec);
        this.atmospherePainter.update(dtSec);
        this.propPainter.update(dtSec);

        if (snapshot.firedTrigger === Trigger.GLASS_KNOCK) {
            const rx = (snapshot.touch.x / DISPLAY_WIDTH) * this.renderWidth;
            const ry = (snapshot.touch.y / DISPLAY_HEIGHT) * this.renderHeight;
            this.enclosurePainter.spawnTapRipple(rx, ry, true);
            this.gazeSnapTimer = 0.65;
            if (snapshot.activity.type !== OrbActivity.SLEEPING && !snapshot.activeGame) {
                this.blinkAmount = 1;
            }
        } else if (
            snapshot.firedTrigger === Trigger.NUDGE &&
            snapshot.triggerPayload?.dirX !== undefined
        ) {
            const rx = (snapshot.touch.x / DISPLAY_WIDTH) * this.renderWidth;
            const ry = (snapshot.touch.y / DISPLAY_HEIGHT) * this.renderHeight;
            this.enclosurePainter.spawnTapRipple(rx, ry, false);
            this.gazeSnapTimer = 0.45;
            if (snapshot.activity.type !== OrbActivity.SLEEPING && !snapshot.activeGame) {
                this.blinkAmount = 1;
            }
        }

        this.gazeSnapTimer = Math.max(0, this.gazeSnapTimer - dtSec);

        this.updatePinchSpring(dtSec, snapshot);

        const inGame = snapshot.activeGame !== null;
        this.kinematics = this.emoteDirector.update(
            dtSec,
            snapshot,
            snapshot.habitat.isBracing && !inGame,
            this.navigator,
        );

        this.activityMotion = this.activityChoreographer.update(
            dtSec,
            snapshot,
            this.kinematics.vitality,
            this.navigator,
            habitat,
        );

        const fullRadius =
            Math.min(DISPLAY_WIDTH, DISPLAY_HEIGHT) * HABITAT_STAGE.ORB_BASE_RADIUS_RATIO;
        const ball = snapshot.activeGame?.entities.find((e) => e.kind === "ball");

        this.navigator.setContinuousRoll(inGame, ball?.x ?? 0, ball?.y ?? 0);
        this.navigator.setEffectiveRadius(
            fullRadius * snapshot.habitat.depthScale + (20 - fullRadius) * this.gameBlend,
        );

        if (inGame) {
            this.navigator.lookAt(0, 0);
        }

        this.orientation = this.navigator.update(
            dtSec,
            snapshot.habitat.vx,
            snapshot.habitat.vy,
            ball ? { x: ball.x, y: ball.y } : undefined,
        );

        if (this.activityMotion.particleToSpawn && !inGame) {
            this.emoteDirector.spawnCustomParticle(
                this.activityMotion.particleToSpawn.symbol,
                this.activityMotion.particleToSpawn.color,
            );
        }

        this.updateEyesAndGaze(dtSec, snapshot);

        const targetBlend = inGame ? 1 : 0;
        this.gameBlend += (targetBlend - this.gameBlend) * (1 - Math.exp(-dtSec * 8));
    }

    render(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        snapshot: EngineSnapshot,
    ): void {
        this.renderWidth = width;
        this.renderHeight = height;

        ctx.fillStyle = this.theme.backdropFill;
        ctx.fillRect(0, 0, width, height);

        const hab = snapshot.habitat;
        const nonGameScale = 1 - this.gameBlend;
        const activePoiId = this.activityChoreographer.getActivePoiId();

        const { orbScreenX, orbScreenY } = this.projectHabitatCenter(width, height, snapshot);
        const fullRadius =
            Math.min(width, height) * HABITAT_STAGE.ORB_BASE_RADIUS_RATIO * hab.depthScale;
        const baseRadius = fullRadius + (20 - fullRadius) * this.gameBlend;

        const displayPose: OrbEyePose = snapshot.lowBattery
            ? { ...this.currentPose, topLid: Math.min(0.75, this.currentPose.topLid + 0.14) }
            : this.currentPose;
        const rimAccent = snapshot.lowBattery ? "#ff4d5a" : displayPose.color;

        const propRenderCtx = {
            width,
            height,
            cameraX: hab.cameraX,
            activePoiId,
            activity: snapshot.activity.type,
            isCharging: snapshot.charging,
            audioLevel: snapshot.activity.type === OrbActivity.JAMMING ? 0.85 : 0.15,
            audioBands: snapshot.audioBands,
        };

        if (!snapshot.activeGame || this.gameBlend < 0.98) {
            ctx.save();
            ctx.globalAlpha = nonGameScale;
            this.enclosurePainter.drawBackdrop(
                ctx,
                width,
                height,
                hab.cameraX,
                orbScreenX,
                orbScreenY,
                baseRadius,
                hab.z,
                hab.depthScale,
                rimAccent,
                activePoiId,
                snapshot.activity.type,
            );
            this.atmospherePainter.drawCeilingFixturesAndCables(ctx, width, height, hab.cameraX);
            this.atmospherePainter.drawFloorBounceLights(
                ctx,
                width,
                height,
                hab.cameraX,
                { x: hab.x, y: hab.y, z: hab.z },
                rimAccent,
                this.propPainter.collectLightSources(propRenderCtx),
            );
            this.propPainter.drawBackdropProps(ctx, propRenderCtx);
            this.atmospherePainter.drawDustMotes(
                ctx,
                width,
                height,
                hab.cameraX,
                hab.z,
                false,
                rimAccent,
            );
            ctx.restore();
        }

        if (snapshot.activeGame && this.gameBlend > 0.02) {
            this.labyrinthPainter.draw(ctx, width, height, snapshot.activeGame, this.gameBlend);
        }

        const activityLookWeight =
            snapshot.activity.type === OrbActivity.INVESTIGATING ||
                snapshot.activity.type === OrbActivity.SULKING
                ? 0.25
                : 1;

        const yaw =
            this.orientation.yaw +
            (this.smoothGaze.x * 0.65 * activityLookWeight + hab.vx * 0.08) * nonGameScale +
            this.kinematics.yawSpin;
        const pitch =
            this.orientation.pitch +
            (this.smoothGaze.y * 0.45 * activityLookWeight + hab.vy * 0.08) * nonGameScale +
            this.kinematics.pitchSpin;

        const totalRoll =
            (this.kinematics.roll + this.orientation.bankRoll + this.activityMotion.roll) *
            nonGameScale;

        const stompWave = Math.sin(this.activityMotion.squash * Math.PI) * 0.12;
        const emoteScaleX =
            1 +
            (this.kinematics.scaleX - 1 + this.activityMotion.breathScale + stompWave) *
            (1 - this.gameBlend * 0.6);
        const emoteScaleY =
            1 +
            (this.kinematics.scaleY - 1 + this.activityMotion.breathScale * 0.8 - stompWave) *
            (1 - this.gameBlend * 0.6);
        const wallScaleX = 1 + (hab.squashX - 1) * nonGameScale;
        const wallScaleY = 1 + (hab.squashY - 1) * nonGameScale;

        ctx.save();
        ctx.translate(orbScreenX, orbScreenY);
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

        if (snapshot.activity.type === OrbActivity.SLEEPING) {
            ctx.globalAlpha = 0.65;
        } else if (snapshot.lowBattery) {
            ctx.globalAlpha = 0.62 + Math.sin(performance.now() * 0.012) * 0.14;
        } else {
            const depthDim = 1 - hab.depthFog * 0.22 * nonGameScale;
            ctx.globalAlpha = Math.min(1, (0.68 + 0.32 * this.kinematics.vitality) * depthDim);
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
            this.propPainter.drawActiveOverlays(ctx, propRenderCtx);
            this.atmospherePainter.drawDustMotes(
                ctx,
                width,
                height,
                hab.cameraX,
                hab.z,
                true,
                rimAccent,
            );

            this.enclosurePainter.drawForegroundGlass(
                ctx,
                width,
                height,
                orbScreenX,
                orbScreenY,
                hab.z,
                rimAccent,
            );
            this.drawHud(ctx, width, height, snapshot);
        }
    }

    private projectHabitatCenter(
        width: number,
        height: number,
        snapshot: EngineSnapshot,
    ): { orbScreenX: number; orbScreenY: number } {
        const hab = snapshot.habitat;
        const projected = projectEnclosurePoint(
            { x: hab.x, y: hab.y, z: hab.z },
            width,
            height,
            hab.cameraX,
        );

        const ball = snapshot.activeGame?.entities.find((e) => e.kind === "ball");
        const gameX = ball ? ball.x : width * 0.5;
        const gameY = ball ? ball.y : height * 0.5;

        const nonGameScale = 1 - this.gameBlend;
        const emoteX = this.kinematics.offsetX * nonGameScale;
        const emoteY =
            (this.kinematics.offsetY +
                this.activityMotion.bounceY +
                this.orientation.hopOffsetY) *
            nonGameScale;

        return {
            orbScreenX: projected.x + (gameX - projected.x) * this.gameBlend + emoteX,
            orbScreenY: projected.y + (gameY - projected.y) * this.gameBlend + emoteY,
        };
    }

    private updatePinchSpring(dtSec: number, snapshot: EngineSnapshot): void {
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
        const subSteps = Math.max(1, Math.ceil(dtSec / 0.016));
        const h = Math.min(dtSec, 0.05) / subSteps;

        for (let i = 0; i < subSteps; i++) {
            const accel =
                pinchStiffness * (pinchTarget - this.pinchScale) - pinchDamping * this.pinchVelocity;
            this.pinchVelocity += accel * h;
            this.pinchScale = Math.max(0.4, Math.min(1.8, this.pinchScale + this.pinchVelocity * h));
        }

        if (
            !snapshot.pinch.active &&
            Math.abs(this.pinchScale - 1) < 0.001 &&
            Math.abs(this.pinchVelocity) < 0.01
        ) {
            this.pinchScale = 1;
            this.pinchVelocity = 0;
        }
    }

    private updateEyesAndGaze(dtSec: number, snapshot: EngineSnapshot): void {
        const vitality = this.kinematics.vitality;
        const isSleeping = snapshot.activity.type === OrbActivity.SLEEPING;
        const activeEyeOverride = this.kinematics.eyeOverride ?? this.activityMotion.eyeOverride;
        const targetPose = activeEyeOverride
            ? this.catalog.getEmotePose(activeEyeOverride)
            : this.catalog.resolveEmotionPose(snapshot.emotion, dtSec);
        const blendRate = activeEyeOverride ? 16 : 5.0;
        const blendAlpha = 1 - Math.exp(-dtSec * blendRate);

        this.currentPose = this.catalog.lerp(this.currentPose, targetPose, blendAlpha);

        const targetGazeX = isSleeping ? 0 : snapshot.gaze.x;
        const targetGazeY = isSleeping ? 0 : snapshot.gaze.y;
        const gazeRate = this.gazeSnapTimer > 0 ? 22 : 4.0 + 4.5 * vitality;
        const gazeAlpha = 1 - Math.exp(-dtSec * gazeRate);

        this.smoothGaze.x += (targetGazeX - this.smoothGaze.x) * gazeAlpha;
        this.smoothGaze.y += (targetGazeY - this.smoothGaze.y) * gazeAlpha;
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
