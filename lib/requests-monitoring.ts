export const requestsLoadFailureMessage = "[Birka] /requests: Failed to load service requests";

// Only an explicitly enabled Preview drill can interrupt an authenticated guest read.
export function simulateRequestsReadFailure(value: string | undefined) {
  if (process.env.VERCEL_ENV === "preview"
    && process.env.BIRKA_MONITORING_DRILL_ENABLED === "true"
    && value === "read-error") {
    throw new Error("Preview requests read failure drill");
  }
}

// Intentionally no error argument: provider errors can contain private payloads.
export function reportRequestsLoadFailure() {
  console.error(requestsLoadFailureMessage);
}
