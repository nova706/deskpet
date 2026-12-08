import { Emotion } from "../../../core/contracts/Emotion";

export type OrbEmoteType =
    | "SURPRISED"
    | "DIZZY"
    | "LOVE_SQUINT"
    | "HAPPY_POP"
    | "FLINCH"
    | "GROGGY_WAKE"
    | "DEFEATED"
    | "BRACE";

export interface OrbEyePose {
    leftWidth: number;
    leftHeight: number;
    rightWidth: number;
    rightHeight: number;
    topLid: number;
    bottomLid: number;
    leftLidAngle: number;
    rightLidAngle: number;
    color: string;
}

export class OrbPoseCatalog {
    private activeEmotion: Emotion = Emotion.CONTENT;
    private variantIndex = 0;
    private variantTimer = 3.0;

    private readonly emotionVariants: Record<Emotion, OrbEyePose[]> = {
        [Emotion.JOYFUL]: [
            {
                leftWidth: 34, leftHeight: 40, rightWidth: 34, rightHeight: 40,
                topLid: 0, bottomLid: 0.52, leftLidAngle: 0, rightLidAngle: 0, color: "#ffe047",
            },
            {
                leftWidth: 34, leftHeight: 42, rightWidth: 34, rightHeight: 42,
                topLid: 0, bottomLid: 0.25, leftLidAngle: 0, rightLidAngle: 0, color: "#ffe047",
            },
        ],
        [Emotion.INTIMATE]: [
            {
                leftWidth: 34, leftHeight: 34, rightWidth: 34, rightHeight: 34,
                topLid: 0.08, bottomLid: 0.26, leftLidAngle: -0.06, rightLidAngle: -0.06, color: "#ff5ca8",
            },
            {
                leftWidth: 36, leftHeight: 36, rightWidth: 36, rightHeight: 36,
                topLid: 0.04, bottomLid: 0.42, leftLidAngle: -0.08, rightLidAngle: -0.08, color: "#ff5ca8",
            },
        ],
        [Emotion.PEACEFUL]: [
            {
                leftWidth: 32, leftHeight: 34, rightWidth: 32, rightHeight: 34,
                topLid: 0.24, bottomLid: 0.08, leftLidAngle: 0, rightLidAngle: 0, color: "#52f7b8",
            },
            {
                leftWidth: 32, leftHeight: 32, rightWidth: 32, rightHeight: 32,
                topLid: 0.34, bottomLid: 0.12, leftLidAngle: 0, rightLidAngle: 0, color: "#52f7b8",
            },
        ],
        [Emotion.CONTENT]: [
            {
                leftWidth: 30, leftHeight: 40, rightWidth: 30, rightHeight: 40,
                topLid: 0, bottomLid: 0, leftLidAngle: 0, rightLidAngle: 0, color: "#4ce6ff",
            },
            {
                leftWidth: 32, leftHeight: 38, rightWidth: 32, rightHeight: 38,
                topLid: 0.08, bottomLid: 0.12, leftLidAngle: 0, rightLidAngle: 0, color: "#4ce6ff",
            },
        ],
        [Emotion.IDLE]: [
            {
                leftWidth: 28, leftHeight: 35, rightWidth: 28, rightHeight: 35,
                topLid: 0.06, bottomLid: 0, leftLidAngle: 0, rightLidAngle: 0, color: "#88c4ff",
            },
            {
                leftWidth: 29, leftHeight: 32, rightWidth: 29, rightHeight: 32,
                topLid: 0.18, bottomLid: 0, leftLidAngle: 0, rightLidAngle: 0, color: "#88c4ff",
            },
        ],
        [Emotion.TIRED]: [
            {
                leftWidth: 32, leftHeight: 26, rightWidth: 32, rightHeight: 26,
                topLid: 0.58, bottomLid: 0, leftLidAngle: 0, rightLidAngle: 0, color: "#9b7eff",
            },
            {
                leftWidth: 32, leftHeight: 24, rightWidth: 32, rightHeight: 24,
                topLid: 0.78, bottomLid: 0.06, leftLidAngle: 0, rightLidAngle: 0, color: "#9b7eff",
            },
        ],
        [Emotion.SLEEPING]: [
            {
                leftWidth: 32, leftHeight: 16, rightWidth: 32, rightHeight: 16,
                topLid: 0.48, bottomLid: 0.42, leftLidAngle: 0, rightLidAngle: 0, color: "#7b68ee",
            },
            {
                leftWidth: 30, leftHeight: 14, rightWidth: 30, rightHeight: 14,
                topLid: 0.52, bottomLid: 0.42, leftLidAngle: 0, rightLidAngle: 0, color: "#6a5acd",
            },
        ],
        [Emotion.BORED]: [
            {
                leftWidth: 30, leftHeight: 32, rightWidth: 30, rightHeight: 32,
                topLid: 0.44, bottomLid: 0, leftLidAngle: 0.08, rightLidAngle: -0.16, color: "#d4a359",
            },
            {
                leftWidth: 30, leftHeight: 32, rightWidth: 30, rightHeight: 32,
                topLid: 0.44, bottomLid: 0, leftLidAngle: -0.16, rightLidAngle: 0.08, color: "#d4a359",
            },
            {
                leftWidth: 32, leftHeight: 28, rightWidth: 32, rightHeight: 28,
                topLid: 0.54, bottomLid: 0, leftLidAngle: 0, rightLidAngle: 0, color: "#d4a359",
            },
        ],
        [Emotion.DISAPPOINTED]: [
            {
                leftWidth: 32, leftHeight: 28, rightWidth: 32, rightHeight: 28,
                topLid: 0.36, bottomLid: 0, leftLidAngle: -0.22, rightLidAngle: -0.22, color: "#ff9248",
            },
            {
                leftWidth: 32, leftHeight: 26, rightWidth: 32, rightHeight: 26,
                topLid: 0.46, bottomLid: 0, leftLidAngle: -0.16, rightLidAngle: -0.16, color: "#ff9248",
            },
        ],
        [Emotion.HURT]: [
            {
                leftWidth: 26, leftHeight: 38, rightWidth: 26, rightHeight: 38,
                topLid: 0.26, bottomLid: 0.1, leftLidAngle: -0.4, rightLidAngle: -0.4, color: "#4d94ff",
            },
        ],
        [Emotion.DEPRESSED]: [
            {
                leftWidth: 28, leftHeight: 26, rightWidth: 28, rightHeight: 26,
                topLid: 0.54, bottomLid: 0, leftLidAngle: -0.36, rightLidAngle: -0.36, color: "#4b62d1",
            },
            {
                leftWidth: 28, leftHeight: 24, rightWidth: 28, rightHeight: 24,
                topLid: 0.64, bottomLid: 0, leftLidAngle: -0.3, rightLidAngle: -0.3, color: "#4b62d1",
            },
        ],
        [Emotion.DESPAIR]: [
            {
                leftWidth: 20, leftHeight: 32, rightWidth: 20, rightHeight: 32,
                topLid: 0.45, bottomLid: 0, leftLidAngle: -0.48, rightLidAngle: -0.48, color: "#7652b8",
            },
        ],
        [Emotion.MAD]: [
            {
                leftWidth: 32, leftHeight: 34, rightWidth: 32, rightHeight: 34,
                topLid: 0.34, bottomLid: 0, leftLidAngle: 0.42, rightLidAngle: 0.42, color: "#ff3b4e",
            },
            {
                leftWidth: 34, leftHeight: 30, rightWidth: 34, rightHeight: 30,
                topLid: 0.44, bottomLid: 0.08, leftLidAngle: 0.48, rightLidAngle: 0.48, color: "#ff3b4e",
            },
        ],
    };

