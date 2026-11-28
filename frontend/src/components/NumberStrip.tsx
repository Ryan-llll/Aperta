// A short row of numbers with labels, used at the top of Library and Progress.
export function NumberStrip({ items }: { items: Array<{ label: string; value: number }> }) {
  return (
    <dl className="flex flex-wrap gap-x-10 gap-y-3">
      {items.map((n) => (
        <div key={n.label}>
          <dt className="text-sm muted">{n.label}</dt>
          <dd className="font-editorial text-2xl font-semibold">{n.value}</dd>
        </div>
      ))}
    </dl>
  );
}
