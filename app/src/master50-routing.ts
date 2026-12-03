export const MASTER50_REGISTER_PATH = "/register/master50";
export const MASTER50_ONBOARDING_PATH = "/onboarding/master50";

export function isMaster50Enabled(hostname: string, setting?: string) {
  return setting === "1" || (setting === undefined && hostname === "app.trainingapp.run");
}

export function getMaster50Entry(pathname: string, enabled: boolean) {
  if (!enabled) return null;

  const path = pathname.replace(/\/+$/, "");
  if (path === MASTER50_REGISTER_PATH) return "register";
  if (path === MASTER50_ONBOARDING_PATH) return "login";
  return null;
}
