type Found = { package: { name: string }; downloads: { weekly: number } };
type Used = [name: string, weekly: number];
type Verdict = 'known' | 'rare' | 'lookalike' | 'missing' | 'unverified';
export type Seen = { name: string; verdict: Verdict; facts: string };

const POPULAR_WEEKLY = 15_000; // https://ldklab.github.io/assets/papers/nss20-typogard.pdf
const FAR_MORE = 10;
const COUNTS = 'https://api.npmjs.org/downloads/point/last-week';
const AT_ONCE = 128; // https://github.com/npm/registry/blob/main/docs/download-counts.md
const ANSWER_WITHIN_MS = 5_000;
const LETTERS = [...'abcdefghijklmnopqrstuvwxyz0123456789-_.'];

async function get<Answer>(url: string): Promise<Answer | undefined> {
  const response = await fetch(url, { signal: AbortSignal.timeout(ANSWER_WITHIN_MS) }).catch((error) => {
    throw new Error(`${new URL(url).host} につながらない：${error.cause?.code ?? error.name}`);
  });
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`${new URL(url).host} が ${response.status} を返した`);
  return response.json() as Promise<Answer>;
}

const lastPart = (name: string) => name.split('/').at(-1) ?? name;
const times = (weekly?: number) => (weekly === undefined ? '分からない' : `週 ${weekly.toLocaleString('en')} 回`);

async function search(name: string): Promise<Used[]> {
  const url = `https://registry.npmjs.org/-/v1/search?size=20&text=${encodeURIComponent(name)}`;
  const answer = await get<{ objects: Found[] }>(url);
  return (answer?.objects ?? []).map((found) => [found.package.name, found.downloads.weekly]);
}

function oneLetterApart(name: string) {
  const cuts = Array.from({ length: name.length + 1 }, (_, at) => [name.slice(0, at), name.slice(at)]);
  const apart = cuts.flatMap(([left, right]) => [
    left + right.slice(1),
    left + right.slice(1, 2) + right.slice(0, 1) + right.slice(2),
    ...LETTERS.flatMap((letter) => [left + letter + right, left + letter + right.slice(1)]),
  ]);
  return [...new Set(apart)].filter((each) => each !== name && /^[a-z0-9][\w.-]*$/.test(each));
}

const countOf = async (name: string) => (await get<{ downloads: number }>(`${COUNTS}/${name}`))?.downloads;

async function usedAround(name: string): Promise<Used[]> {
  const others = oneLetterApart(name);
  const size = AT_ONCE - 1;
  const groups = Array.from({ length: Math.ceil(others.length / size) }, (_, at) => [
    name,
    ...others.slice(at * size, (at + 1) * size),
  ]);
  const answers = await Promise.all(
    groups.map((group) => get<Record<string, { downloads: number } | null>>(`${COUNTS}/${group.join(',')}`)),
  );
  return answers.flatMap((answer) =>
    Object.entries(answer ?? {}).flatMap(([each, used]): Used[] =>
      used && each !== name ? [[each, used.downloads]] : [],
    ),
  );
}

async function lookalikes(name: string, found: Used[], weekly: number) {
  const namesake = ([other]: Used) =>
    other !== name && [lastPart(other), other.split('/')[0].slice(1)].includes(lastPart(name));
  const apart = name.startsWith('@') ? [] : await usedAround(name);
  return [...found.filter(namesake), ...apart]
    .filter(([, used]) => used >= POPULAR_WEEKLY && used >= weekly * FAR_MORE)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3)
    .map(([other, used]) => `${other}（${times(used)}）`);
}

async function lookCloser(name: string, found: Used[], weekly?: number): Promise<Seen> {
  const latest = await get<{ repository?: string | { url: string } }>(
    `https://registry.npmjs.org/${name.replace('/', '%2f')}/latest`,
  );
  const similar = await lookalikes(name, found, weekly ?? 0).catch((error: Error) => error);
  const source = typeof latest?.repository === 'object' ? latest.repository.url : latest?.repository;
  const facts = [
    name,
    `- 公式の出どころ：${latest ? (source ?? '書いていない') : 'npm に無い名前'}`,
    `- 使われている数：${times(weekly)}`,
    `- そっくりで桁違いに使われている名前：${similar instanceof Error ? `確かめられなかった（${similar.message}）` : similar.join('、') || '無い'}`,
  ].join('\n');
  if (!latest) return { name, verdict: 'missing', facts };
  return { name, verdict: Array.isArray(similar) && similar.length ? 'lookalike' : 'rare', facts };
}

export async function lookUp(name: string): Promise<Seen> {
  try {
    const found = await search(name);
    const listed = found.find(([each]) => each === name)?.[1];
    const weekly = listed ?? (await countOf(name).catch(() => undefined));
    if (weekly !== undefined && weekly >= POPULAR_WEEKLY) return { name, verdict: 'known', facts: '' };
    return await lookCloser(name, found, weekly);
  } catch (error) {
    return { name, verdict: 'unverified', facts: `${name}\n- 確かめられなかった：${(error as Error).message}` };
  }
}
