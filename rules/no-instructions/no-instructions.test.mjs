import { tryCases } from '../../check/trial.mjs';

tryCases([
  { file: 'AGENTS.md', text: '必ず試験を流す', ci: 'green', asked: true },
  { file: 'app/CLAUDE.md', text: '必ず試験を流す', ci: 'green', asked: true },
  { file: '.claude/rules/a.md', text: '必ず試験を流す', ci: 'green', asked: true },
  { file: 'README.md', text: '必ず試験を流す', ci: 'green', asked: true },
  { file: 'docs/a.md', text: '必ず試験を流す', ci: 'green', asked: false },
]);
