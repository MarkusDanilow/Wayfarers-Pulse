import { readdirSync, rmSync, mkdirSync } from 'node:fs';
import { resolve, basename } from 'node:path';
import { spawnSync } from 'node:child_process';
import { build } from 'vite';

const rootDir = process.cwd();
const testsDir = resolve(rootDir, 'tests');
const outDir = resolve(rootDir, '.test-dist');

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const testFiles = readdirSync(testsDir)
    .filter((f) => f.endsWith('.test.ts'))
    .sort();

if (testFiles.length === 0) {
    console.error('No test files found in tests/.');
    process.exit(1);
}

const builtFiles = [];
try {
    for (const file of testFiles) {
        const entry = resolve(testsDir, file);
        const outName = basename(file, '.ts') + '.mjs';
        await build({
            configFile: false,
            logLevel: 'silent',
            build: {
                outDir,
                emptyOutDir: false,
                target: 'node22',
                minify: false,
                sourcemap: false,
                lib: {
                    entry,
                    formats: ['es'],
                    fileName: () => outName
                },
                rollupOptions: {
                    external: [/^node:/]
                }
            }
        });
        builtFiles.push(resolve(outDir, outName));
    }

    const result = spawnSync(process.execPath, ['--test', ...builtFiles], {
        stdio: 'inherit'
    });
    process.exitCode = result.status ?? 1;
} finally {
    rmSync(outDir, { recursive: true, force: true });
}
