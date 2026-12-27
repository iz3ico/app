import * as esbuild from 'esbuild';
const entry = process.argv[2] || 'src/main.js';
const out = process.argv[3] || 'main.js';
await esbuild.build({ entryPoints: [entry], bundle: true, format: 'esm', minify: !process.env.NOMIN, outfile: out, target: 'es2022', nodePaths: [new URL('./node_modules', import.meta.url).pathname], logLevel: 'warning', legalComments: 'none' });
