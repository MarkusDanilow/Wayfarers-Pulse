export interface GameInputCallbacks {
    isActive: () => boolean;
    isPaused: () => boolean;
    isCoachPopupOpen: () => boolean;
    canCloseCoachPopup: () => boolean;
    onCloseCoachPopup: () => void;
    onResize: () => void;
    onAdjustEffort: (delta: number) => void;
    onUseWater: () => void;
    onUseSnack: () => void;
    onToggleRainJacket: () => void;
    onUsePlaster: () => void;
    onPhoneNav: () => void;
    onTakePhoto: () => void;
    onShowHelp: () => void;
    onInteract: () => void;
}

/**
 * Owns all in-game window event listeners (resize, wheel, keydown) via an AbortController
 * so stopping/disposing a Game session leaves zero dangling listeners.
 */
export class InputController {
    private readonly abortController = new AbortController();

    constructor(callbacks: GameInputCallbacks) {
        const { signal } = this.abortController;

        window.addEventListener('resize', () => callbacks.onResize(), { signal });

        window.addEventListener('wheel', (e) => {
            if (!callbacks.isActive() || callbacks.isPaused()) return;
            callbacks.onAdjustEffort(e.deltaY < 0 ? 0.1 : -0.1);
        }, { signal, passive: true });

        window.addEventListener('keydown', (e) => {
            if (!callbacks.isActive()) return;

            if (callbacks.isCoachPopupOpen()) {
                if (e.code === 'Space' || e.key === 'Enter') {
                    e.preventDefault();
                    if (callbacks.canCloseCoachPopup()) {
                        callbacks.onCloseCoachPopup();
                    }
                }
                return;
            }

            if (callbacks.isPaused()) return;

            if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
                e.preventDefault();
                callbacks.onAdjustEffort(0.1);
            } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
                e.preventDefault();
                callbacks.onAdjustEffort(-0.1);
            } else if (e.key === '1') {
                callbacks.onUseWater();
            } else if (e.key === '2') {
                callbacks.onUseSnack();
            } else if (e.key === '3' || e.key === 'r' || e.key === 'R') {
                callbacks.onToggleRainJacket();
            } else if (e.key === '4') {
                callbacks.onUsePlaster();
            } else if (e.key === 'n' || e.key === 'N') {
                e.preventDefault();
                callbacks.onPhoneNav();
            } else if (e.key === 'f' || e.key === 'F') {
                e.preventDefault();
                callbacks.onTakePhoto();
            } else if (e.key === 'h' || e.key === 'H') {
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
