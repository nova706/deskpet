import { CoreActivity, type ActivityId } from "../../contracts/Activity";
import { Emotion } from "../../contracts/Emotion";
import type { StatVector } from "./StatVector";

export type InteractionKind = "GAME" | "PLAY" | "PET" | "TAP";

export class InteractionResistanceModel {
    private tapAnnoyance = 0;
    private petStreak = 0;

    updateTimers(dtMs: number, touchDown: boolean): void {
        if (!touchDown) {
            this.petStreak = 0;
        }
        this.tapAnnoyance = Math.max(0, this.tapAnnoyance - (dtMs / 1000) * 0.45);
    }

    recordPoke(rawStats: StatVector): void {
        this.tapAnnoyance += 0.85;
        if (this.tapAnnoyance > 2.2) {
            const frustration = Math.min(3.5, (this.tapAnnoyance - 2.2) * 1.1);
            rawStats.add("wellbeing", -frustration);
            rawStats.add("social", -frustration * 0.5);
        }
    }

    recordGlassKnock(): void {
        this.tapAnnoyance = Math.max(0, this.tapAnnoyance - 1.5);
    }

    /** Increments pet streak and returns true when threshold (4) triggers PRAISE */
    advancePetStreak(): boolean {
        this.petStreak++;
        if (this.petStreak >= 4) {
            this.petStreak = 0;
            return true;
        }
        return false;
    }

    shouldRefuse(
        kind: InteractionKind,
        activity: ActivityId,
        emotion: Emotion,
        energy: number,
        independence: number,
    ): boolean {
        if (kind === "GAME" && activity === CoreActivity.ASK_TO_PLAY) {
            return false;
        }
        if (activity === CoreActivity.SLEEPING && (kind === "GAME" || kind === "PLAY")) {
            return true;
        }

        let refuseChance = 0;

        if (activity === "TANTRUM") {
            refuseChance = kind === "PET" ? 0.55 : 0.92;
        } else if (activity === "SULKING") {
            refuseChance = kind === "PET" ? 0.35 : 0.72;
        } else if (activity === CoreActivity.SLEEPING && kind === "PET") {
            refuseChance = 0.2;
        } else if (activity === CoreActivity.SLEEPING && kind === "TAP") {
            refuseChance = 0.45;
        }

        switch (emotion) {
            case Emotion.MAD:
                refuseChance = Math.max(refuseChance, kind === "PET" ? 0.65 : 0.88);
                break;
            case Emotion.DESPAIR:
                refuseChance = Math.max(refuseChance, kind === "PET" ? 0.5 : 0.85);
                break;
            case Emotion.HURT:
            case Emotion.DEPRESSED:
                refuseChance = Math.max(refuseChance, kind === "PET" ? 0.3 : 0.65);
                break;
            case Emotion.TIRED:
                refuseChance = Math.max(refuseChance, kind === "PET" ? 0.15 : 0.65);
                break;
            case Emotion.DISAPPOINTED:
            case Emotion.BORED:
                refuseChance = Math.max(refuseChance, kind === "PET" ? 0.1 : 0.28);
                break;
        }

        if (kind === "TAP" && this.tapAnnoyance > 1.8) {
            const spamOdds = Math.min(0.92, (this.tapAnnoyance - 1.8) * 0.28);
            refuseChance = Math.max(refuseChance, spamOdds);
        }

        if (energy < 24 && (kind === "GAME" || kind === "PLAY")) {
            const fatigue = (24 - energy) / 24;
            refuseChance = Math.max(refuseChance, 0.45 + fatigue * 0.45);
        }

        if (refuseChance <= 0) {
            return false;
        }

        const independenceShift = (independence - 0.5) * 0.3;
        const finalOdds = Math.max(0.05, Math.min(0.96, refuseChance + independenceShift));
        return Math.random() < finalOdds;
    }
}
