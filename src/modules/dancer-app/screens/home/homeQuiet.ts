/** Quieter Home rows (rate invite). ON only when VITE_ENABLE_HOME_QUIET is exactly 'true'. Read at call time so tests can stub env. */
export const HOME_QUIET_ENABLED = (): boolean => import.meta.env.VITE_ENABLE_HOME_QUIET === 'true';