    private readonly emotePoses: Record<OrbEmoteType, OrbEyePose> = {
        SURPRISED: {
            leftWidth: 38, leftHeight: 44, rightWidth: 38, rightHeight: 44,
            topLid: 0, bottomLid: 0, leftLidAngle: 0, rightLidAngle: 0, color: "#d6fbff",
        },
        DIZZY: {
            leftWidth: 36, leftHeight: 20, rightWidth: 22, rightHeight: 38,
            topLid: 0.15, bottomLid: 0.15, leftLidAngle: -0.25, rightLidAngle: 0.25, color: "#ff9248",
        },
        LOVE_SQUINT: {
            leftWidth: 36, leftHeight: 36, rightWidth: 36, rightHeight: 36,
            topLid: 0, bottomLid: 0.56, leftLidAngle: -0.05, rightLidAngle: -0.05, color: "#ff5ca8",
        },
        HAPPY_POP: {
            leftWidth: 38, leftHeight: 42, rightWidth: 38, rightHeight: 42,
            topLid: 0, bottomLid: 0.55, leftLidAngle: 0, rightLidAngle: 0, color: "#ffe047",
        },
        FLINCH: {
            leftWidth: 34, leftHeight: 16, rightWidth: 34, rightHeight: 16,
            topLid: 0.35, bottomLid: 0.35, leftLidAngle: 0.28, rightLidAngle: 0.28, color: "#ff3b4e",
        },
        GROGGY_WAKE: {
            leftWidth: 32, leftHeight: 28, rightWidth: 32, rightHeight: 24,
            topLid: 0.56, bottomLid: 0.1, leftLidAngle: -0.1, rightLidAngle: 0.12, color: "#9b7eff",
        },
        DEFEATED: {
            leftWidth: 30, leftHeight: 26, rightWidth: 30, rightHeight: 26,
            topLid: 0.48, bottomLid: 0.08, leftLidAngle: -0.34, rightLidAngle: -0.34, color: "#5c8aff",
        },
        BRACE: {
            leftWidth: 36, leftHeight: 24, rightWidth: 36, rightHeight: 24,
            topLid: 0.25, bottomLid: 0.25, leftLidAngle: 0.22, rightLidAngle: 0.22, color: "#ffe047",
        },
    };

