const KINDS = { 文書: /\.md$|^docs\//, 試験: /\.test\.[cm]?[jt]sx?$|^(?:test|cases)\// };
const OTHER = 'そのほか';
const ANYTHING = [...Object.keys(KINDS), OTHER];

export const TYPES = {
  feat: { means: 'できる事が増える・変わる', touches: ANYTHING },
  fix: { means: '間違った動きを直す', touches: ANYTHING },
  refactor: { means: '外の振る舞いを変えずに、形を直す', touches: ['文書', OTHER] },
  docs: { means: '文書だけ', touches: ['文書'] },
  test: { means: '試験だけ', touches: ['試験'] },
  chore: { means: '依存・CI・設定など、使う人に見えない物', touches: ANYTHING },
};
export const MAX_LENGTH = 72;

const SHAPE = /^(?<type>[a-z]+)(?:\([a-z0-9-]+\))?!?: \S.*$/;
const kindOf = (file) => Object.keys(KINDS).find((kind) => KINDS[kind].test(file)) ?? OTHER;

export function titleProblem(title, changedFiles) {
  const type = SHAPE.exec(title)?.groups.type;
  if (!type) return '「種類: 中身」の形でない';
  if (!Object.hasOwn(TYPES, type)) return `種類「${type}」は一覧に無い`;
  if ([...title].length > MAX_LENGTH) return `${MAX_LENGTH} 字を超えている`;
  const outside = changedFiles.find((file) => !TYPES[type].touches.includes(kindOf(file)));
  return outside ? `${type} なのに ${outside} が変わっている` : null;
}
