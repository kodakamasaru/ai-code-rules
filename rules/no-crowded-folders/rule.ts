import type { Written } from '../../check/rules.ts';

const MOST = 8;

const CODE = /\.[cm]?[jt]sx?$/;
const TEST = /\.test\.[cm]?[jt]sx?$/;

function withoutPairedTests(names: string[]) {
  const sources = new Set(names.filter((name) => !TEST.test(name)).map((name) => name.replace(CODE, '')));
  return names.filter((name) => !TEST.test(name) || !sources.has(name.replace(TEST, '')));
}

export const written: Written[] = [
  {
    severity: 'error',
    folder: (names) => withoutPairedTests(names).length > MOST,
    message: `1 つのフォルダに、ファイルが ${MOST} 個を超えて並んでいる（x.ts と x.test.ts は合わせて 1 個）。仕事ごとのフォルダに分ける。1 つのファイルにまとめて数を減らさない。`,
  },
];
