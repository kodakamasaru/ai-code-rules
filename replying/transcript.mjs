import { closeSync, fstatSync, openSync, readSync } from 'node:fs';

const TAIL_BYTES = 8_000_000;

function tailOf(path) {
  const file = openSync(path, 'r');
  try {
    const { size } = fstatSync(file);
    const bytes = Buffer.alloc(Math.min(size, TAIL_BYTES));
    readSync(file, bytes, 0, bytes.length, size - bytes.length);
    return bytes.toString('utf8');
  } finally {
    closeSync(file);
  }
}

function parse(line) {
  try {
    return JSON.parse(line);
  } catch {
    return {};
  }
}

const partsOf = ({ message }) => {
  const content = message?.content ?? [];
  return typeof content === 'string' ? [{ type: 'text', text: content }] : content;
};
const textOf = (content) =>
  typeof content === 'string' ? content : (content ?? []).map(({ text }) => text ?? '').join('\n');
const isTurnStart = (entry) =>
  entry.type === 'user' && !entry.isMeta && partsOf(entry).every(({ type }) => type !== 'tool_result');

export function readTranscript(path) {
  const entries = tailOf(path)
    .split('\n')
    .map(parse)
    .filter(({ isSidechain }) => !isSidechain);
  const usesOf = (some) =>
    some
      .filter(({ type }) => type === 'assistant')
      .flatMap((entry) => partsOf(entry).filter(({ type }) => type === 'tool_use'));
  const agents = new Set(
    usesOf(entries)
      .filter(({ name }) => name === 'Agent')
      .map(({ id }) => id),
  );
  const heard = entries.filter(({ type }) => type === 'user').flatMap(partsOf);
  const reports = [
    ...heard
      .filter(({ type, text }) => type === 'text' && text.includes('[Subagent hand-back]'))
      .map(({ text }) => text),
    ...heard
      .filter(({ type, tool_use_id: id }) => type === 'tool_result' && agents.has(id))
      .map(({ content }) => textOf(content)),
  ];
  const usedNow = usesOf(entries.slice(entries.findLastIndex(isTurnStart) + 1)).map(({ name }) => name);
  return { reports, usedNow };
}
