/** The teacher profile check switch (off by default): everything stays as main while it is not 'true'. Remove by 2026-12-29. */
export const isTeacherProfileCheckOn = (): boolean =>
  import.meta.env.VITE_ENABLE_TEACHER_PROFILE_CHECK === 'true';

/** Teacher role at sign-up switch (off by default): after the profile check saves, list the new teacher. Remove by 2026-12-29. */
export const isTeacherRoleSignupOn = (): boolean =>
  import.meta.env.VITE_ENABLE_TEACHER_ROLE_SIGNUP === 'true';
