export function InfoCard({ title, children, tone = "neutral" }: {
  title: string; children: React.ReactNode; tone?: "neutral" | "success" | "danger";
}) {
  return <section className={`kit-card kit-card-${tone}`}>
    <h2>{title}</h2><p>{children}</p>
  </section>;
}
