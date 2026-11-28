declare module 'node:test' {
    export interface TestContext {
        readonly name: string;
        test(name: string, fn: (t: TestContext) => void | Promise<void>): Promise<void>;
        skip(message?: string): void;
        todo(message?: string): void;
    }

    export interface TestOptions {
        concurrency?: number | boolean;
        only?: boolean;
        signal?: AbortSignal;
        skip?: boolean | string;
        todo?: boolean | string;
        timeout?: number;
    }

    export type TestFn = (t: TestContext) => void | Promise<void>;

    export function test(name: string, fn: TestFn): Promise<void>;
    export function test(name: string, options: TestOptions, fn: TestFn): Promise<void>;
    export function describe(name: string, fn: () => void | Promise<void>): Promise<void>;
    export function it(name: string, fn: TestFn): Promise<void>;
    export function before(fn: () => void | Promise<void>): void;
    export function after(fn: () => void | Promise<void>): void;
    export function beforeEach(fn: () => void | Promise<void>): void;
    export function afterEach(fn: () => void | Promise<void>): void;

    export default test;
}

declare module 'node:assert/strict' {
    export interface StrictAssert {
        ok(value: unknown, message?: string | Error): asserts value;
        equal<T>(actual: unknown, expected: T, message?: string | Error): asserts actual is T;
        strictEqual<T>(actual: unknown, expected: T, message?: string | Error): asserts actual is T;
        notEqual(actual: unknown, expected: unknown, message?: string | Error): void;
        notStrictEqual(actual: unknown, expected: unknown, message?: string | Error): void;
        deepEqual<T>(actual: unknown, expected: T, message?: string | Error): asserts actual is T;
        deepStrictEqual<T>(actual: unknown, expected: T, message?: string | Error): asserts actual is T;
        notDeepEqual(actual: unknown, expected: unknown, message?: string | Error): void;
        throws(block: () => unknown, error?: RegExp | Function | Error | Record<string, unknown>, message?: string | Error): void;
        doesNotThrow(block: () => unknown, message?: string | Error): void;
        rejects(block: Promise<unknown> | (() => Promise<unknown>), error?: RegExp | Function | Error | Record<string, unknown>, message?: string | Error): Promise<void>;
        match(value: string, regExp: RegExp, message?: string | Error): void;
        fail(message?: string | Error): never;
    }

    const assert: StrictAssert;
    export const ok: StrictAssert['ok'];
    export const equal: StrictAssert['equal'];
    export const strictEqual: StrictAssert['strictEqual'];
    export const notEqual: StrictAssert['notEqual'];
    export const notStrictEqual: StrictAssert['notStrictEqual'];
    export const deepEqual: StrictAssert['deepEqual'];
    export const deepStrictEqual: StrictAssert['deepStrictEqual'];
    export const notDeepEqual: StrictAssert['notDeepEqual'];
    export const throws: StrictAssert['throws'];
    export const doesNotThrow: StrictAssert['doesNotThrow'];
    export const rejects: StrictAssert['rejects'];
    export const match: StrictAssert['match'];
    export const fail: StrictAssert['fail'];

    export default assert;
}
