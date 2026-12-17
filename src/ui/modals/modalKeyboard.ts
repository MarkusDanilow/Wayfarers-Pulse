export interface ModalKeyboardOptions {
    /** Primary confirmation action mapped uniformly to Space (and Enter). */
    onConfirm?: () => void;
    /** Dismiss / cancel action mapped uniformly to Escape. */
    onCancel?: () => void;
    /** Optional modal-specific shortcuts (e.g., 1/2/3 or ArrowLeft/ArrowRight). */
    onExtraKey?: (e: KeyboardEvent) => void;
    /** Short open-guard in ms so a keypress that opened the dialog never insta-closes or mis-selects it. */
    guardMs?: number;
    /**
     * When true (default), swallows all in-game shortcut keys (1-4, R, H, F, I, ?, W, S, arrows, Space, Escape)
     * in capture phase so no keypress can ever leak through to gameplay InputController or Pause toggle.
     */
    consumeGameKeys?: boolean;
}

const GAME_SHORTCUT_KEYS = new Set([
    '1', '2', '3', '4',
    'r', 'R', 'h', 'H', 'f', 'F', 'i', 'I', '?',
    'w', 'W', 's', 'S',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    ' ', 'Enter', 'Escape'
]);

function isGameShortcutKey(e: KeyboardEvent): boolean {
    return e.code === 'Space' || GAME_SHORTCUT_KEYS.has(e.key);
}

function isInteractiveInputTarget(target: EventTarget | null): boolean {
    if (!target || typeof HTMLElement === 'undefined') return false;
    return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;
}

/**
 * Unified capture-phase keyboard binding for all popups, modals, and overlay screens.
 * Guarantees consistent [SPACE] = Weiter/Bestätigen and [ESC] = Schließen/Abbrechen everywhere
 * and strictly isolates modal shortcuts (1/2/3, arrows, etc.) from in-game InputController listeners.
 */
export function bindModalKeys(opts: ModalKeyboardOptions): () => void {
    const abort = new AbortController();
    const openedAt = performance.now();
    const guardMs = opts.guardMs ?? 180;
    const consumeGameKeys = opts.consumeGameKeys ?? true;

    window.addEventListener(
        'keydown',
        (e: KeyboardEvent) => {
            const isSliderArrows =
                isInteractiveInputTarget(e.target) &&
                (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown');

            // Swallow all game shortcut keys while any modal is open (even during open-guard or key-repeat)
            // so choosing [1]/[2]/[3] or holding [SPACE]/[ESC] can NEVER drink water, eat snacks, or bounce Pause.
            if (consumeGameKeys && isGameShortcutKey(e) && !isSliderArrows) {
                e.stopImmediatePropagation();
            }

            if (e.repeat) {
                if (consumeGameKeys && isGameShortcutKey(e) && !isSliderArrows) {
                    e.preventDefault();
                }
                return;
            }

            if (performance.now() - openedAt < guardMs) {
                if (isGameShortcutKey(e) && !isSliderArrows) {
                    e.preventDefault();
                }
                return;
            }

            if (e.key === 'Escape' && opts.onCancel) {
                e.preventDefault();
                e.stopImmediatePropagation();
                abort.abort();
                opts.onCancel();
                return;
            }

            if ((e.code === 'Space' || e.key === 'Enter') && opts.onConfirm) {
                e.preventDefault();
                e.stopImmediatePropagation();
                abort.abort();
                opts.onConfirm();
                return;
            }

            if (opts.onExtraKey) {
                opts.onExtraKey(e);
            }
        },
        { signal: abort.signal, capture: true }
    );

    return () => abort.abort();
}

/**
 * Renders the unified keyboard shortcut footer displayed at the bottom of every popup/dialog.
 */
export function renderModalKeyFooter(
    confirmLabel?: string | null,
    cancelLabel?: string | null,
    extraHint?: string
): string {
    const parts: string[] = [];
    if (confirmLabel) {
        parts.push(`<span><kbd class="trail-keycap">SPACE</kbd> ${confirmLabel}</span>`);
    }
    if (extraHint) {
        parts.push(`<span>${extraHint}</span>`);
    }
    if (cancelLabel) {
        parts.push(`<span><kbd class="trail-keycap">ESC</kbd> ${cancelLabel}</span>`);
    }
    if (parts.length === 0) return '';
    return `
        <div class="trail-footer-keys">
            ${parts.join('<span class="trail-footer-sep">·</span>')}
        </div>
    `;
}
