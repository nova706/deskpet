import { Emotion } from "../../../core/contracts/Emotion";
import type { EngineSnapshot } from "../../../core/contracts/EngineSnapshot";
import { Trigger } from "../../../core/contracts/Trigger";
import { OrbActivity } from "../activities/OrbActivityIds";
import { OrbPoseCatalog, type OrbEmoteType, type OrbEyePose } from "./OrbPoseCatalog";

export class OrbEyeController {
    private readonly catalog = new OrbPoseCatalog();
    private currentPose: OrbEyePose = this.catalog.resolveEmotionPose(Emotion.CONTENT, 0);

    private smoothGaze = { x: 0, y: 0 };
    private gazeSnapTimer = 0;
    private blinkTimer = 2.5;
    private blinkAmount = 0;

    getPose(): OrbEyePose {
        return this.currentPose;
    }

    getGaze(): { readonly x: number; readonly y: number } {
        return this.smoothGaze;
    }

    getBlinkAmount(): number {
        return this.blinkAmount;
    }

    handleStimulus(snapshot: EngineSnapshot): void {
        if (snapshot.firedTrigger === Trigger.GLASS_KNOCK) {
            this.gazeSnapTimer = 0.65;
            if (snapshot.activity.type !== OrbActivity.SLEEPING && !snapshot.activeGame) {
                this.blinkAmount = 1;
            }
        } else if (
            snapshot.firedTrigger === Trigger.NUDGE &&
            snapshot.triggerPayload?.dirX !== undefined
        ) {
            this.gazeSnapTimer = 0.45;
            if (snapshot.activity.type !== OrbActivity.SLEEPING && !snapshot.activeGame) {
                this.blinkAmount = 1;
            }
        }
    }

    update(
        dtSec: number,
        snapshot: EngineSnapshot,
        vitality: number,
        eyeOverride: OrbEmoteType | null,
    ): void {
        this.gazeSnapTimer = Math.max(0, this.gazeSnapTimer - dtSec);

        const isSleeping = snapshot.activity.type === OrbActivity.SLEEPING;
        const targetPose = eyeOverride
            ? this.catalog.getEmotePose(eyeOverride)
            : this.catalog.resolveEmotionPose(snapshot.emotion, dtSec);
        const blendRate = eyeOverride ? 16 : 5.0;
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
            !eyeOverride &&
            !snapshot.activeGame
        ) {
            this.blinkAmount = 1;
            this.blinkTimer = (2.4 + Math.random() * 3.5) / vitality;
        }

        this.blinkAmount = Math.max(0, this.blinkAmount - dtSec * (6.5 + 3.0 * vitality));
    }
}
