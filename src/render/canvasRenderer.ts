import type { EyePose, FaceExtra, FacePose } from "../animation/facePose";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH } from "../display";
import type { PersonalityPack } from "../personality/types";
import type { PersonalityStyle } from "../personality/types";
import type { FaceRenderer } from "./faceRenderer";

export class CanvasFaceRenderer implements FaceRenderer {
  constructor(private readonly ctx: CanvasRenderingContext2D) {}

  draw(pose: FacePose, personality: PersonalityPack): void {
    const c = this.ctx;
    const s = personality.style;
    c.save();
    c.fillStyle = s.background;
    c.fillRect(0, 0, DISPLAY_WIDTH, DISPLAY_HEIGHT);

    const cx = DISPLAY_WIDTH / 2 + pose.jitterX;
    const cy = DISPLAY_HEIGHT * s.eyeY + pose.jitterY;
    const scale = 1 + pose.breath;

    c.translate(cx, cy);
    c.scale(scale, scale);

    const gap = s.eyeGap / 2;
    const lx = -(s.eyeWidth / 2 + gap);
    const rx = s.eyeWidth / 2 + gap;

    drawEye(c, s, pose.left, lx, 0, personality.style.shape);
    drawEye(c, s, pose.right, rx, 0, personality.style.shape);
    drawMouth(c, s, pose.mouth, 0, s.eyeHeight * 0.72);
    c.restore();

    for (const extra of pose.extras) {
      if (extra.t < 0) continue;
      drawExtra(c, s, extra);
    }
  }
}

function drawEye(
  c: CanvasRenderingContext2D,
  s: PersonalityStyle,
  eye: EyePose,
  x: number,
  y: number,
  shape: PersonalityStyle["shape"],
): void {
  const w = s.eyeWidth * (1 + eye.squash);
  const h = s.eyeHeight * (1 - eye.squash * 0.4);
  c.save();
  c.translate(x, y);

  if (eye.brow !== 0) {
    c.strokeStyle = s.pupil;
    c.lineWidth = 6;
    c.lineCap = "round";
    c.beginPath();
    const by = -h * 0.62 + eye.brow * -10;
    c.moveTo(-w * 0.38, by + (eye.brow < 0 ? 8 : -4));
    c.lineTo(w * 0.38, by + (eye.brow < 0 ? -2 : -4));
    c.stroke();
  }

  if (eye.crescent > 0.2) {
    drawCrescent(c, s, w, h, eye.crescent, shape);
    c.restore();
    return;
  }

  roundedEllipsePath(c, 0, 0, w, h);
  c.fillStyle = s.eyeFill;
  c.fill();

  c.save();
  roundedEllipsePath(c, 0, 0, w, h);
  c.clip();

  const pupilR = Math.min(w, h) * s.pupilRatio * 0.5 * eye.pupilScale;
  const px = eye.lookX * w * 0.22;
  const py = eye.lookY * h * 0.2;

  if (shape === "anime" && s.iris) {
    c.fillStyle = s.iris;
    c.beginPath();
    c.ellipse(px, py, pupilR * 1.55, pupilR * 1.7, 0, 0, Math.PI * 2);
    c.fill();
  }

  c.fillStyle = s.pupil;
  c.beginPath();
  c.arc(px, py, pupilR, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = s.highlight;
  c.beginPath();
  c.arc(px - pupilR * 0.35, py - pupilR * 0.4, pupilR * (shape === "anime" ? 0.38 : 0.22), 0, Math.PI * 2);
  c.fill();
  if (shape === "anime") {
    c.beginPath();
    c.arc(px + pupilR * 0.28, py + pupilR * 0.3, pupilR * 0.14, 0, Math.PI * 2);
    c.fill();
  }

  const open = Math.max(0, Math.min(1, eye.openness - eye.squint * 0.35));
  const lid = (1 - open) * h * 0.55;
  c.fillStyle = s.background;
  // Upper lid
  c.fillRect(-w, -h, w * 2, h * 0.5 + lid);
  // Lower lid
  const lower = eye.squint * h * 0.28 + (1 - open) * h * 0.12;
  c.fillRect(-w, h * 0.5 - lower, w * 2, h);
  c.restore();

  c.restore();
}

function drawCrescent(
  c: CanvasRenderingContext2D,
  s: PersonalityStyle,
  w: number,
  h: number,
  amount: number,
  shape: PersonalityStyle["shape"],
): void {
  c.strokeStyle = s.eyeFill;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.lineWidth = Math.max(10, Math.min(w, h) * 0.18);
  c.beginPath();
  const y = h * 0.05;
  const spread = w * 0.42;
  const lift = h * (shape === "anime" ? 0.18 : 0.22) * amount;
  c.moveTo(-spread, y);
  c.quadraticCurveTo(0, y - lift, spread, y);
  c.stroke();
}

function drawMouth(
  c: CanvasRenderingContext2D,
  s: PersonalityStyle,
  mouth: number,
  x: number,
  y: number,
): void {
  if (Math.abs(mouth) < 0.04) return;
  c.save();
  c.translate(x, y);
  c.strokeStyle = s.mouth;
  c.lineCap = "round";
  c.lineWidth = 5;
  const w = s.mouthWidth;
  c.beginPath();
  if (mouth > 0) {
    c.moveTo(-w, 0);
    c.quadraticCurveTo(0, mouth * 16, w, 0);
  } else {
    c.moveTo(-w, 4);
    c.quadraticCurveTo(0, mouth * 18, w, 4);
  }
  c.stroke();
  c.restore();
}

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

function drawExtra(
  c: CanvasRenderingContext2D,
  s: PersonalityStyle,
  extra: FaceExtra,
): void {
  const x = extra.x * DISPLAY_WIDTH;
  const y = extra.y * DISPLAY_HEIGHT - extra.t * 28;
  const a = extra.t < 0.15 ? extra.t / 0.15 : extra.t > 1 ? 0 : 1 - (extra.t - 0.15) / 1.25;
  c.save();
  c.globalAlpha = Math.max(0, a);
  c.translate(x, y);
  c.scale(extra.scale, extra.scale);
  if (extra.kind === "heart") drawHeart(c, s.extra);
  else if (extra.kind === "spark") drawSpark(c, "#ffe08a");
  else if (extra.kind === "zzz") drawZzz(c, s.eyeFill);
  else drawBolt(c, "#8cff9a");
  c.restore();
}

function drawHeart(c: CanvasRenderingContext2D, color: string): void {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, 8);
  c.bezierCurveTo(-14, -2, -12, -16, 0, -8);
  c.bezierCurveTo(12, -16, 14, -2, 0, 8);
  c.fill();
}

function drawSpark(c: CanvasRenderingContext2D, color: string): void {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? 14 : 5;
    const x = Math.cos(ang) * r;
    const y = Math.sin(ang) * r;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
  c.fill();
}

function drawZzz(c: CanvasRenderingContext2D, color: string): void {
  c.fillStyle = color;
  c.font = "700 22px ui-rounded, system-ui, sans-serif";
  c.fillText("z", 0, 0);
}

function drawBolt(c: CanvasRenderingContext2D, color: string): void {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(4, -12);
  c.lineTo(-6, 2);
  c.lineTo(1, 2);
  c.lineTo(-4, 14);
  c.lineTo(8, -2);
  c.lineTo(1, -2);
  c.closePath();
  c.fill();
}
