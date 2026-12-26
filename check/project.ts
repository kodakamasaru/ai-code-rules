import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const NO_COMMIT = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
export const git = (folder: string, ...args: string[]) =>
  execFileSync('git', ['-C', folder, ...args], { encoding: 'utf8', stdio: 'pipe', maxBuffer: 2 ** 30 });
export const names = (output: string) => output.split('\0').filter(Boolean);

export function projectAround(folder: string): string | undefined {
  if (existsSync(join(folder, '.git'))) return folder;
  return dirname(folder) === folder ? undefined : projectAround(dirname(folder));
}

function isCheckedByCi(project: string) {
  const workflows = join(project, '.github/workflows');
  if (!existsSync(workflows)) return false;
  const files = readdirSync(workflows).filter((file) => /\.ya?ml$/.test(file));
  return files.some((file) => readFileSync(join(workflows, file), 'utf8').includes('ai-code-rules'));
}

export function checkedProjectAround(folder: string) {
  const project = projectAround(folder);
  return project && isCheckedByCi(project) ? project : undefined;
}
