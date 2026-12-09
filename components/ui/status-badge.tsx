import { requestStatuses, type RequestStatus } from "@/lib/requests";

export function StatusBadge({ status }: { status: RequestStatus }) {
  const tone = status === "pending" ? "pending" : status === "completed" || status === "in_progress" ? "success" : "danger";
  return <span className={`request-status request-status-${tone}`}>{requestStatuses[status]}</span>;
}
