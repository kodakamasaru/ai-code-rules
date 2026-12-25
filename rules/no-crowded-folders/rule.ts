import type { Written } from '../../check/rules.ts';

const MOST = 8;

const countedWithItsTest = (name: string) => name.replace(/\.test(?=\.\w+$)/, '');

export const written: Written[] = [
  {
    severity: 'error',
    folder: (names) => new Set(names.map(countedWithItsTest)).size > MOST,
    message: `1 つのフォルダに、ファイルが ${MOST} 個を超えて並んでいる（x.ts と x.test.ts は合わせて 1 個）。仕事ごとのフォルダに分ける。1 つのファイルにまとめて数を減らさない。`,
  },
];
