import type { FaceExtra, FacePose } from "../../animation/facePose";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH } from "../../display";
import type { RenderScene } from "../../render/scene";
import { animeExpressionRuntime } from "./engine";
import { buildAnimeExpressionFromPose } from "./expressions";
import type { PersonalityPack, PersonalityRenderProfile } from "../types";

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

function buildEyePrimitive(
    style: typeof animePack.style,
    eye: FacePose["left"],
    x: number,
    y: number,
    expression: ReturnType<typeof buildAnimeExpressionFromPose>,
): (ctx: CanvasRenderingContext2D) => void {
    return (ctx) => {
        const variantScale = expression.eyeVariant === "wide" ? 1.12 : expression.eyeVariant === "sleepy" ? 0.84 : expression.eyeVariant === "alert" ? 1.08 : 1;
        const w = style.eyeWidth * (1 + eye.squash) * variantScale;
        const h = style.eyeHeight * (1 - eye.squash * 0.4) * (expression.eyeVariant === "sleepy" ? 0.82 : 1);
        ctx.save();
        ctx.translate(x, y);

        if (expression.browVariant === "angry") {
            ctx.strokeStyle = style.pupil;
            ctx.lineWidth = 5;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(-w * 0.42, -h * 0.3);
            ctx.lineTo(w * 0.42, -h * 0.18);
            ctx.stroke();
        } else if (eye.brow !== 0 || expression.browVariant === "up" || expression.browVariant === "down") {
            ctx.strokeStyle = style.pupil;
            ctx.lineWidth = 5;
            ctx.lineCap = "round";
            ctx.beginPath();
            const by = -h * 0.62 + (expression.browVariant === "up" ? -12 : expression.browVariant === "down" ? 12 : 0) + eye.brow * -10;
            ctx.moveTo(-w * 0.38, by + (eye.brow < 0 ? 8 : -4));
            ctx.lineTo(w * 0.38, by + (eye.brow < 0 ? -2 : -4));
            ctx.stroke();
        }

        if (eye.crescent > 0.2) {
            ctx.strokeStyle = style.eyeFill;
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            ctx.lineWidth = Math.max(8, Math.min(w, h) * 0.18);
            ctx.beginPath();
            const yy = h * 0.05;
            const spread = w * 0.42;
            const lift = h * 0.18 * eye.crescent;
            ctx.moveTo(-spread, yy);
            ctx.quadraticCurveTo(0, yy - lift, spread, yy);
            ctx.stroke();
            ctx.restore();
            return;
        }

        roundedEllipsePath(ctx, 0, 0, w, h);
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = style.eyeFill;
        ctx.fillStyle = style.background;
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, 0, w * 0.62, h * 0.62, 0, 0, Math.PI * 2);
        ctx.clip();

        const pupilR = Math.min(w, h) * style.pupilRatio * 0.5 * eye.pupilScale * (expression.eyeVariant === "sleepy" ? 0.8 : 1);
        const px = eye.lookX * w * 0.22;
        const py = eye.lookY * h * 0.2;

        ctx.fillStyle = style.pupil;
        ctx.beginPath();
        ctx.arc(px, py, pupilR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = style.highlight;
        ctx.beginPath();
        ctx.arc(px - pupilR * 0.34, py - pupilR * 0.42, pupilR * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px + pupilR * 0.18, py + pupilR * 0.18, pupilR * 0.14, 0, Math.PI * 2);
        ctx.fill();

        const open = Math.max(0, Math.min(1, eye.openness - eye.squint * 0.35));
        const lid = (1 - open) * h * 0.6;
        ctx.fillStyle = style.background;
        ctx.fillRect(-w, -h, w * 2, h * 0.7 + lid);
        const lower = eye.squint * h * 0.28 + (1 - open) * h * 0.12;
        ctx.fillRect(-w, h * 0.45 - lower, w * 2, h);
        ctx.restore();

        ctx.restore();
    };
}

