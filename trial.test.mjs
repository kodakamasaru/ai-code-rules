import assert from 'node:assert/strict';
import { test } from 'node:test';

test('26 でだけ落ちる', () => assert.ok(!process.version.startsWith('v26')));
