/**
 * The going switch: ON in a Vercel PRODUCTION build with VITE_ENABLE_GOING=true,
 * or a Vercel PREVIEW build with VITE_ENABLE_GOING_PREVIEW=true. Each flag only
 * counts in its own environment; development, a local build or a missing env
 * are OFF. The real-build fold
 * is goingSwitchFold.test.ts.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { GOING_CHECKIN_ENABLED, goingSwitchOn } from '@/lib/goingCheckin';

describe('goingSwitchOn production (VITE_ENABLE_GOING)', () => {
  it.each([
    ['production', 'true', undefined, true],
    ['production', 'true', 'true', true],
    ['production', undefined, undefined, false],
    ['production', null, undefined, false],
    ['production', '', undefined, false],
    ['production', 'false', undefined, false],
    ['production', 'TRUE', undefined, false],
    ['production', '1', undefined, false],
    ['production', undefined, 'true', false],
    ['production', 'false', 'true', false],
    ['preview', 'true', undefined, false],
    ['preview', 'true', 'true', true],
    ['preview', 'true', 'false', false],
    ['development', 'true', undefined, false],
    ['', 'true', undefined, false],
    [undefined, 'true', undefined, false],
    ['Production', 'true', undefined, false],
  ] as const)('VERCEL_ENV=%s VITE_ENABLE_GOING=%s PREVIEW=%s -> %s', (vercelEnv, going, goingPreview, on) => {
    expect(goingSwitchOn({ vercelEnv, going, goingPreview })).toBe(on);
  });
});

describe('goingSwitchOn', () => {
  it.each([
    ['preview', 'true', true],
    ['preview', 'false', false],
    ['preview', '1', false],
    ['preview', 'TRUE', false],
    ['preview', undefined, false],
    ['production', 'true', false],
    ['production', undefined, false],
    ['production', 'false', false],
    ['development', 'true', false],
    ['', 'true', false],
    [undefined, 'true', false],
    [null, 'true', false],
    ['Preview', 'true', false],
  ] as const)('VERCEL_ENV=%s VITE_ENABLE_GOING_PREVIEW=%s -> %s', (vercelEnv, goingPreview, on) => {
    expect(goingSwitchOn({ vercelEnv, goingPreview })).toBe(on);
  });

  it('is off in this (non-Vercel) build', () => {
    expect(GOING_CHECKIN_ENABLED).toBe(false);
  });

  it('vite.config.ts defines VITE_ENABLE_GOING like the preview flag', () => {
    const cfg = readFileSync(path.resolve(__dirname, '../../vite.config.ts'), 'utf8');
    expect(cfg).toMatch(/"import\.meta\.env\.VITE_ENABLE_GOING":\s*JSON\.stringify\(process\.env\.VITE_ENABLE_GOING \?\? ""\)/);
  });

  it('vite.config.ts exposes VERCEL_ENV to the client as VITE_VERCEL_ENV', () => {
    const cfg = readFileSync(path.resolve(__dirname, '../../vite.config.ts'), 'utf8');
    expect(cfg).toMatch(/"import\.meta\.env\.VITE_VERCEL_ENV":\s*JSON\.stringify\(process\.env\.VERCEL_ENV \?\? ""\)/);
  });
});
