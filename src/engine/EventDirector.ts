export type QueuedTrailEventKind = 'WEATHER_FRONT' | 'GPX_JUNCTION';

export interface EventDirectorOptions {
    /** Minimum calm seconds enforced after any completed dynamic or world event (default: 10s). */
    readonly minCooldownSeconds?: number;
    /** Minimum calm buffer kept after walking past an active world event/buddy/VP (default: 6.5s). */
    readonly postWorldCalmSeconds?: number;
}

/**
 * Central Event Pacing Director & FIFO Event Queue:
 * Guarantees that at most ONE dynamic event (approaching rain/storm front OR GPX junction)
 * is active at any time, NEVER overlaps a world Buddy/Highlight/Landmark/VP encounter,
 * and enforces calm breathing seconds between consecutive events so the player is never overwhelmed.
 */
export class EventDirector {
    private activeEvent: QueuedTrailEventKind | null = null;
    private readonly queue: QueuedTrailEventKind[] = [];
    private cooldownSeconds = 0;
    private readonly minCooldownSeconds: number;
    private readonly postWorldCalmSeconds: number;

    constructor(options?: EventDirectorOptions) {
        this.minCooldownSeconds = Math.max(0, options?.minCooldownSeconds ?? 10.0);
        this.postWorldCalmSeconds = Math.max(0, options?.postWorldCalmSeconds ?? 6.5);
    }

    public getActiveEvent(): QueuedTrailEventKind | null {
        return this.activeEvent;
    }

    public getQueuedEvents(): readonly QueuedTrailEventKind[] {
        return this.queue;
    }

    public getCooldownRemaining(): number {
        return Math.max(0, this.cooldownSeconds);
    }

    /**
     * Enqueues a dynamic event into the FIFO queue (deduplicated if already active or queued).
     */
    public enqueue(kind: QueuedTrailEventKind): void {
        if (this.activeEvent === kind) return;
        if (this.queue.includes(kind)) return;
        this.queue.push(kind);
    }

    /**
     * Marks an active dynamic event as finished and starts a calm breathing cooldown before the next queued event.
     */
    public completeActiveEvent(kind?: QueuedTrailEventKind, customCooldownSec?: number): void {
        if (kind !== undefined && this.activeEvent !== kind) return;
        this.activeEvent = null;
        const cd = customCooldownSec ?? this.minCooldownSeconds;
        if (cd > this.cooldownSeconds) {
            this.cooldownSeconds = cd;
        }
    }

    /**
     * Registers a completed world encounter (Buddy greeted, Highlight collected, Modal/VP/Bench closed)
     * so queued weather fronts or GPX junctions politely wait before appearing.
     */
    public recordWorldEvent(cooldownSec?: number): void {
        const cd = cooldownSec ?? this.minCooldownSeconds;
        if (cd > this.cooldownSeconds) {
            this.cooldownSeconds = cd;
        }
    }

    /**
     * Advances the queue timer and dispatches at most ONE queued event whenever:
     * - no dynamic event is currently active
     * - the trail world is calm (no nearby buddy, highlight, landmark, VP, bench, or modal)
     * - the calm breathing cooldown has elapsed.
     */
    public tick(dtSeconds: number, worldIsCalm: boolean): QueuedTrailEventKind | null {
        if (!worldIsCalm) {
            // While the player is near a Buddy, Highlight, Landmark, VP, or Bench,
            // keep a calm post-encounter buffer ready so nothing fires the instant they walk past!
            if (this.cooldownSeconds < this.postWorldCalmSeconds) {
                this.cooldownSeconds = this.postWorldCalmSeconds;
            }
            return null;
        }

        if (this.activeEvent !== null) {
            return null;
        }

        if (this.cooldownSeconds > 0) {
            this.cooldownSeconds = Math.max(0, this.cooldownSeconds - dtSeconds);
            return null;
        }

        if (this.queue.length === 0) {
            return null;
        }

        const next = this.queue.shift()!;
        this.activeEvent = next;
        return next;
    }

    public reset(): void {
        this.activeEvent = null;
        this.queue.length = 0;
        this.cooldownSeconds = 0;
    }
}
