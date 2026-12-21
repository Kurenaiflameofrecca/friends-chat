export const MIN_SIGNUP_AGE = 13;
export const MAX_SIGNUP_AGE = 120;

export function calculateAgeFromBirthday(birthday?: string): number | null {
  if (!birthday) return null;
  const parts = birthday.split('-').map((n) => Number(n));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const [year, month, day] = parts;
  const birthDate = new Date(year, month - 1, day);
  if (
    birthDate.getFullYear() !== year ||
    birthDate.getMonth() !== month - 1 ||
    birthDate.getDate() !== day
  ) {
    return null;
  }
  const today = new Date();
  let age = today.getFullYear() - year;
  const monthDiff = today.getMonth() - (month - 1);
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
    age -= 1;
  }
  if (age < 0 || age > 150) return null;
  return age;
}

export function resolveUserAge(user: { age?: number; birthday?: string }): number | null {
  if (typeof user.age === 'number' && Number.isFinite(user.age) && user.age > 0 && user.age <= MAX_SIGNUP_AGE) {
    return Math.floor(user.age);
  }
  return calculateAgeFromBirthday(user.birthday);
}
