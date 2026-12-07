import type { FaceExtra, FacePose } from "../../animation/facePose";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH } from "../../display";
import type { RenderScene } from "../../render/scene";
import type { PersonalityPack, PersonalityRenderProfile, PersonalityStyle } from "../types";

function roundedEllipsePath(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
): void {
    c.beginPath();
    c.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
}

function drawCrescent(c: CanvasRenderingContext2D, s: PersonalityStyle, w: number, h: number, amount: number): void {
    c.strokeStyle = s.eyeFill;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.lineWidth = Math.max(10, Math.min(w, h) * 0.18);
    c.beginPath();
    const y = h * 0.05;
    const spread = w * 0.42;
    const lift = h * 0.22 * amount;
    c.moveTo(-spread, y);
    c.quadraticCurveTo(0, y - lift, spread, y);
    c.stroke();
}

function buildEyePrimitive(style: PersonalityStyle, eye: FacePose["left"], x: number, y: number): (ctx: CanvasRenderingContext2D) => void {
    return (ctx) => {
        const w = style.eyeWidth * (1 + eye.squash);
        const h = style.eyeHeight * (1 - eye.squash * 0.4);
        ctx.save();
        ctx.translate(x, y);

        if (eye.brow !== 0) {
            ctx.strokeStyle = style.pupil;
            ctx.lineWidth = 6;
            ctx.lineCap = "round";
            ctx.beginPath();
            const by = -h * 0.62 + eye.brow * -10;
            ctx.moveTo(-w * 0.38, by + (eye.brow < 0 ? 8 : -4));
            ctx.lineTo(w * 0.38, by + (eye.brow < 0 ? -2 : -4));
            ctx.stroke();
        }

        if (eye.crescent > 0.2) {
            drawCrescent(ctx, style, w, h, eye.crescent);
            ctx.restore();
            return;
        }

        roundedEllipsePath(ctx, 0, 0, w, h);
        ctx.fillStyle = style.eyeFill;
        ctx.fill();

        ctx.save();
        roundedEllipsePath(ctx, 0, 0, w, h);
        ctx.clip();

        const pupilR = Math.min(w, h) * style.pupilRatio * 0.5 * eye.pupilScale;
        const px = eye.lookX * w * 0.22;
        const py = eye.lookY * h * 0.2;

        ctx.fillStyle = style.pupil;
        ctx.beginPath();
        ctx.arc(px, py, pupilR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = style.highlight;
        ctx.beginPath();
        ctx.arc(px - pupilR * 0.35, py - pupilR * 0.4, pupilR * 0.22, 0, Math.PI * 2);
        ctx.fill();

        const open = Math.max(0, Math.min(1, eye.openness - eye.squint * 0.35));
        const lid = (1 - open) * h * 0.55;
        ctx.fillStyle = style.background;
        ctx.fillRect(-w, -h, w * 2, h * 0.5 + lid);
        const lower = eye.squint * h * 0.28 + (1 - open) * h * 0.12;
        ctx.fillRect(-w, h * 0.5 - lower, w * 2, h);
        ctx.restore();

        ctx.restore();
    };
}

function buildMouthPrimitive(style: PersonalityStyle, mouth: number, x: number, y: number): (ctx: CanvasRenderingContext2D) => void {
    return (ctx) => {
        if (Math.abs(mouth) < 0.04) return;
        ctx.save();
        ctx.translate(x, y);
        ctx.strokeStyle = style.mouth;
        ctx.lineCap = "round";
        ctx.lineWidth = 5;
        const w = style.mouthWidth;
        ctx.beginPath();
        if (mouth > 0) {
            ctx.moveTo(-w, 0);
            ctx.quadraticCurveTo(0, mouth * 16, w, 0);
        } else {
            ctx.moveTo(-w, 4);
            ctx.quadraticCurveTo(0, mouth * 18, w, 4);
        }
        ctx.stroke();
        ctx.restore();
    };
}

function buildExtraPrimitive(style: PersonalityStyle, extra: FaceExtra): (ctx: CanvasRenderingContext2D) => void {
    return (ctx) => {
        const x = extra.x * DISPLAY_WIDTH;
        const y = extra.y * DISPLAY_HEIGHT - extra.t * 28;
        const a = extra.t < 0.15 ? extra.t / 0.15 : extra.t > 1 ? 0 : 1 - (extra.t - 0.15) / 1.25;
        ctx.save();
        ctx.globalAlpha = Math.max(0, a);
        ctx.translate(x, y);
        ctx.scale(extra.scale, extra.scale);

        if (extra.kind === "heart") {
            ctx.fillStyle = style.extra;
            ctx.beginPath();
            ctx.moveTo(0, 8);
            ctx.bezierCurveTo(-14, -2, -12, -16, 0, -8);
            ctx.bezierCurveTo(12, -16, 14, -2, 0, 8);
            ctx.fill();
        } else if (extra.kind === "spark") {
            ctx.fillStyle = "#ffe08a";
            ctx.beginPath();
            for (let i = 0; i < 8; i++) {
                const ang = (i / 8) * Math.PI * 2;
                const r = i % 2 === 0 ? 14 : 5;
                const px = Math.cos(ang) * r;
                const py = Math.sin(ang) * r;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
        } else if (extra.kind === "zzz") {
            ctx.fillStyle = style.eyeFill;
            ctx.font = "700 22px ui-rounded, system-ui, sans-serif";
            ctx.fillText("z", 0, 0);
        } else {
            ctx.fillStyle = "#8cff9a";
            ctx.beginPath();
            ctx.moveTo(4, -12);
            ctx.lineTo(-6, 2);
            ctx.lineTo(1, 2);
            ctx.lineTo(-4, 14);
            ctx.lineTo(8, -2);
            ctx.lineTo(1, -2);
            ctx.closePath();
            ctx.fill();
        }

        ctx.restore();
    };
}

const dasaiRender: PersonalityRenderProfile = {
    id: "dasai",
    buildScene(pose, style): RenderScene {
        const cx = DISPLAY_WIDTH / 2 + pose.jitterX;
        const cy = DISPLAY_HEIGHT * style.eyeY + pose.jitterY;
        const scale = 1 + pose.breath;
        const gap = style.eyeGap / 2;
        const lx = -(style.eyeWidth / 2 + gap);
        const rx = style.eyeWidth / 2 + gap;

        const primitives: Array<(ctx: CanvasRenderingContext2D) => void> = [
            (ctx: CanvasRenderingContext2D) => {
                ctx.save();
                ctx.translate(cx, cy);
                ctx.scale(scale, scale);
                ctx.translate(0, 0);
                buildEyePrimitive(style, pose.left, lx, 0)(ctx);
                buildEyePrimitive(style, pose.right, rx, 0)(ctx);
                buildMouthPrimitive(style, pose.mouth, 0, style.eyeHeight * 0.72)(ctx);
                ctx.restore();
            },
            ...pose.extras.filter((extra) => extra.t >= 0).map((extra) => buildExtraPrimitive(style, extra)),
        ];

        return { background: style.background, primitives };
    },
};

/** Tweak these numbers while iterating the Mochi-like face in the browser. */
export const dasaiPack: PersonalityPack = {
  id: "dasai",
  label: "Dasai",
  triggerEmotes: {
    FEED: "charged",
    PLAY: "happyCrescents",
    PET: "hearts",
    PRAISE: "happyCrescents",
    SCOLD: "annoyed",
    GIFT: "charged",
    WIN_GAME: "happyCrescents",
    LOSE_GAME: "annoyed",
    LOUD_NOISE: "startled",
    SHAKE: "startled",
    NUDGE: "look",
    NAP: "sleepy",
    IGNORE_TICK: "sleepy",
  },
  style: {
    background: "#211a17",
    eyeFill: "#f4f1ea",
    pupil: "#14110f",
    highlight: "#ffffff",
    mouth: "#14110f",
    extra: "#ff8fab",
    eyeWidth: 118,
    eyeHeight: 128,
    eyeGap: 28,
    eyeY: 0.46,
    roundness: 0.92,
    pupilRatio: 0.42,
    mouthWidth: 36,
    shape: "mochi",
  },
    render: dasaiRender,
  idle: {
    blinkInterval: [0.85, 4.2],
    blinkDuration: [0.09, 0.22],
    saccadeInterval: [0.7, 3.6],
    saccadeAmplitude: [0.18, 0.55],
    breathHz: 0.28,
    breathAmp: 0.018,
  },
  emotionEmotes: {
    JOYFUL: [
      { id: "happyCrescents", weight: 3 },
      { id: "hearts", weight: 1 },
    ],
    INTIMATE: [{ id: "hearts", weight: 3 }, { id: "happyCrescents", weight: 1 }],
    PEACEFUL: [{ id: "sleepy", weight: 2 }, { id: "look", weight: 1 }],
    CONTENT: [{ id: "look", weight: 1 }],
    BORED: [{ id: "look", weight: 2 }, { id: "sleepy", weight: 1 }],
    DISAPPOINTED: [{ id: "annoyed", weight: 1 }, { id: "look", weight: 1 }],
    HURT: [{ id: "sleepy", weight: 1 }, { id: "look", weight: 1 }],
    DEPRESSED: [{ id: "sleepy", weight: 2 }],
    DESPAIR: [{ id: "lowBattery", weight: 1 }],
    MAD: [{ id: "annoyed", weight: 1 }],
    IDLE: [{ id: "look", weight: 1 }],
    TIRED: [{ id: "sleepy", weight: 3 }],
  },
};
