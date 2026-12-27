import { spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

const STOP = `stop() { while read -r _ _ to _; do case $to in refs?heads?main) echo "main への直接 push を止めた。枝を作り、PR を出す。" >&2; return 1;; esac; done; }; stop`;
const FIRST_THAT_STOPS = [2, 54]; // https://git-scm.com/docs/githooks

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

const { stdout } = spawnSync('git', ['--version'], { encoding: 'utf8' });
const [major, minor] = (stdout?.match(/\d+/g) ?? [0, 0]).map(Number);
const [firstMajor, firstMinor] = FIRST_THAT_STOPS;
if (major < firstMajor || (major === firstMajor && minor < firstMinor))
  console.log(
    `この git は ${FIRST_THAT_STOPS.join('.')} より古く、main への直接 push を止められない。持ち主に伝え、枝を作って PR を出す。`,
  );
