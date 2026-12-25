const nameOf = (path) => path.split(/[\\/]/).at(-1);

export const isInstructions = (path) => /^(?:agents|claude)(?:\.local)?\.md$/i.test(nameOf(path));
export const isReadme = (path) => /^readme\.md$/i.test(nameOf(path));
