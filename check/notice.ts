import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function noticeFor(session: string) {
  const { CLAUDE_PLUGIN_DATA: folder } = process.env;
  if (!folder) throw new Error('CLAUDE_PLUGIN_DATA が無く、伝えたかどうかを覚えられない');
  const told = join(folder, 'told', session);
  return {
    isTold: () => existsSync(told),
    tell(fix: string) {
      if (existsSync(told)) return '';
      mkdirSync(join(folder, 'told'), { recursive: true });
      writeFileSync(told, '');
      return `書いた物の検査は、ここでは動かない。${fix}。それまでは、PR の検査だけが見る。`;
    },
  };
}
