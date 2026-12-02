// The one way the tests in tools/ check a result: same() compares as JSON and says what failed; done() ends a test
// file with its line of success, or the count of failures and a failing exit code.

let failed = 0;

export function same(what: string, got: unknown, want: unknown): void {
  const a = JSON.stringify(got);
  const b = JSON.stringify(want);
  if (a !== b) fail(`${what}: got ${a}, wanted ${b}`);
}

export function fail(what: string): void {
  failed += 1;
  console.log(`FAILED ${what}`);
}

export function done(success: string): void {
  console.log(failed === 0 ? success : `${failed} failed.`);
  if (failed > 0) process.exitCode = 1;
}
