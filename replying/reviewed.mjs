import { spawnSync } from 'node:child_process';

const PULL = /github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)/g;
const PASSED = /^\s*審査済み ([0-9a-f]{7,40}) マージしてよい\s*$/gm;
const asksMerge = (line) => /マージ/.test(line) && /お願い|できます|してよい/.test(line) && !/待って/.test(line);

function headOf(repo, number) {
  const args = ['pr', 'view', number, '-R', repo, '--json', 'headRefOid', '-q', '.headRefOid'];
  const { status, stdout } = spawnSync('gh', args, { encoding: 'utf8', timeout: 8000 });
  return status === 0 ? stdout.trim() : '';
}

export function notReviewed(reply, reports, head = headOf) {
  const links = reply
    .split('\n')
    .filter(asksMerge)
    .flatMap((line) => [...line.matchAll(PULL)]);
  const pulls = new Map(links.map(([url, repo, number]) => [url, [repo, number]]));
  const passed = reports.flatMap((report) => [...report.matchAll(PASSED)].map(([, sha]) => sha));
  return [...pulls.values()].flatMap(([repo, number]) => {
    const sha = head(repo, number);
    if (!sha) return [`${repo} #${number}：今の先頭を GitHub で確かめられない`];
    return passed.some((seen) => sha.startsWith(seen))
      ? []
      : [`${repo} #${number}：今の先頭 ${sha.slice(0, 7)} は審査されていない`];
  });
}
