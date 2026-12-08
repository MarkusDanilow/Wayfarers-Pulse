/**
 * Spatial deconfliction registry guaranteeing that trail events, landmarks, benches,
 * aid stations, forks, and interactive hikers NEVER overlap along the route.
 */
export type ReservedZoneKind = 'START' | 'FINISH' | 'VP' | 'SIGNATURE' | 'FORK' | 'COMPANION';

export interface ReservedZone {
    readonly worldX: number;
    readonly radius: number;
    readonly kind: ReservedZoneKind;
}

/**
 * Returns true when `worldX` stays strictly outside every reserved zone's clearance radius
 * (plus any optional `extraRadius` buffer for the candidate entity itself).
 */
export function isWorldXClear(
    worldX: number,
    zones: readonly ReservedZone[],
    extraRadius = 0
): boolean {
    for (const z of zones) {
        if (Math.abs(worldX - z.worldX) < z.radius + extraRadius) {
            return false;
        }
    }
    return true;
}

/**
 * Finds the nearest candidate worldX inside `[minX, maxX]` that is clear of all `zones`
 * and passes an optional extra predicate. Returns `null` if the entire range is blocked.
 */
export function findClearWorldXInRange(
    preferredX: number,
    minX: number,
    maxX: number,
    zones: readonly ReservedZone[],
    extraPredicate?: (wx: number) => boolean,
    step = 40
): number | null {
    const isValid = (wx: number) =>
        wx >= minX &&
        wx <= maxX &&
        isWorldXClear(wx, zones) &&
        (extraPredicate ? extraPredicate(wx) : true);

    if (isValid(preferredX)) return preferredX;

    const span = Math.max(preferredX - minX, maxX - preferredX);
    for (let delta = step; delta <= span; delta += step) {
        if (isValid(preferredX + delta)) return preferredX + delta;
        if (isValid(preferredX - delta)) return preferredX - delta;
    }
    return null;
}

/**
 * Pre-plans Trail Fork kilometers for a stage so forks NEVER collide with Start, Finish,
 * Aid Stations (VPs), or the stage-exclusive Signature Landmark.
 */
export function planStageForkKms(
    distanceKm: number,
    activeVpList: readonly number[],
    signatureKm?: number
): number[] {
    if (distanceKm < 9) return [];

    const planned: number[] = [];
    const maxForkKm = Math.floor(distanceKm - 2.4);

    const isForkKmValid = (km: number): boolean => {
        if (km < 4 || km > maxForkKm) return false;
        if (activeVpList.some(vp => Math.abs(vp - km) < 1.6)) return false;
        if (signatureKm !== undefined && Math.abs(signatureKm - km) < 1.15) return false;
        if (planned.some(prev => Math.abs(prev - km) < 8)) return false;
        return true;
    };

    let targetKm = 5 + Math.floor(Math.random() * 3);
    while (targetKm <= maxForkKm) {
        let picked: number | null = null;
        for (const offset of [0, 1, -1, 2, -2]) {
            const candidate = targetKm + offset;
            if (isForkKmValid(candidate)) {
                picked = candidate;
                break;
            }
        }
        if (picked !== null) {
            planned.push(picked);
            targetKm = picked + 10 + Math.floor(Math.random() * 6);
        } else {
            targetKm += 4;
        }
    }

    return planned;
}
