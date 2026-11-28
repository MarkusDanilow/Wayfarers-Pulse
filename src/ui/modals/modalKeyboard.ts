import { tr } from '../../i18n/i18n';

export interface ModalKeyboardOptions {
    /** Primary confirmation action mapped uniformly to Space (and Enter). */
    onConfirm?: () => void;
    /** Dismiss / cancel action mapped uniformly to Escape. */
    onCancel?: () => void;
    /** Optional modal-specific shortcuts (e.g., 1/2/3 or ArrowLeft/ArrowRight). */
    onExtraKey?: (e: KeyboardEvent) => void;
    /** Short open-guard in ms so a keypress that opened the dialog never insta-closes it. */
    guardMs?: number;
}

/**
 * Unified capture-phase keyboard binding for all popups, modals, and overlay screens.
 * Guarantees consistent [SPACE] = Weiter/Bestätigen and [ESC] = Schließen/Abbrechen everywhere
 * without colliding with global in-game listeners or the ESC pause toggle.
 */
export function bindModalKeys(opts: ModalKeyboardOptions): () => void {
    const abort = new AbortController();
    const openedAt = performance.now();
    const guardMs = opts.guardMs ?? 180;

    window.addEventListener(
        'keydown',
        (e: KeyboardEvent) => {
            if (performance.now() - openedAt < guardMs) {
                if (e.code === 'Space' || e.key === 'Escape' || e.key === 'Enter') {
                    e.preventDefault();
                    e.stopImmediatePropagation();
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
    confirmLabel = tr('Weiter', 'Continue'),
    cancelLabel = tr('Schließen', 'Close'),
    extraHint?: string
): string {
    return `
        <div class="trail-footer-keys">
            <span><kbd class="trail-keycap">SPACE</kbd> ${confirmLabel}</span>
            ${extraHint ? `<span class="trail-footer-sep">·</span><span>${extraHint}</span>` : ''}
            <span class="trail-footer-sep">·</span>
            <span><kbd class="trail-keycap">ESC</kbd> ${cancelLabel}</span>
        </div>
    `;
}
