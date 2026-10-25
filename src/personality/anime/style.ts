import type { FaceExtra, FacePose } from "../../animation/facePose";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH } from "../../display";
import type { RenderScene } from "../../render/scene";
import type { PersonalityPack, PersonalityRenderProfile, PersonalityStyle } from "../types";
import states from "./states.json";
import {
  animeBaseStateFor,
  animeBaseStates,
  animeEmoteStateFor,
  animeEmoteStates,
  animeMoodEmotes,
} from "./engine";

interface AnimeState {
  left_eye: string;
  right_eye: string;
  mouth: string;
  left_brow: string;
  right_brow: string;
}

const pathData = states.parts_map;
const stateMap = states.emotes as Record<string, AnimeState>;
const pathCache = new Map<string, Path2D>();
const pathsById = new Map<string, string>();

for (const group of Object.values(pathData)) {
  for (const [id, data] of Object.entries(group)) pathsById.set(id, data);
}

function pathFor(id: string): Path2D {
  const data = pathsById.get(id);
  if (!data) throw new Error(`Anime state references missing SVG path: ${id}`);

  let path = pathCache.get(data);
  if (!path) {
    path = new Path2D(data);
    pathCache.set(data, path);
  }
  return path;
}

function drawPath(
  ctx: CanvasRenderingContext2D,
  id: string,
  color: string,
  alpha: number,
): void {
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  ctx.fill(pathFor(id));
}

function buildExtraPrimitive(style: PersonalityStyle, extra: FaceExtra): (ctx: CanvasRenderingContext2D) => void {
  return (ctx) => {
    const x = extra.x * DISPLAY_WIDTH;
    const y = extra.y * DISPLAY_HEIGHT - extra.t * 28;
    const alpha = extra.t < 0.15 ? extra.t / 0.15 : extra.t > 1 ? 0 : 1 - (extra.t - 0.15) / 1.25;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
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
        const angle = (i / 8) * Math.PI * 2;
        const radius = i % 2 === 0 ? 14 : 5;
        const px = Math.cos(angle) * radius;
        const py = Math.sin(angle) * radius;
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

function drawFaceState(
  ctx: CanvasRenderingContext2D,
  id: string,
  pose: FacePose,
  style: PersonalityStyle,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha *= alpha;

  const scale = 3.1 * (1 + pose.breath);
  ctx.translate(DISPLAY_WIDTH / 2 + pose.jitterX, DISPLAY_HEIGHT * 0.46 + pose.jitterY);
  ctx.rotate(pose.headTilt ?? 0);
  ctx.scale(scale, scale);
  ctx.translate(-60, -42);

  const state = stateMap[id] ?? stateMap.neutral_blank;
  if (!state) throw new Error("Anime states.json is missing neutral_blank");

  for (const [eye, eyePose, centerX] of [
    [state.left_eye, pose.left, 35],
    [state.right_eye, pose.right, 85],
  ] as const) {
    ctx.save();
    ctx.translate(centerX + eyePose.lookX * 4, 42 + eyePose.lookY * 3);
    ctx.scale(1, Math.max(0.035, eyePose.openness));
    ctx.translate(-centerX, -42);
    drawPath(ctx, eye, style.eyeFill, 1);
    ctx.restore();
  }

  for (const [brow, centerX] of [
    [state.left_brow, 35],
    [state.right_brow, 85],
  ] as const) {
    ctx.save();
    ctx.translate(centerX + pose.left.lookX * 1.2, 24 + pose.left.lookY * 0.8);
    ctx.translate(-centerX, -24);
    drawPath(ctx, brow, style.eyeFill, 1);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(60, 61 + pose.breath * 8);
  ctx.translate(-60, -61);
  drawPath(ctx, state.mouth, style.mouth, 1);
  ctx.restore();

  ctx.restore();
}

const animeRender: PersonalityRenderProfile = {
  id: "anime",
  buildScene(pose, style): RenderScene {
    const from = pose.baseStateFrom ?? pose.baseState ?? "neutral_blank";
    const to = pose.baseState ?? "neutral_blank";
    const progress = Math.max(0, Math.min(1, pose.baseStatePhase ?? 1));
    const emoteOpacity = Math.max(0, Math.min(1, pose.emoteStatePhase ?? 0));
    const primitives: Array<(ctx: CanvasRenderingContext2D) => void> = [
      (ctx) => drawFaceState(ctx, from, pose, style, (from === to ? 1 : 1 - progress) * (1 - emoteOpacity)),
      ...(from === to
        ? []
        : [(ctx: CanvasRenderingContext2D) => drawFaceState(ctx, to, pose, style, progress * (1 - emoteOpacity))]),
      ...(pose.emoteState && emoteOpacity > 0
        ? [(ctx: CanvasRenderingContext2D) => drawFaceState(ctx, pose.emoteState!, pose, style, emoteOpacity)]
        : []),
      ...pose.extras.filter((extra) => extra.t >= 0).map((extra) => buildExtraPrimitive(style, extra)),
    ];
    return { background: style.background, primitives };
  },
};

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
  baseStates: animeBaseStates,
  emoteStates: animeEmoteStates,
  baseStateFor: animeBaseStateFor,
  emoteStateFor: animeEmoteStateFor,
  eventStateEmotes: {
    shake: "dizzy_confused",
    touch: "loving_kiss",
    pwr: "playful_wink",
    boot: "excited",
    chargeStart: "excited",
    lowBattery: "sobbing_miserable",
    gameHit: "squint_laughing",
    gameStart: "playful_gasp",
  },
  needDropEmotes: [
    { need: "play", threshold: 0.14, state: "playful_gasp", mood: "annoyed" },
  ],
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
    ...animeMoodEmotes,
  },
};
