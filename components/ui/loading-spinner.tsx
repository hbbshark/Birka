export function LoadingSpinner({ label = "Загрузка" }: { label?: string }) {
  return <div className="loading-indicator" role="status" aria-label={label}>
    <span className="loading-spinner" aria-hidden="true" />
  </div>;
}
