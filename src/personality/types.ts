import type { FacePose } from "../animation/facePose";
import type { GameState } from "../core/gameMachine";
import type { Emotion } from "../core/emotions";
import type { PetEventKind } from "../core/events";
import type { Trigger } from "../core/triggers";
import type { RenderScene } from "../render/scene";

export interface PersonalityStyle {
  background: string;
  eyeFill: string;
  pupil: string;
  highlight: string;
  mouth: string;
  extra: string;
  iris?: string;
  eyeWidth: number;
  eyeHeight: number;
  eyeGap: number;
  eyeY: number;
  roundness: number;
  pupilRatio: number;
  mouthWidth: number;
  shape: "mochi" | "anime";
}

export interface PersonalityRenderProfile {
    id: string;
    buildScene: (pose: FacePose, style: PersonalityStyle) => RenderScene;
}

export interface IdleRanges {
  blinkInterval: [number, number];
  blinkDuration: [number, number];
  saccadeInterval: [number, number];
  saccadeAmplitude: [number, number];
  breathHz: number;
  breathAmp: number;
}

export interface EmoteWeight {
  id: string;
  weight: number;
}

export interface PersonalityStateOption {
  id: string;
  label: string;
}

export interface PersonalityRuntime<TState = unknown> {
  createInitialState: () => TState;
  resolve: (pose: FacePose, state?: GameState) => TState;
}

export interface PersonalityPack {
  id: string;
  label: string;
  style: PersonalityStyle;
  render: PersonalityRenderProfile;
  runtime?: PersonalityRuntime;
  baseStates?: PersonalityStateOption[];
  emoteStates?: PersonalityStateOption[];
  emotionStateFor?: (emotion: Emotion) => string;
  emoteStateFor?: (emote: string) => string | undefined;
  triggerEmotes?: Partial<Record<Trigger, string>>;
  eventStateEmotes?: Partial<Record<PetEventKind, string>>;
  idle: IdleRanges;
  emotionEmotes: Record<Emotion, EmoteWeight[]>;
}
