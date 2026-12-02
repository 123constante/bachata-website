// The email the person last signed in with, remembered on this device.
// Returns "" when nothing is saved or storage is unavailable (private mode, blocked).
export function readLastAuthEmail(): string {
  try {
    return localStorage.getItem("auth_last_email") || "";
  } catch {
    return "";
  }
}
