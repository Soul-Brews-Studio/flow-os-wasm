// Runs a test that was compiled to WebAssembly: wasi.mjs FILE.wasm
import fs from 'node:fs';
import {WASI} from 'node:wasi';
const wasi = new WASI({version: 'preview1', args: process.argv.slice(2), env: {}, preopens: {'/tmp': '/tmp', '.': '.'}, returnOnExit: true});
const module = await WebAssembly.compile(fs.readFileSync(process.argv[2]));
process.exitCode = wasi.start(await WebAssembly.instantiate(module, wasi.getImportObject()));