    resolveEmotionPose(emotion: Emotion, dtSec: number): OrbEyePose {
        const variants = this.emotionVariants[emotion];

        if (emotion !== this.activeEmotion) {
            this.activeEmotion = emotion;
            this.variantIndex = 0;
            this.variantTimer = 2.5 + Math.random() * 2.0;
        } else if (variants.length > 1) {
            this.variantTimer -= dtSec;
            if (this.variantTimer <= 0) {
                this.variantIndex = (this.variantIndex + 1) % variants.length;
                this.variantTimer = 2.4 + Math.random() * 2.4;
            }
        }

        return { ...variants[this.variantIndex % variants.length] };
    }

    getEmotePose(emote: OrbEmoteType): OrbEyePose {
        return { ...this.emotePoses[emote] };
    }

    lerp(current: OrbEyePose, target: OrbEyePose, t: number): OrbEyePose {
        const mix = (a: number, b: number) => a + (b - a) * t;
        return {
            leftWidth: mix(current.leftWidth, target.leftWidth),
            leftHeight: mix(current.leftHeight, target.leftHeight),
            rightWidth: mix(current.rightWidth, target.rightWidth),
            rightHeight: mix(current.rightHeight, target.rightHeight),
            topLid: mix(current.topLid, target.topLid),
            bottomLid: mix(current.bottomLid, target.bottomLid),
            leftLidAngle: mix(current.leftLidAngle, target.leftLidAngle),
            rightLidAngle: mix(current.rightLidAngle, target.rightLidAngle),
            color: this.lerpHexColor(current.color, target.color, t),
        };
    }

    private lerpHexColor(hexA: string, hexB: string, t: number): string {
        const a = parseInt(hexA.slice(1), 16);
        const b = parseInt(hexB.slice(1), 16);

        const rA = (a >> 16) & 255;
        const gA = (a >> 8) & 255;
        const bA = a & 255;

        const rB = (b >> 16) & 255;
        const gB = (b >> 8) & 255;
        const bB = b & 255;

        const r = Math.round(rA + (rB - rA) * t);
        const g = Math.round(gA + (gB - gA) * t);
        const bl = Math.round(bA + (bB - bA) * t);

        return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
    }
}
