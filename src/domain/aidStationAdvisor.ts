import { tr } from '../i18n/i18n';

export type AidStationChoice = 'EXPRESS' | 'BROTH' | 'MEDICAL';

export interface AidStationAdvisorInput {
    stamina: number;
    maxStaminaCap: number;
    waterCharges: number;
    maxWaterCharges: number;
    snackCharges: number;
    maxSnackCharges: number;
    plasterCharges: number;
    hasBlister: boolean;
    mentalSlumpMeters: number;
    phoneBattery: number;
    remainingKm?: number;
    remainingTimeSeconds?: number;
    estimatedPaceKmH?: number;
}

export interface AidStationRecommendation {
    choice: AidStationChoice;
    reason: string;
}

/**
 * Pure situational Aid Station (VP) advisor that weighs current stamina, max-cap wear,
 * supplies, active blister/slump, battery, remaining distance, AND cutoff time slack
 * so [SPACE] always executes the genuinely optimal tactical stop.
 */
export function recommendAidStationChoice(input: AidStationAdvisorInput): AidStationRecommendation {
    const missingStamina = Math.max(0, input.maxStaminaCap - input.stamina);
    const missingWater = Math.max(0, input.maxWaterCharges - input.waterCharges);
    const missingSnacks = Math.max(0, input.maxSnackCharges - input.snackCharges);
    const remKm = input.remainingKm ?? 10;

    // Compute realistic time slack (minutes left after walking remainingKm at current/conservative pace)
    let slackMinutes = 999;
    if (input.remainingTimeSeconds !== undefined && input.remainingKm !== undefined) {
        const conservativePace = Math.max(3.6, Math.min(5.2, input.estimatedPaceKmH ?? 4.3));
        const walkSecondsNeeded = (Math.max(0, input.remainingKm) / conservativePace) * 3600;
        slackMinutes = (input.remainingTimeSeconds - walkSecondsNeeded) / 60;
    }

    const canAffordMedical = slackMinutes >= 48 || input.stamina < 24;
    const canAffordBroth = slackMinutes >= 22 || input.stamina < 40;

    // 1. Check whether MEDICAL (+45m) is truly warranted & affordable
    if (canAffordMedical) {
        if (input.hasBlister && input.plasterCharges <= 0) {
            return { choice: 'MEDICAL', reason: tr('BLASE HEILEN!', 'HEAL BLISTER!') };
        }
        if (input.maxStaminaCap <= 64 && remKm >= 5) {
            return { choice: 'MEDICAL', reason: tr('MAX-CAP RETTEN!', 'RESTORE MAX CAP!') };
        }
        if (input.stamina < 30 || (missingStamina >= 46 && input.maxStaminaCap <= 76 && remKm >= 4)) {
            return { choice: 'MEDICAL', reason: tr('TIEF ERSCHÖPFT!', 'DEEP RECOVERY!') };
        }
    }

    // 2. Check whether HOT BROTH (+20m) delivers meaningful value over Express (+12% / +1 Water / +15% Battery)
    const needsBrothStamina = missingStamina >= 22 || input.stamina < 60;
    const needsBrothSupplies =
        input.waterCharges <= 1 ||
        input.snackCharges === 0 ||
        (missingWater + missingSnacks >= 3);
    const needsBrothSlump = input.mentalSlumpMeters > 0;
    const needsBrothBattery = input.phoneBattery < 45;

    if (needsBrothStamina || needsBrothSupplies || needsBrothSlump || needsBrothBattery) {
        if (!canAffordBroth) {
            return { choice: 'EXPRESS', reason: tr('ZEIT KNAPP (0m!)', 'TIGHT CUTOFF!') };
        }
        if (needsBrothSlump) {
            return { choice: 'BROTH', reason: tr('TIEF VERTREIBEN', 'CLEAR SLUMP') };
        }
        if (needsBrothBattery && !needsBrothStamina && !needsBrothSupplies) {
            return { choice: 'BROTH', reason: tr('AKKU LADEN!', 'CHARGE PHONE!') };
        }
        if (needsBrothStamina && needsBrothSupplies) {
            return { choice: 'BROTH', reason: tr('KRAFT & VORRÄTE', 'REFILL & ENERGY') };
        }
        if (needsBrothSupplies) {
            return { choice: 'BROTH', reason: tr('VORRÄTE LEER', 'LOW SUPPLIES') };
        }
        return { choice: 'BROTH', reason: tr('+35% KRAFT TANKEN', 'BOOST STAMINA') };
    }

    // 3. Player is fresh, well-stocked, and has healthy battery -> Express (0m) saves 20m for 3-Star & Speed Bonus!
    return {
        choice: 'EXPRESS',
        reason: tr('TOPFIT · 0M SPAREN', 'FRESH · SAVE 20M')
    };
}
