import { projectAround } from '../../check/project.ts';
import { namesAdded } from './names.ts';
import { lookUp } from './npm.ts';

const { BASE = '', BODY = '' } = process.env;
const linked = new Set([...BODY.matchAll(/https:\/\/www\.npmjs\.com\/package\/([@\w./~-]+)/g)].map(([, name]) => name));

try {
  const root = projectAround(process.cwd());
  if (!root) throw new Error('リポジトリの中ではない');
  const added = [...new Set(namesAdded(root, BASE))];
  const seen = await Promise.all(added.map(lookUp));
  const doubtful = seen.filter(
    ({ name, verdict }) => verdict !== 'known' && !(['rare', 'lookalike'].includes(verdict) && linked.has(name)),
  );
  if (doubtful.length)
    console.log(
      `::error::確かめが要る部品が足されている\n${doubtful.map(({ facts }) => facts).join('\n\n')}\n\nこの名前でよいと持ち主が言ったら、PR の本文に https://www.npmjs.com/package/<名前> を書く。npm に無い名前と、確かめられなかった名前は、書いても通らない。`,
    );
  else console.log(`足された名前は ${added.length} 個。問題なし`);
  process.exitCode = doubtful.some(({ verdict }) => verdict === 'unverified') ? 2 : doubtful.length ? 1 : 0;
} catch (error) {
  console.error(`検査が動かなかった。緑ではない。\n${error instanceof Error ? error.message : error}`);
  process.exitCode = 2;
}
