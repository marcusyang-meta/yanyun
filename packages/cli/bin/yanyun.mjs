#!/usr/bin/env node
// Thin entry: all logic lives in src/main.mjs.
import { main } from '../src/main.mjs';

process.exitCode = await main(process.argv.slice(2));
