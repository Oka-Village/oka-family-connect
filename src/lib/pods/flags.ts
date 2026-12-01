/** Pods UI is enabled for everyone. Set VITE_PODS_UI=false to hide it again. */
export const PODS_UI_ENABLED = import.meta.env["VITE_PODS_UI"] !== "false";

/** Pod registration and payment are open. Set VITE_POD_REGISTRATION=closed to stop new sign-ups. */
export const PODS_REGISTRATION_OPEN = import.meta.env["VITE_POD_REGISTRATION"] !== "closed";
