import type { EngineSnapshot } from "../../core/contracts/EngineSnapshot";
import type { HabitatController, PetRenderer } from "../../core/contracts/PetRenderer";
import { HabitatLayout } from "../../core/habitat/HabitatLayout";
import { HabitatPropPainter } from "../../core/habitat/HabitatPropPainter";
import { HabitatStageRenderer, type StagePassOptions } from "../../core/habitat/HabitatStageRenderer";
import { ISO_STAGE, isoToScreen } from "../../core/habitat/IsoProjection";
import { CYBER_LOFT_THEME, type HabitatThemePalette } from "../../core/contracts/HabitatTheme";
import { OrbActivity } from "./activities/OrbActivityIds";
import { LabyrinthPainter } from "./games/LabyrinthPainter";
import { OrbActivityChoreographer, type ActivityChoreography } from "./render/OrbActivityChoreographer";
import { OrbBodyPainter } from "./render/OrbBodyPainter";
import { OrbEmoteDirector, type OrbKinematics } from "./render/OrbEmoteDirector";
import { OrbEyeController } from "./render/OrbEyeController";
import { OrbEyePainter } from "./render/OrbEyePainter";
import { OrbNavigator3D, type OrientationPose } from "./render/OrbNavigator3D";
import { OrbPinchSpring } from "./render/OrbPinchSpring";
import type { OrbEyePose } from "./render/OrbPoseCatalog";
import { HabitatShellDrawFn } from "../../core/habitat/IsoRoomPainter";

export class OrbBotRenderer implements PetRenderer {
    private readonly stage: HabitatStageRenderer;
    private readonly bodyPainter = new OrbBodyPainter();
    private readonly eyePainter = new OrbEyePainter();
    private readonly eyeController = new OrbEyeController();
    private readonly pinchSpring = new OrbPinchSpring();
    private readonly emoteDirector = new OrbEmoteDirector();
    private readonly activityChoreographer: OrbActivityChoreographer;
    private readonly labyrinthPainter = new LabyrinthPainter();
    private readonly navigator = new OrbNavigator3D();
    private timeOfDayOverride: number | null = null; 

    private obstaclesRegistered = false;

    private kinematics: OrbKinematics = {
        offsetX: 0, offsetY: 0, yawSpin: 0, pitchSpin: 0, spinAngle: 0,
        spinAxisAngle: 0, roll: 0, scaleX: 1, scaleY: 1, vitality: 1, eyeOverride: null,
    };
    private orientation: OrientationPose = { yaw: 0, pitch: 0, bankRoll: 0, hopOffsetY: 0 };
    private activityMotion: ActivityChoreography = {
        bounceY: 0, roll: 0, breathScale: 0, squash: 0, eyeOverride: null, particleToSpawn: null,
    };
    private gameBlend = 0;

    constructor(
        private readonly layout: HabitatLayout,
        propPainter: HabitatPropPainter,
        theme: HabitatThemePalette = CYBER_LOFT_THEME,
        customShellDraw?: HabitatShellDrawFn,
    ) {
        this.activityChoreographer = new OrbActivityChoreographer(this.layout);
        this.stage = new HabitatStageRenderer(propPainter, theme, customShellDraw);
    }

    setTimeOfDay(hour: number | null): void { this.timeOfDayOverride = hour; }

    update(dtSec: number, snapshot: EngineSnapshot, habitat?: HabitatController): void {

        if (!this.obstaclesRegistered && habitat?.setObstacles) {
            habitat.setObstacles(this.layout.getCollisionBoxes());
            this.obstaclesRegistered = true;
        }


        this.stage.update(dtSec, snapshot);
        this.eyeController.handleStimulus(snapshot);
        this.pinchSpring.update(dtSec, snapshot);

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


        const fullRadius = 44 * ISO_STAGE.PET_SCALE * snapshot.habitat.zoom;
        const ball = snapshot.activeGame?.entities.find((e) => e.kind === "ball");

        this.navigator.setContinuousRoll(inGame, ball?.x ?? 0, ball?.y ?? 0);
        this.navigator.setEffectiveRadius(fullRadius + (20 - fullRadius) * this.gameBlend);
        if (inGame) this.navigator.lookAt(0, 0);

        this.orientation = this.navigator.update(
            dtSec,
            snapshot.habitat.vgx,
            snapshot.habitat.vgy,
            ball ? { x: ball.x, y: ball.y } : undefined,
        );

        if (this.activityMotion.particleToSpawn && !inGame) {
            this.emoteDirector.spawnCustomParticle(
                this.activityMotion.particleToSpawn.symbol,
                this.activityMotion.particleToSpawn.color,
            );
        }

        const activeEyeOverride = this.kinematics.eyeOverride ?? this.activityMotion.eyeOverride;
        this.eyeController.update(dtSec, snapshot, this.kinematics.vitality, activeEyeOverride);

        const targetBlend = inGame ? 1 : 0;
        this.gameBlend += (targetBlend - this.gameBlend) * (1 - Math.exp(-dtSec * 8));
    }

