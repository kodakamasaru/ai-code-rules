#!/usr/bin/env node
import { closeSync, fstatSync, openSync, readFileSync, readSync } from 'node:fs';

const TAIL_BYTES = 8_000_000;
const REASON =
  'iPhone への通知をまだ送っていない。PushNotification を 1 回呼ぶ（無ければ先に ToolSearch で select:PushNotification）。文は 1 行・200 字まで、進んだ事か、してほしい事を先に。個人の話は入れない。Not sent と返ってもよい。返事の文はもう届いているので、書き直さない。';

function entryIn(line) {
  try {
    return [JSON.parse(line)];
  } catch {
    return [];
  }
}

function tailOf(path) {
  const file = openSync(path, 'r');
  const { size } = fstatSync(file);
  const bytes = Buffer.alloc(Math.min(size, TAIL_BYTES));
  readSync(file, bytes, 0, bytes.length, size - bytes.length);
  closeSync(file);
  return bytes.toString('utf8').split('\n').flatMap(entryIn);
}

const parts = ({ message }) => (Array.isArray(message?.content) ? message.content : []);
const isRequest = (entry) =>
  entry.type === 'user' && !entry.isMeta && parts(entry).every(({ type }) => type !== 'tool_result');
const sends = (entry) => parts(entry).some(({ type, name }) => type === 'tool_use' && name === 'PushNotification');

const { stop_hook_active: isSecond, transcript_path: path } = JSON.parse(readFileSync(0, 'utf8'));
if (!isSecond) {
  const entries = tailOf(path).filter(({ isSidechain }) => !isSidechain);
  const isSent = entries.slice(entries.findLastIndex(isRequest) + 1).some(sends);
  if (!isSent) console.log(JSON.stringify({ decision: 'block', reason: REASON }));
}
