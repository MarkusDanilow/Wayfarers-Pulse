import assert from 'node:assert/strict';
import test from 'node:test';
import { EventDirector } from '../src/engine/EventDirector';

test('EventDirector dispatches queued events strictly 1-at-a-time in FIFO order with calm cooldowns', () => {
    const dir = new EventDirector({ minCooldownSeconds: 10.0, postWorldCalmSeconds: 6.5 });

    // Queue both a weather front and a GPX junction back-to-back (plus duplicate!)
    dir.enqueue('WEATHER_FRONT');
    dir.enqueue('GPX_JUNCTION');
    dir.enqueue('WEATHER_FRONT');
    assert.deepEqual(dir.getQueuedEvents(), ['WEATHER_FRONT', 'GPX_JUNCTION']);

    // When world is calm and cooldown is 0, ONLY the first FIFO event dispatches
    assert.equal(dir.tick(0.1, true), 'WEATHER_FRONT');
    assert.equal(dir.getActiveEvent(), 'WEATHER_FRONT');
    assert.deepEqual(dir.getQueuedEvents(), ['GPX_JUNCTION']);

    // While WEATHER_FRONT is active, GPX_JUNCTION MUST NOT dispatch even after 30 calm seconds!
    assert.equal(dir.tick(30.0, true), null);
    assert.equal(dir.getActiveEvent(), 'WEATHER_FRONT');

    // Complete WEATHER_FRONT -> starts 10s calm trail cooldown!
    dir.completeActiveEvent('WEATHER_FRONT');
    assert.equal(dir.getActiveEvent(), null);
    assert.equal(dir.getCooldownRemaining(), 10.0);

    // After 9s still cooling down -> nothing dispatches!
    assert.equal(dir.tick(9.0, true), null);
    assert.ok(dir.getCooldownRemaining() > 0.9);

    // After cooldown finishes -> next tick dispatches GPX_JUNCTION cleanly!
    assert.equal(dir.tick(1.5, true), null);
    assert.equal(dir.tick(0.1, true), 'GPX_JUNCTION');
    assert.equal(dir.getActiveEvent(), 'GPX_JUNCTION');
    assert.deepEqual(dir.getQueuedEvents(), []);
});

test('EventDirector defers queued events during world encounters (Buddy/Highlight/VP) and waits postWorldCalmSeconds', () => {
    const dir = new EventDirector({ minCooldownSeconds: 10.0, postWorldCalmSeconds: 6.5 });
    dir.enqueue('GPX_JUNCTION');

    // Player is currently passing a Buddy or Highlight -> worldIsCalm is false!
    assert.equal(dir.tick(1.0, false), null);
    assert.equal(dir.getActiveEvent(), null);
    assert.ok(dir.getCooldownRemaining() >= 6.5, 'Must reserve post-world calm buffer');

    // Even right after walking past the Buddy, EventDirector waits the full 6.5s calm buffer!
    assert.equal(dir.tick(5.0, true), null);
    assert.equal(dir.tick(1.6, true), null);
    assert.equal(dir.tick(0.1, true), 'GPX_JUNCTION');

    // Recording a manual world interaction (e.g. closing VP or Bench) pushes back queued events too
    dir.completeActiveEvent('GPX_JUNCTION');
    dir.enqueue('WEATHER_FRONT');
    dir.recordWorldEvent(12.0);
    assert.equal(dir.getCooldownRemaining(), 12.0);
    assert.equal(dir.tick(11.0, true), null);
});
