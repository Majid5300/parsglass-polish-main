const USER_KEY = "parsglass_user_v1";

export type StoredUser = {
  phone: string;
  name: string;
  family: string;
  role: "admin" | "user";
  createdAt: string;
};

export function getStoredUser(): StoredUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredUser;
  } catch {
    return null;
  }
}

export function setStoredUser(user: StoredUser | null) {
  try {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  } catch { /* ignore */ }
}

export function clearStoredUser() {
  try { localStorage.removeItem(USER_KEY); } catch { /* ignore */ }
}
