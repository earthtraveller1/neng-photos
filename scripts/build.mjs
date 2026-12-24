import esbuild from 'esbuild';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const watch = process.argv.includes('--watch');

mkdirSync(resolve(root, 'public/dist'), { recursive: true });
mkdirSync(resolve(root, 'dist'), { recursive: true });

const targets = [
    {
        name: 'browser',
        options: {
            entryPoints: [resolve(root, 'src/main.tsx')],
            bundle: true,
            outfile: resolve(root, 'public/dist/app.js'),
            format: 'iife',
            platform: 'browser',
            target: ['es2020'],
            jsx: 'automatic',
            sourcemap: true,
            minify: false,
            logLevel: 'info'
        }
    },
    {
        name: 'server',
        options: {
            entryPoints: [resolve(root, 'src/server.ts')],
            bundle: true,
            outfile: resolve(root, 'dist/server.cjs'),
            format: 'cjs',
            platform: 'node',
            target: ['node18'],
            packages: 'external',
            sourcemap: true,
            minify: false,
            logLevel: 'info'
        }
    },
    {
        name: 'pure',
        options: {
            entryPoints: [resolve(root, 'src/lib/pure.ts')],
            bundle: true,
            outfile: resolve(root, 'dist/pure.cjs'),
            format: 'cjs',
            platform: 'node',
            target: ['node18'],
            sourcemap: true,
            minify: false,
            logLevel: 'info'
        }
    }
];

if (watch) {
    const contexts = await Promise.all(targets.map((target) => esbuild.context(target.options)));
    await Promise.all(contexts.map((context) => context.watch()));
    console.log('Watching src/ for changes...');
} else {
    await Promise.all(targets.map((target) => esbuild.build(target.options)));
}
