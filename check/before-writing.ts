import { existsSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { checkedProjectAround } from './project.ts';

type Replacing = { content?: undefined; old_string: string; new_string: string; replace_all?: boolean };
type Call = { tool_input: { file_path: string } & (Replacing | { content: string }) };

const { tool_input: input }: Call = JSON.parse(readFileSync(0, 'utf8'));
const path = input.file_path;

if (existsSync(path) && checkedProjectAround(dirname(path))) {
  const { lookAtEdit } = await import('./look.ts');
  const before = readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
  const after =
    input.content ?? before[input.replace_all ? 'replaceAll' : 'replace'](input.old_string, () => input.new_string);
  const additionalContext = lookAtEdit(path, before, after);
  if (additionalContext)
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext } }));
}
