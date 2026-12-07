export type Stats = { wellbeing: number; energy: number; social: number; confidence: number };

export const s = (wellbeing: number, energy: number, social: number, confidence: number): Stats =>
  ({ wellbeing, energy, social, confidence });

export const BASELINE = s(65, 40, 55, 60);
export const STAT_KEYS: (keyof Stats)[] = [
  "wellbeing",
  "energy",
  "social",
  "confidence",
];

/** Passive change per second while the pet is unattended. */
export const DRIFT_PER_SEC: Stats = {
  wellbeing: -0.015,
  energy: -0.01,
  social: -0.025,
  confidence: -0.005,
};

// Low social drives CONTENT → BORED → DISAPPOINTED → HURT (an ignored pet).
// Low confidence with high energy drives MAD (scolded and wound up).
// Low wellbeing and energy drives DEPRESSED → DESPAIR (neglect across the board).
// High wellbeing and social with low energy lands on INTIMATE or PEACEFUL (petted and calm).
