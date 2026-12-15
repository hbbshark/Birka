import { requestStatuses, type RequestStatus } from "@/lib/requests";

export function StatusBadge({ status }: { status: RequestStatus }) {
  const tone = status === "cancelled" || status === "paused" ? "danger" : status;
  return <span className={`request-status request-status-${tone}`}>{requestStatuses[status]}</span>;
}
