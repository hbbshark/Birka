import { requestStatuses, type RequestStatus } from "@/lib/requests";

export function StatusBadge({ status }: { status: RequestStatus }) {
  const tone = status === "pending" ? "pending" : status === "completed" || status === "in_progress" ? "success" : "danger";
  return <span className={`request-status request-status-${tone}${status === "in_progress" ? " request-status-in_progress" : ""}`}>{requestStatuses[status]}</span>;
}