function buildMouthPrimitive(
    style: typeof animePack.style,
    mouth: number,
    x: number,
    y: number,
    expression: ReturnType<typeof buildAnimeExpressionFromPose>,
): (ctx: CanvasRenderingContext2D) => void {
    return (ctx) => {
        if (Math.abs(mouth) < 0.04 && expression.mouthVariant === "neutral") return;
        ctx.save();
        ctx.translate(x, y);
        ctx.strokeStyle = style.mouth;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = expression.mouthVariant === "open" ? 5.5 : 4.5;
        const w = style.mouthWidth * (expression.mouthVariant === "tiny" ? 0.7 : 1);
        ctx.beginPath();
        if (expression.mouthVariant === "frown") {
            ctx.moveTo(-w, 4);
            ctx.quadraticCurveTo(0, -Math.abs(mouth) * 15 - 6, w, 4);
        } else if (expression.mouthVariant === "smile" || mouth > 0) {
            ctx.moveTo(-w, 0);
            ctx.quadraticCurveTo(0, Math.max(0.14, mouth) * 18 + 4, w, 0);
        } else if (expression.mouthVariant === "open") {
            ctx.moveTo(-w, 0);
            ctx.quadraticCurveTo(0, 18, w, 0);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(-w * 0.2, 0);
            ctx.lineTo(w * 0.2, 0);
        } else {
            ctx.moveTo(-w, 4);
            ctx.quadraticCurveTo(0, mouth * 18 - 2, w, 4);
        }
        ctx.stroke();
        ctx.restore();
    };
}

function buildExtraPrimitive(style: typeof animePack.style, extra: FaceExtra): (ctx: CanvasRenderingContext2D) => void {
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

const animeRender: PersonalityRenderProfile = {
    id: "anime",
    buildScene(pose, style): RenderScene {
        const animation = buildAnimeExpressionFromPose(pose);
        const cx = DISPLAY_WIDTH / 2 + pose.jitterX;
        const cy = DISPLAY_HEIGHT * style.eyeY + pose.jitterY;
        const scale = 1 + pose.breath + animation.faceScale;
        const gap = style.eyeGap / 2;
        const lx = -(style.eyeWidth / 2 + gap);
        const rx = style.eyeWidth / 2 + gap;

        const primitives: Array<(ctx: CanvasRenderingContext2D) => void> = [
            (ctx: CanvasRenderingContext2D) => {
                ctx.save();
                ctx.translate(cx, cy);
                ctx.rotate(animation.headTilt);
                ctx.scale(scale, scale);
                buildEyePrimitive(style, pose.left, lx, 0, animation)(ctx);
                buildEyePrimitive(style, pose.right, rx, 0, animation)(ctx);
                buildMouthPrimitive(style, pose.mouth, 0, style.eyeHeight * 0.72, animation)(ctx);
                ctx.restore();
            },
            ...pose.extras.filter((extra) => extra.t >= 0).map((extra) => buildExtraPrimitive(style, extra)),
        ];

        return { background: style.background, primitives };
    },
};

/** Stub pack: same emote ids, different geometry. Art will be filled in later. */
export const animePack: PersonalityPack = {
  id: "anime",
    label: "Anime",
  style: {
      background: "#050505",
      eyeFill: "#f5f5f5",
      pupil: "#17131b",
    highlight: "#ffffff",
      mouth: "#f5f5f5",
      extra: "#ffb8cc",
      iris: "#f5f5f5",
      eyeWidth: 78,
      eyeHeight: 82,
      eyeGap: 28,
      eyeY: 0.46,
      roundness: 0.7,
      pupilRatio: 0.48,
      mouthWidth: 32,
    shape: "anime",
  },
    runtime: animeExpressionRuntime,
    render: animeRender,
  idle: {
    blinkInterval: [1.1, 3.8],
    blinkDuration: [0.08, 0.18],
    saccadeInterval: [0.8, 3.2],
    saccadeAmplitude: [0.22, 0.6],
    breathHz: 0.32,
    breathAmp: 0.014,
  },
  moodEmotes: {
    idle: [{ id: "look", weight: 1 }],
    happy: [
      { id: "happyCrescents", weight: 2 },
      { id: "hearts", weight: 2 },
    ],
    lonely: [{ id: "look", weight: 1 }],
    sleepy: [{ id: "sleepy", weight: 1 }],
    startled: [{ id: "startled", weight: 1 }],
    lowPower: [{ id: "lowBattery", weight: 1 }],
    playful: [{ id: "look", weight: 1 }, { id: "hearts", weight: 1 }],
    annoyed: [{ id: "annoyed", weight: 1 }],
  },
};