    render(ctx: CanvasRenderingContext2D, width: number, height: number, snapshot: EngineSnapshot): void {
        this.stage.clearBackdrop(ctx, width, height);

        const nonGameScale = 1 - this.gameBlend;
        const activePoiId = this.activityChoreographer.getActivePoiId();
        const activeProp = activePoiId ? this.layout.getByKey(activePoiId)?.prop : undefined;

        const fullRadius = 44 * ISO_STAGE.PET_SCALE * snapshot.habitat.zoom;
        const baseRadius = fullRadius + (20 - fullRadius) * this.gameBlend;

        const rawPose = this.eyeController.getPose();
        const displayPose: OrbEyePose = snapshot.lowBattery
            ? { ...rawPose, topLid: Math.min(0.75, rawPose.topLid + 0.14) }
            : rawPose;
        const rimAccent = snapshot.lowBattery ? "#ff4d5a" : displayPose.color;

        const stageOpts: StagePassOptions = {
            width,
            height,
            snapshot,
            activeProp,
            petAccentColor: rimAccent,
            petShadowRadius: baseRadius,
            audioLevel: snapshot.activity.type === OrbActivity.JAMMING ? 0.85 : 0.15,
            isPropDocked: this.activityChoreographer.isDockedAtProp(),
            timeOfDay: this.timeOfDayOverride ?? undefined
        };

        if (!snapshot.activeGame || this.gameBlend < 0.98) {
            this.stage.renderBackdropPass(ctx, stageOpts, nonGameScale);
        }

        if (snapshot.activeGame && this.gameBlend > 0.02) {
            this.labyrinthPainter.draw(ctx, width, height, snapshot.activeGame, this.gameBlend);
        }

        this.renderOrbEntity(ctx, width, height, snapshot, baseRadius, displayPose, rimAccent, nonGameScale);

        if (!snapshot.activeGame) {
            this.stage.renderForegroundPass(ctx, stageOpts);
        }
    }

    private renderOrbEntity(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        snapshot: EngineSnapshot,
        baseRadius: number,
        displayPose: OrbEyePose,
        rimAccent: string,
        nonGameScale: number,
    ): void {
        const hab = snapshot.habitat;
        const { orbScreenX, orbScreenY } = this.projectHabitatCenter(width, height, snapshot);
        const lookWeight =
            snapshot.activity.type === OrbActivity.INVESTIGATING ||
                snapshot.activity.type === OrbActivity.INTERACTING ||
                snapshot.activity.type === OrbActivity.SULKING
                ? 0.15
                : 1;

        const gaze = this.eyeController.getGaze();
        const screenVx = hab.vgx - hab.vgy;
        const screenVy = (hab.vgx + hab.vgy) * 0.5;

        const yaw =
            this.orientation.yaw +
            (gaze.x * 0.65 * lookWeight + screenVx * 0.06) * nonGameScale +
            this.kinematics.yawSpin;
        const pitch =
            this.orientation.pitch +
            (gaze.y * 0.45 * lookWeight + screenVy * 0.06) * nonGameScale +
            this.kinematics.pitchSpin;
        const totalRoll =
            (this.kinematics.roll + this.orientation.bankRoll + this.activityMotion.roll) * nonGameScale;

        const stompWave = Math.sin(this.activityMotion.squash * Math.PI) * 0.12;
        const emoteScaleX = 1 + (this.kinematics.scaleX - 1 + this.activityMotion.breathScale + stompWave) * (1 - this.gameBlend * 0.6);
        const emoteScaleY = 1 + (this.kinematics.scaleY - 1 + this.activityMotion.breathScale * 0.8 - stompWave) * (1 - this.gameBlend * 0.6);
        const wallScaleX = 1 + (hab.squashX - 1) * nonGameScale;
        const wallScaleY = 1 + (hab.squashY - 1) * nonGameScale;

        ctx.save();
        ctx.translate(orbScreenX, orbScreenY);
        ctx.scale(emoteScaleX * wallScaleX, emoteScaleY * wallScaleY);
        this.pinchSpring.applyCanvasTransform(ctx, nonGameScale);

        const spinAngle = this.kinematics.spinAngle * nonGameScale;
        this.bodyPainter.draw(ctx, {
            radius: baseRadius,
            yaw,
            pitch,
            roll: totalRoll,
            spinAngle,
            spinAxisAngle: this.kinematics.spinAxisAngle,
            accentColor: rimAccent,
            navigator: this.navigator,
        });

        ctx.save();
        ctx.rotate(totalRoll);
        ctx.globalAlpha =
            snapshot.activity.type === OrbActivity.SLEEPING
                ? 0.65
                : snapshot.lowBattery
                    ? 0.62 + Math.sin(performance.now() * 0.012) * 0.14
                    : Math.min(1, 0.72 + 0.28 * this.kinematics.vitality);

        this.eyePainter.draw(
            ctx,
            baseRadius,
            displayPose,
            yaw,
            pitch,
            this.kinematics.spinAxisAngle,
            this.eyeController.getBlinkAmount(),
            spinAngle,
            this.navigator,
        );
        ctx.restore();

        if (this.gameBlend < 0.3) {
            this.emoteDirector.drawParticles(ctx);
        }
        ctx.restore();
    }

    private projectHabitatCenter(width: number, height: number, snapshot: EngineSnapshot): { orbScreenX: number; orbScreenY: number } {
        const hab = snapshot.habitat;
        const projected = isoToScreen({ gx: hab.gx, gy: hab.gy, gz: hab.gz }, width, height, hab.cameraX, hab.cameraY, hab.zoom);

        const ball = snapshot.activeGame?.entities.find((e) => e.kind === "ball");
        const gameX = ball ? ball.x : width * 0.5;
        const gameY = ball ? ball.y : height * 0.5;

        const nonGameScale = 1 - this.gameBlend;
        const emoteX = this.kinematics.offsetX * nonGameScale;
        const emoteY = (this.kinematics.offsetY + this.activityMotion.bounceY + this.orientation.hopOffsetY) * nonGameScale;

        return {
            orbScreenX: projected.x + (gameX - projected.x) * this.gameBlend + emoteX,
            orbScreenY: projected.y + (gameY - projected.y) * this.gameBlend + emoteY,
        };
    }
}
