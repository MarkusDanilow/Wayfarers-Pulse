export type HikeGait = 'REST' | 'TRAIL' | 'RUSH';

export const GAIT_ORDER: readonly HikeGait[] = ['REST', 'TRAIL', 'RUSH'];

export const GAIT_EFFORT: Record<HikeGait, number> = {
    REST: 0.56,
    TRAIL: 0.84,
    RUSH: 1.24
};

export function getGaitForEffort(effort: number): HikeGait {
    if (effort <= 0.66) return 'REST';
    if (effort >= 1.06) return 'RUSH';
    return 'TRAIL';
}

export function getOptimalGaitForSlope(slope: number): HikeGait {
    if (slope >= 9 || slope <= -10) return 'REST';
    return 'TRAIL';
}

export interface EffortBand {
    /** Minimum optimal targetEffort (0.30..2.00) */
    min: number;
    /** Maximum optimal targetEffort (0.30..2.00) */
    max: number;
}

export type FlowGuidance = 'PERFECT' | 'EASE_OFF' | 'PUSH_MORE' | 'CRISIS';

export interface FlowZoneInput {
    slope: number;
    effort: number;
    heartRate: number;
    hasBlister: boolean;
    isChilled: boolean;
    isOverheated: boolean;
    offTrackMeters: number;
    /** True while riding an active hilltop Crest-Glide (keeps Flow sweet-spot wide open!). */
    isGliding?: boolean;
}

export interface FlowZoneEvaluation {
    band: EffortBand;
    inSweetSpot: boolean;
    guidance: FlowGuidance;
}

export const FLOW_ZONE_CONSTANTS = {
    chargePerSec: 10,
    decayPerSec: 16,
    graceSeconds: 2.4,
    exitThreshold: 62,
    redlineBlockBpm: 164,
    milestoneMeters: 1000,
    milestoneTp: 15,
    paceBonusMult: 1.05,
    staminaDrainMult: 0.86,
    capWearMult: 0.78,
    blisterRiskMult: 0.75,
    heartRateDiscountBpm: 5
} as const;

/**
 * Returns the natural cadence sweet-spot ("Flow-Zone") for the current terrain gradient:
 * steady short steps on climbs & steep descents, brisk cruising stride on flat trails.
 */
export function getOptimalEffortBand(slope: number): EffortBand {
    if (slope >= 12) return { min: 0.42, max: 0.72 };
    if (slope >= 5) return { min: 0.54, max: 0.86 };
    if (slope > -3) return { min: 0.68, max: 1.00 };
    if (slope > -10) return { min: 0.58, max: 0.90 };
    return { min: 0.40, max: 0.68 };
}

/**
 * Evaluates whether the hiker is currently moving in their natural rhythm ("IM FLOW" / "IN THE ZONE")
 * and gives zero-word directional guidance (PERFECT / EASE_OFF / PUSH_MORE / CRISIS).
 */
export function evaluateFlowZone(input: FlowZoneInput): FlowZoneEvaluation {
    const band = getOptimalEffortBand(input.slope);

    if (input.hasBlister || input.isChilled || input.isOverheated || input.offTrackMeters > 0) {
        return { band, inSweetSpot: false, guidance: 'CRISIS' };
    }

    if (input.isGliding) {
        return { band, inSweetSpot: true, guidance: 'PERFECT' };
    }

    if (input.heartRate >= FLOW_ZONE_CONSTANTS.redlineBlockBpm) {
        return { band, inSweetSpot: false, guidance: 'EASE_OFF' };
    }

    const tol = 0.015;
    if (input.effort > band.max + tol) {
        return { band, inSweetSpot: false, guidance: 'EASE_OFF' };
    }
    if (input.effort < band.min - tol) {
        return { band, inSweetSpot: false, guidance: 'PUSH_MORE' };
    }

    return { band, inSweetSpot: true, guidance: 'PERFECT' };
}
