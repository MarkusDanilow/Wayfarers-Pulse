import type { BondTier, CompanionId } from '../domain/trailFamily';

export type HighlightType =
    | 'STREAM_BRIDGE'
    | 'WATERFALL_CLIFF'
    | 'MOUNTAIN_LAKE'
    | 'WIDE_RIVER'
    | 'RUSTLING_BUSH'
    | 'WILDLIFE'
    | 'SPRING_FOUNTAIN'
    | 'SUMMIT_VISTA'
    | 'BERRY_PATCH'
    | 'TRAIL_SHRINE'
    | 'OWL_TREE'
    | 'SQUIRREL_TREE'
    | 'WOODPECKER_TREE'
    | 'CASTLE_RUIN'
    | 'LOOKOUT_TOWER'
    | 'REST_BENCH';

export interface SectorHighlight {
    worldX: number;
    type: HighlightType;
}

export interface WildlifeState {
    fleeOffset: number;
    isFleeing: boolean;
    species: 'DEER' | 'RABBIT' | 'IBEX';
    spotted?: boolean;
}

export type HikerNeedType =
    | 'NONE'
    | 'NEED_WATER'
    | 'NEED_SNACK'
    | 'NEED_PLASTER'
    | 'NEED_DIRECTIONS'
    | 'COMPANION_GREET';

export interface HikerNPC {
    id: number;
    worldX: number;
    baseSpeed: number;
    isResting: boolean;
    stateTimer: number;
    stepPhase: number;
    skinCol: string;
    hairStyle: 'CAP' | 'PONYTAIL' | 'BUN' | 'BRAIDS' | 'HIJAB' | 'BEANIE';
    jacketCol: string;
    packCol: string;
    hatCol: string;
    needType: HikerNeedType;
    shortMutter?: string;
    shortCallout: string;
    thankYouText: string;
    interacted: boolean;
    greetedSoundPlayed: boolean;
    celebratingFinish?: boolean;
    // Persistent Trail-Familie companion metadata
    companionId?: CompanionId;
    companionName?: string;
    companionIcon?: string;
    companionBadgeCol?: string;
    companionBondTier?: BondTier;
    companionGreetLine?: string;
    companionWalkLine?: string;
    walkingWithPlayerMeters?: number;
}

export type CardIconType =
    | 'WATER'
    | 'SNACK'
    | 'PLASTER'
    | 'SUMMIT'
    | 'LAKE'
    | 'SPRING'
    | 'BERRY'
    | 'SHRINE'
    | 'DIRECTIONS'
    | 'CASTLE'
    | 'TOWER'
    | 'SIGNATURE'
    | 'COMPANION'
    | 'BENCH';

export interface ForegroundCardData {
    anchorX: number;
    anchorY: number;
    distToPlayer: number;
    iconType: CardIconType;
    borderCol: string;
    line1Text: string;
    line1Col: string;
    line2Text: string;
    line2Col: string;
    /** False when the card is purely informational (e.g. missing item or already collected). */
    actionable?: boolean;
}

export interface FloatingTextItem {
    x: number;
    y: number;
    text: string;
    color: string;
}

export type WorldInteractionResult =
    | 'SPRING_FOUNTAIN'
    | 'SUMMIT_VISTA'
    | 'MOUNTAIN_LAKE'
    | 'BERRY_PATCH'
    | 'TRAIL_SHRINE'
    | 'CASTLE_RUIN'
    | 'LOOKOUT_TOWER'
    | 'SIGNATURE_LANDMARK'
    | 'COMPANION_INTERACT'
    | 'REST_BENCH'
    | 'TRAIL_STRIDE_ROOTS'
    | 'TRAIL_STRIDE_PUDDLE'
    | 'TRAIL_STRIDE_BOULDERS'
    | 'NPC_HELPED'
    | 'NPC_NO_ITEM'
    | null;
