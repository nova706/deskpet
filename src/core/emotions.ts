export enum EMOTIONS {
    // Under ANGER
    //LET_DOWN,
    //THREATENED,
    //BITTER,
    MAD,
    //AGGRESSIVE,
    //FRUSTRATED,
    //DISTANT,
    //CRITICAL,

    // Under DISGUST
    //DISAPPROVAL,
    DISAPPOINTED,
    //AWFUL,
    //AVOIDANCE,

    // Under SAD
    HURT,
    DEPRESSED,
    //GUILTY,
    DESPAIR,
    //LONELY,
    BORED,

    // Under HAPPY
    //OPTIMISTIC,
    INTIMATE,
    PEACEFUL,
    //POWERFUL,
    CONTENT,
    //PROUD,
    //INTERESTED,
    JOYFUL,

    // Under SURPRISE
    //INTRIGUED,
    //EXCITED,
    //AMAZED,
    //CONFUSED,
    //STARTLED,

    // Under FEAR
    //SCARED,
    //ANXIOUS,
    //INSECURE,
    //WEAK,
    //REJECTED,
    //HUMILIATED

    // Other
    IDLE,
    TIRED
}
export type Emotion = keyof typeof EMOTIONS;
export const ALL_EMOTIONS: Emotion[] = Object.values(EMOTIONS).filter(
    (value): value is Emotion => typeof value === "string",
);

export const LADDER: [Emotion, Emotion][] = [
  // happy cluster
  ['JOYFUL', 'CONTENT'], ['JOYFUL', 'INTIMATE'], ['INTIMATE', 'CONTENT'],
  ['CONTENT', 'PEACEFUL'], ['CONTENT', 'BORED'], ['PEACEFUL', 'BORED'],
  // the slide down
  ['BORED', 'DISAPPOINTED'],
  ['DISAPPOINTED', 'HURT'], ['DISAPPOINTED', 'MAD'],
  ['HURT', 'MAD'],
  ['HURT', 'DEPRESSED'], ['DEPRESSED', 'DESPAIR'],
  // neutral and energy states join the ladder so every emotion is reachable.
  ['CONTENT', 'IDLE'],
  ['IDLE', 'TIRED'],
  ['PEACEFUL', 'TIRED'],
];
