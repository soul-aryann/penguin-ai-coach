const LEGACY_AUTH_KEYS = ["coach_jwt_token", "token", "coach_user_email"];

const auth = {
  clearLegacyCredentials(): void {
    if (typeof window !== "undefined") {
      try {
        LEGACY_AUTH_KEYS.forEach((key) => localStorage.removeItem(key));
      } catch {
        // Storage may be unavailable in restricted browser contexts.
      }
    }
  },
};

export default auth;
