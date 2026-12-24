export const TYPES = {
  feat: 'できる事が増える・変わる',
  fix: '間違った動きを直す',
  refactor: '外の振る舞いを変えずに、形を直す',
  docs: '文書だけ',
  test: '試験だけ',
  chore: '依存・CI・設定など、使う人に見えない物',
};
export const MAX_LENGTH = 72;

const SHAPE = /^(?<type>[a-z]+)(?:\([a-z0-9-]+\))?!?: \S.*$/;

export function titleProblem(title) {
  const match = SHAPE.exec(title);
  if (!match) return '「種類: 中身」の形でない';
  if (!Object.hasOwn(TYPES, match.groups.type)) return `種類「${match.groups.type}」は一覧に無い`;
  if ([...title].length > MAX_LENGTH) return `${MAX_LENGTH} 字を超えている`;
  return null;
}
