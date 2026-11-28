import test from 'node:test';
import assert from 'node:assert/strict';
import { InputController } from '../src/engine/InputController';
import { bindModalKeys } from '../src/ui/modals/modalKeyboard';
import { GROUND_COLUMN_WIDTH, getAlignedGroundStartX } from '../src/world/renderers/SceneryRenderer';

type ListenerRecord = {
    type: string;
    handler: (ev: KeyboardEvent) => void;
    capture: boolean;
};

/**
 * Minimal browser-compatible Window EventTarget shim for testing capture-phase modal
 * isolation against bubble-phase InputController listeners in pure Node.
 */
function installWindowEventShim(): {
    dispatchKeyDown: (init: { key: string; code?: string; repeat?: boolean }) => void;
    restore: () => void;
} {
    const prevWindow = (globalThis as Record<string, unknown>).window;
    const listeners: ListenerRecord[] = [];

    const mockWindow = {
        addEventListener(type: string, handler: (ev: KeyboardEvent) => void, opts?: boolean | AddEventListenerOptions) {
            const capture = typeof opts === 'boolean' ? opts : Boolean(opts?.capture);
            const record: ListenerRecord = { type, handler, capture };
            listeners.push(record);
            if (typeof opts === 'object' && opts?.signal) {
                opts.signal.addEventListener('abort', () => {
                    const idx = listeners.indexOf(record);
                    if (idx >= 0) listeners.splice(idx, 1);
                }, { once: true });
            }
        }
    };

    (globalThis as Record<string, unknown>).window = mockWindow;

    const dispatchKeyDown = (init: { key: string; code?: string; repeat?: boolean }) => {
        let stoppedImmediate = false;
        let defaultPrevented = false;
        const ev = {
            key: init.key,
            code: init.code ?? init.key,
            repeat: Boolean(init.repeat),
            target: null,
            get defaultPrevented() {
                return defaultPrevented;
            },
            preventDefault() {
                defaultPrevented = true;
            },
            stopImmediatePropagation() {
                stoppedImmediate = true;
            }
        } as unknown as KeyboardEvent;

        const snapshot = listeners.filter(l => l.type === 'keydown');
        // Capture phase runs before bubble phase (exact DOM dispatch order)
        for (const rec of snapshot.filter(l => l.capture)) {
            if (stoppedImmediate) break;
            if (listeners.includes(rec)) rec.handler(ev);
        }
        for (const rec of snapshot.filter(l => !l.capture)) {
            if (stoppedImmediate) break;
            if (listeners.includes(rec)) rec.handler(ev);
        }
    };

    const restore = () => {
        if (prevWindow === undefined) delete (globalThis as Record<string, unknown>).window;
        else (globalThis as Record<string, unknown>).window = prevWindow;
    };

    return { dispatchKeyDown, restore };
}

test('pressing 1, 2, or 3 inside a modal NEVER leaks into InputController water/snack/jacket actions', () => {
    const shim = installWindowEventShim();
    try {
        let blocked = true;
        let waterUsed = 0;
        let snackUsed = 0;
        let jacketToggled = 0;
        let modalChoice = '';

        const input = new InputController({
            isActive: () => true,
            isBlocked: () => blocked,
            onResize: () => {},
            onAdjustEffort: () => {},
            onUseWater: () => { waterUsed++; },
            onUseSnack: () => { snackUsed++; },
            onToggleRainJacket: () => { jacketToggled++; },
            onUsePlaster: () => {},
            onPhoneNav: () => {},
            onTakePhoto: () => {},
            onShowHelp: () => {},
            onInteract: () => {}
        });

        // Simulate a TrailFork / AidStation / PhoneNavi modal where selecting 1/2/3 synchronously unpauses!
        for (const key of ['1', '2', '3']) {
            blocked = true;
            const cleanup = bindModalKeys({
                guardMs: 0,
                onExtraKey: (e) => {
                    if (e.key === '1' || e.key === '2' || e.key === '3') {
                        modalChoice = e.key;
                        cleanup();
                        // Even if the modal immediately unblocks gameplay synchronously on the SAME tick,
                        // InputController must NEVER receive this keystroke!
                        blocked = false;
                    }
                }
            });

            shim.dispatchKeyDown({ key });
            assert.equal(modalChoice, key);
        }

        assert.equal(waterUsed, 0, 'Modal [1] must never trigger water');
        assert.equal(snackUsed, 0, 'Modal [2] must never trigger snack');
        assert.equal(jacketToggled, 0, 'Modal [3] must never toggle rain jacket');

        input.dispose();
    } finally {
        shim.restore();
    }
});

test('InputController ignores key-repeat on discrete gear/action keys while allowing effort repeat', () => {
    const shim = installWindowEventShim();
    try {
        let effortTicks = 0;
        let waterUsed = 0;
        let snackUsed = 0;
        let jacketToggled = 0;
        let interacted = 0;

        const input = new InputController({
            isActive: () => true,
            isBlocked: () => false,
            onResize: () => {},
            onAdjustEffort: () => { effortTicks++; },
            onUseWater: () => { waterUsed++; },
            onUseSnack: () => { snackUsed++; },
            onToggleRainJacket: () => { jacketToggled++; },
            onUsePlaster: () => {},
            onPhoneNav: () => {},
            onTakePhoto: () => {},
            onShowHelp: () => {},
            onInteract: () => { interacted++; }
        });

        shim.dispatchKeyDown({ key: 'ArrowUp', repeat: true });
        shim.dispatchKeyDown({ key: 'w', repeat: true });
        shim.dispatchKeyDown({ key: '1', repeat: true });
        shim.dispatchKeyDown({ key: '2', repeat: true });
        shim.dispatchKeyDown({ key: 'r', repeat: true });
        shim.dispatchKeyDown({ key: ' ', code: 'Space', repeat: true });

        assert.equal(effortTicks, 2, 'Held ArrowUp/W should continue stepping effort');
        assert.equal(waterUsed, 0, 'Held [1] repeat must be ignored');
        assert.equal(snackUsed, 0, 'Held [2] repeat must be ignored');
        assert.equal(jacketToggled, 0, 'Held [R] repeat must be ignored');
        assert.equal(interacted, 0, 'Held [SPACE] repeat must be ignored');

        input.dispose();
    } finally {
        shim.restore();
    }
});

test('getAlignedGroundStartX keeps ground columns world-locked with zero phase drift across scrolling offsets', () => {
    for (let camX = 0; camX <= 120; camX++) {
        const startWx = getAlignedGroundStartX(camX, GROUND_COLUMN_WIDTH);
        assert.equal(((startWx % GROUND_COLUMN_WIDTH) + GROUND_COLUMN_WIDTH) % GROUND_COLUMN_WIDTH, 0);
        assert.ok(startWx <= camX, `startWx (${startWx}) must cover left edge of camX (${camX})`);
        assert.ok(camX - startWx <= GROUND_COLUMN_WIDTH * 2);
    }
});
