import { CoreActivity } from "../../../core/contracts/Activity";

export const OrbActivity = {
    ...CoreActivity,
    JAMMING: "JAMMING",
    TANTRUM: "TANTRUM",
    SULKING: "SULKING",
    ZOOMIES: "ZOOMIES",
} as const;
