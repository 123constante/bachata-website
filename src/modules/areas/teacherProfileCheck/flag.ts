/** The teacher profile check switch (off by default): everything stays as main while it is not 'true'. */
export const isTeacherProfileCheckOn = (): boolean =>
  import.meta.env.VITE_ENABLE_TEACHER_PROFILE_CHECK === 'true';
