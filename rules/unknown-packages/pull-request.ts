import { namesAdded, withoutOwn } from './names.ts';
import { lookUp } from './npm.ts';

const asOneMessage = (text: string) => text.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A'); // https://github.com/actions/toolkit/blob/main/packages/core/src/command.ts

try {
  const added = withoutOwn(process.cwd(), [...new Set(namesAdded(process.cwd(), 'HEAD^1'))]);
  const doubtful = (await Promise.all(added.map(lookUp))).filter(({ verdict }) => verdict !== 'known');
  const facts = doubtful.map((seen) => seen.facts).join('\n\n');
  if (doubtful.length)
    console.log(
      `::error::${asOneMessage(`持ち主の確かめが要る部品が足されている。出どころ・使われている数・似た名前と、https://www.npmjs.com/package/<名前> の頁を見て、入れてよいかを決める。よければ、持ち主が赤のままマージする。「確かめられなかった」だけの時は、流し直す。\n\n${facts}`)}`,
    );
  else console.log(`足された名前は ${added.length} 個。問題なし`);
  process.exitCode = doubtful.some(({ verdict }) => verdict === 'unverified') ? 2 : doubtful.length ? 1 : 0;
} catch (error) {
  console.error(`検査が動かなかった。緑ではない。\n${error instanceof Error ? error.message : error}`);
  process.exitCode = 2;
}
