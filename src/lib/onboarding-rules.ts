/** Onboarding requirements are independent of payment and launch access. */
export function needsOnboardingPhoto(photo: string | null | undefined): boolean {
  const value = photo?.trim();
  if (!value) return true;
  return /^https?:\/\//i.test(value);
}

export function showSupportOffer(paid: boolean, exempt: boolean, trialStartedAt: string | null | undefined = null): boolean {
  return !paid && !exempt && !trialStartedAt;
}

export const TRIAL_DAYS = 7;

/** Restores the profile step when returning from membership after Continue. */
const ONBOARDING_STEP_KEY = "oka_onboarding_step";

export function readStoredOnboardingStep(): number | null {
  try {
    return sessionStorage.getItem(ONBOARDING_STEP_KEY) === "1" ? 1 : null;
  } catch {
    return null;
  }
}

export function writeStoredOnboardingStep(step: number) {
  try {
    sessionStorage.setItem(ONBOARDING_STEP_KEY, String(step));
  } catch {
    /* private mode */
  }
}

export function clearStoredOnboardingStep() {
  try {
    sessionStorage.removeItem(ONBOARDING_STEP_KEY);
  } catch {
    /* private mode */
  }
}

/** True while membership was opened from onboarding Continue (back should return to profile step). */
export function membershipCameFromOnboarding() {
  return readStoredOnboardingStep() === 1;
}

/** Arrival screens run after welcome onboarding for members who have not finished them. */
export function needsArrivalSteps(
  profile: { onboarded_at?: string | null; arrival_completed_at?: string | null } | null | undefined,
): boolean {
  return Boolean(profile?.onboarded_at) && !profile?.arrival_completed_at;
}

/** Paid, exempt, or active-trial members may enter the arrival flow. */
export function canEnterArrival(exempt: boolean, paid: boolean, trialActive: boolean): boolean {
  return exempt || paid || trialActive;
}

export type PostWelcomePath = "/membership" | "/arrival" | "/home";

/** Where to send a member after the welcome steps (gift) when event-return is not pending. */
export function postWelcomePath(offerSupport: boolean, needsArrival: boolean): PostWelcomePath {
  if (offerSupport) return "/membership";
  if (needsArrival) return "/arrival";
  return "/home";
}
