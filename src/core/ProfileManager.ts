export interface EventRecord {
    eventId: string;
    bestTimeInSeconds: number;
    completedAt: number; // Timestamp
}

export interface PlayerProfile {
    level: number;
    xp: number;
    totalDistanceKm: number;
    bestPace: number; // in km/h
    completedEvents: EventRecord[];
}

const DEFAULT_PROFILE: PlayerProfile = {
    level: 1,
    xp: 0,
    totalDistanceKm: 0,
    bestPace: 0,
    completedEvents: []
};

export class ProfileManager {
    private readonly STORAGE_KEY = 'trail_pacer_profile';
    private profile: PlayerProfile;

    constructor() {
        this.profile = this.loadProfile();
    }

    private loadProfile(): PlayerProfile {
        const stored = localStorage.getItem(this.STORAGE_KEY);
        if (stored) {
            try {
                return JSON.parse(stored);
            } catch (e) {
                console.error("Savegame defekt, lade Standard.");
            }
        }
        return { ...DEFAULT_PROFILE };
    }

    public saveProfile() {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.profile));
    }

    public getProfile(): PlayerProfile {
        return this.profile;
    }

    // Die Logik für Level-Ups
    public addXP(amount: number): boolean {
        this.profile.xp += amount;
        const requiredXP = this.calculateRequiredXP(this.profile.level);
        
        if (this.profile.xp >= requiredXP) {
            this.profile.level++;
            this.profile.xp -= requiredXP;
            this.saveProfile();
            return true; // True = Level Up!
        }
        
        this.saveProfile();
        return false;
    }

    // Jedes Level braucht exponentiell mehr XP
    public calculateRequiredXP(level: number): number {
        return Math.floor(200 * Math.pow(1.5, level - 1));
    }
}