import type { EngineSnapshot } from "../../../contracts/EngineSnapshot";
import type { HabitatProp } from "../../../contracts/HabitatProp";
import type { ExteriorScenePainter, HabitatEnvironmentMode, HabitatThemePalette } from "../../../contracts/HabitatTheme";
import type { HabitatController } from "../../../contracts/PetRenderer";
import { BasePetRenderer } from "../../../scene/BasePetRenderer";
import { HabitatLayout } from "../../../scene/HabitatLayout";
import { HabitatPropPainter } from "../../../scene/HabitatPropPainter";
import type { HabitatShellDrawFn } from "../../../scene/HabitatStageRenderer";
import { ISO_STAGE, isoToScreen } from "../../../scene/IsoProjection";
import { OrbActivity } from "./activities/OrbActivityIds";
import { LabyrinthPainter } from "./games/LabyrinthPainter";
import { OrbActivityChoreographer, type ActivityChoreography } from "./render/OrbActivityChoreographer";
import { OrbBodyPainter } from "./render/OrbBodyPainter";
import { OrbEmoteDirector, type OrbKinematics } from "./render/OrbEmoteDirector";
import { OrbEyeController } from "./render/OrbEyeController";
import { OrbEyePainter } from "./render/OrbEyePainter";
import { OrbLocomotion, type OrientationPose } from "./render/OrbLocomotion";
import { OrbPinchSpring } from "./render/OrbPinchSpring";
import type { OrbEyePose } from "./render/OrbPoseCatalog";

export class OrbBotRenderer extends BasePetRenderer {
    private readonly bodyPainter = new OrbBodyPainter();
    private readonly eyePainter = new OrbEyePainter();
    private readonly eyeController = new OrbEyeController();
    private readonly pinchSpring = new OrbPinchSpring();
    private readonly emoteDirector = new OrbEmoteDirector();
    private readonly activityChoreographer: OrbActivityChoreographer;
    private readonly labyrinthPainter = new LabyrinthPainter();
    private readonly navigator = new OrbLocomotion();

    private kinematics: OrbKinematics = {
        offsetX: 0, offsetY: 0, yawSpin: 0, pitchSpin: 0, spinAngle: 0,
        spinAxisAngle: 0, roll: 0, scaleX: 1, scaleY: 1, vitality: 1, eyeOverride: null,
    };
    private orientation: OrientationPose = { yaw: 0, pitch: 0, bankRoll: 0, hopOffsetY: 0 };
    private activityMotion: ActivityChoreography = {
        bounceY: 0, roll: 0, breathScale: 0, squash: 0, eyeOverride: null, particleToSpawn: null,
    };
    private gameBlend = 0;
    private smoothLookWeight = 1;

    constructor(
        layout: HabitatLayout,
        propPainter: HabitatPropPainter,
        theme: HabitatThemePalette,
        environmentMode: HabitatEnvironmentMode,
        exteriorPainter: ExteriorScenePainter<CanvasRenderingContext2D>,
        customShellDraw?: HabitatShellDrawFn,
    ) {
        super(layout, propPainter, theme, environmentMode, exteriorPainter, customShellDraw);
        this.activityChoreographer = new OrbActivityChoreographer(layout);
    }

    protected getBackdropAlpha(snapshot: EngineSnapshot): number {
        return snapshot.activeGame && this.gameBlend >= 0.98 ? 0 : 1 - this.gameBlend;
    }

    protected getActiveProp(): HabitatProp | undefined {
        const activePoiId = this.activityChoreographer.getActivePoiId();
        return activePoiId ? this.layout.getByKey(activePoiId)?.prop : undefined;
    }

    protected isPetDocked(): boolean {
        return this.activityChoreographer.isDockedAtProp();
    }

    protected getStageAudioLevel(snapshot: EngineSnapshot): number {
        return snapshot.activity.type === OrbActivity.JAMMING ? 0.85 : 0.15;
    }

    protected getPetAccentColor(snapshot: EngineSnapshot): string {
        return snapshot.lowBattery ? "#ff4d5a" : this.getDisplayPose(snapshot).color;
    }

    protected getPetShadowRadius(snapshot: EngineSnapshot): number {
        return this.computeBaseRadius(snapshot);
    }

    protected onUpdatePet(dtSec: number, snapshot: EngineSnapshot, habitat: HabitatController): void {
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

        const fullRadius = ISO_STAGE.TILE_HALF_W * snapshot.habitat.zoom;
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

        const targetLookWeight =
            snapshot.activity.type === OrbActivity.INVESTIGATING ||
                snapshot.activity.type === OrbActivity.INTERACTING ||
                snapshot.activity.type === OrbActivity.SULKING
                ? 0.15
                : 1;
        this.smoothLookWeight += (targetLookWeight - this.smoothLookWeight) * (1 - Math.exp(-dtSec * 7));
    }

    protected onRenderPetAndOverlays(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        snapshot: EngineSnapshot,
    ): void {
        if (snapshot.activeGame && this.gameBlend > 0.02) {
            this.labyrinthPainter.draw(ctx, width, height, snapshot.activeGame, this.gameBlend);
        }

        const nonGameScale = 1 - this.gameBlend;
        const baseRadius = this.computeBaseRadius(snapshot);
        const displayPose = this.getDisplayPose(snapshot);
        const rimAccent = this.getPetAccentColor(snapshot);

        this.renderOrbEntity(ctx, width, height, snapshot, baseRadius, displayPose, rimAccent, nonGameScale);
    }

    private getDisplayPose(snapshot: EngineSnapshot): OrbEyePose {
        const rawPose = this.eyeController.getPose();
        return snapshot.lowBattery
            ? { ...rawPose, topLid: Math.min(0.75, rawPose.topLid + 0.14) }
            : rawPose;
    }

    private computeBaseRadius(snapshot: EngineSnapshot): number {
        const fullRadius = ISO_STAGE.TILE_HALF_W * snapshot.habitat.zoom;
        return fullRadius + (20 - fullRadius) * this.gameBlend;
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
        const lookWeight = this.smoothLookWeight;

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
        const projected = isoToScreen({ x: hab.gx, y: hab.gy, z: hab.gz }, width, height, hab.cameraX, hab.cameraY, hab.zoom);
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
