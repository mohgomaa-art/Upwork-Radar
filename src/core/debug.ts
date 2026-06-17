// Debug-gated logging.
// `import.meta.env.DEV` is replaced at build time by Vite — false in a
// production build, so these calls are dead code and get stripped/no-op,
// preventing job/profile/client data dumps from reaching the console
// in the published extension.
export const DEBUG = import.meta.env.DEV;

export function log(...args: unknown[]): void {
  if (DEBUG) console.log(...args);
}
