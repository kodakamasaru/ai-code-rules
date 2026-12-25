const EXIT = { clean: 0, banned: 1, couldNotRun: 2 };

export function report(findPlaces, advice) {
  try {
    const places = findPlaces();
    if (places.length) console.error(`${places.join('\n')}\n${places.length} 件\n${advice}`);
    process.exitCode = places.length ? EXIT.banned : EXIT.clean;
  } catch (error) {
    console.error(`動かなかった: ${error.message}`);
    process.exitCode = EXIT.couldNotRun;
  }
}
