import { Activity, Cpu, Database, DollarSign, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../api";
import { Shell } from "../components/Shell";
import type { MetricsResponse } from "../schemas";

export function Metrics() {
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);

  useEffect(() => {
    void api.getMetrics().then(setMetrics);
  }, []);

  return (
    <Shell>
      <div className="space-y-8">
        <div>
          <h1 className="font-editorial text-3xl font-semibold">System Metrics</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Live operational telemetry from RequestLog and Lecture pipeline runs.
          </p>
        </div>

        {!metrics ? (
          <p className="text-sm text-[var(--text-secondary)]">Loading metrics...</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                icon: Activity,
                label: "API Latency (p50 / p95)",
                value: `${metrics.p50Ms} ms / ${metrics.p95Ms} ms`,
                sub: `${metrics.totalRequests} logged requests`,
              },
              {
                icon: Database,
                label: "Cache Hit Rate",
                value: `${metrics.cacheHitRate}%`,
                sub: "SHA-256 + promptVersion + langKey",
              },
              {
                icon: ShieldCheck,
                label: "Avg Source Grounding",
                value:
                  metrics.avgGroundingPct !== null
                    ? `${metrics.avgGroundingPct}%`
                    : "—",
                sub: "Terms verified in cited chunk before drop",
              },
              {
                icon: Cpu,
                label: "Avg Pipeline Latency",
                value:
                  metrics.avgLectureMs !== null
                    ? `${metrics.avgLectureMs} ms`
                    : "—",
                sub: `${metrics.doneLectures} / ${metrics.totalLectures} lectures completed`,
              },
              {
                icon: DollarSign,
                label: "Est. Cost / Lecture",
                value:
                  metrics.estimatedCostPerLectureUsd !== null
                    ? `$${metrics.estimatedCostPerLectureUsd.toFixed(5)}`
                    : "—",
                sub: "Computed from token counts & prices.json",
              },
            ].map(({ icon: Icon, label, value, sub }) => (
              <div
                key={label}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-2"
              >
                <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <Icon className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                  <span>{label}</span>
                </div>
                <p className="font-mono-code text-2xl font-semibold">{value}</p>
                <p className="text-xs text-[var(--text-secondary)]">{sub}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </Shell>
  );
}
