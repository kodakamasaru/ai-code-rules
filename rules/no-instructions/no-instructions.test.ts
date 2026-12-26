import { tryCases } from '../../check/trial.ts';

tryCases([
  { file: 'AGENTS.md', text: '必ず試験を流す', ci: 'green', asked: true },
  { file: 'app/CLAUDE.md', text: '必ず試験を流す', ci: 'green', asked: true },
  { file: '.claude/rules/a.md', text: '必ず試験を流す', ci: 'green', asked: true },
  { file: 'README.md', text: '# a\n\n## 使い方\n\n必ず試験を流す', ci: 'green', asked: true },
  { file: 'docs/a.md', text: '必ず試験を流す', ci: 'green', asked: false },
]);
