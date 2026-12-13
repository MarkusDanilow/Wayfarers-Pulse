export interface GameInputCallbacks {
    isActive: () => boolean;
    /** True whenever gameplay input must be blocked (paused, modal open, or post-modal grace window). */
    isBlocked: () => boolean;
    onResize: () => void;
    onAdjustEffort: (delta: number) => void;
    onUseWater: () => void;
    onUseSnack: () => void;
    onToggleRainJacket: () => void;
    onUsePlaster: () => void;
    onPhoneNav: () => void;
    onTakePhoto: () => void;
    onToggleTrailMusic?: () => void;
    onNextTrailTrack?: () => void;
    onToggleMinimalHud?: () => void;
    onShowHelp: () => void;
    onInteract: () => void;
}

/**
 * Owns all in-game window event listeners (resize, wheel, keydown) via an AbortController
 * so stopping/disposing a Game session leaves zero dangling listeners.
 * Shortcut layout: Wheel / ↑↓ / WS = Effort, [1-4] = Gear, [H] = Handy-Navi, [F] = Photo,
 * [I] / [?] = Trail Coach Help, [SPACE] = Interact.
 */
export class InputController {
    private readonly abortController = new AbortController();

    constructor(callbacks: GameInputCallbacks) {
        const { signal } = this.abortController;

        window.addEventListener('resize', () => callbacks.onResize(), { signal });

        window.addEventListener('wheel', (e) => {
            if (!callbacks.isActive() || callbacks.isBlocked()) return;
            callbacks.onAdjustEffort(e.deltaY < 0 ? 0.1 : -0.1);
        }, { signal, passive: true });

        window.addEventListener('keydown', (e) => {
            if (!callbacks.isActive() || callbacks.isBlocked()) return;

            // Continuous effort controls allow key-repeat while held down
            if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
                e.preventDefault();
                callbacks.onAdjustEffort(0.1);
                return;
            }
            if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
                e.preventDefault();
                callbacks.onAdjustEffort(-0.1);
                return;
            }

            // All discrete gear & world action keys ignore OS key-repeat to prevent accidental double triggers
            if (e.repeat) return;

            if (e.key === '1') {
                e.preventDefault();
                callbacks.onUseWater();
            } else if (e.key === '2') {
                e.preventDefault();
                callbacks.onUseSnack();
            } else if (e.key === '3' || e.key === 'r' || e.key === 'R') {
                e.preventDefault();
                callbacks.onToggleRainJacket();
            } else if (e.key === '4') {
                e.preventDefault();
                callbacks.onUsePlaster();
            } else if (e.key === 'h' || e.key === 'H') {
                e.preventDefault();
                callbacks.onPhoneNav();
            } else if (e.key === 'f' || e.key === 'F') {
                e.preventDefault();
                callbacks.onTakePhoto();
            } else if (e.key === 'm' || e.key === 'M') {
                e.preventDefault();
                callbacks.onToggleTrailMusic?.();
            } else if (e.key === 'n' || e.key === 'N') {
                e.preventDefault();
                callbacks.onNextTrailTrack?.();
            } else if (e.key === 'Tab') {
                e.preventDefault();
                callbacks.onToggleMinimalHud?.();
            } else if (e.key === 'i' || e.key === 'I' || e.key === '?') {
                e.preventDefault();
                callbacks.onShowHelp();
            } else if (e.code === 'Space') {
                e.preventDefault();
                callbacks.onInteract();
            }
        }, { signal });
    }

    public dispose(): void {
        this.abortController.abort();
    }
}
