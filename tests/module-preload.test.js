import { describe, test, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const root = path.join(import.meta.dirname, '..');

describe('index.html module preloads', () => {
  test('list every stats module, so none waits for another to load first', () => {
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf-8');
    const preloaded = [...html.matchAll(/rel="modulepreload" href="stats\/([^"]+)"/g)].map(match => match[1]);
    const modules = fs.readdirSync(path.join(root, 'stats')).filter(file => !file.endsWith('.test.js'));

    expect(preloaded.sort()).toEqual(modules.sort());
  });
});
