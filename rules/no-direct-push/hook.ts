import { spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

const STOP = `stop() { while read -r _ _ to _; do case $to in refs?heads?main) echo "main への直接 push を止めた。枝を作り、PR を出す。" >&2; return 1;; esac; done; }; stop`;
const TRIAL = '-c hook.trial.event=pre-push -c hook.trial.command=true hook run pre-push'; // https://git-scm.com/docs/git-hook

const { CLAUDE_ENV_FILE: file, GIT_CONFIG_COUNT: already = '0' } = process.env;
if (!file) throw new Error('CLAUDE_ENV_FILE が無く、main への push を git に止めさせる設定を渡せない');

const event = Number(already);
const command = event + 1;
appendFileSync(
  file,
  `export GIT_CONFIG_COUNT=${command + 1}
export GIT_CONFIG_KEY_${event}=hook.no-direct-push.event
export GIT_CONFIG_VALUE_${event}=pre-push
export GIT_CONFIG_KEY_${command}=hook.no-direct-push.command
export GIT_CONFIG_VALUE_${command}='${STOP}'
`,
);

if (spawnSync('git', TRIAL.split(' ')).status !== 0)
  console.log(
    'この git は古く、main への直接 push を機械が止めない。git 2.54 以上なら止まる。それまでは、枝を作って PR を出す。',
  );
