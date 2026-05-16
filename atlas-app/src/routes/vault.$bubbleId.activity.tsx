import { createFileRoute } from "@tanstack/react-router";
import { Video, Play } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  fetchBubbleActivities,
  formatActivityTime,
  groupActivitiesByDay,
  type CameraActivity,
} from "@/lib/activities";

export const Route = createFileRoute("/vault/$bubbleId/activity")({
  component: ActivityPage,
  head: () => ({
    meta: [
      { title: "Activity — Vault" },
      { name: "description", content: "Full timeline of doors, cameras and AI alerts." },
    ],
  }),
});

type Filter = "all" | "ai" | "cameras";

function riskTone(risk: string) {
  if (risk === "critical" || risk === "high") return "bg-danger/15 text-danger";
  if (risk === "medium") return "bg-gold/15 text-gold";
  return "bg-accent text-muted-foreground";
}

function ActivityClip({
  clipUrl,
  previewUrl,
}: {
  clipUrl: string | null;
  previewUrl: string | null;
}) {
  const [videoOk, setVideoOk] = useState(true);

  if (!clipUrl && !previewUrl) return null;

  let media: ReactNode = null;
  if (clipUrl && videoOk) {
    media = (
      <video
        key={clipUrl}
        src={clipUrl}
        poster={previewUrl ?? undefined}
        controls
        playsInline
        muted
        preload="metadata"
        onError={() => setVideoOk(false)}
        className="aspect-video w-full bg-black object-contain"
      />
    );
  } else if (previewUrl) {
    media = (
      <img
        src={previewUrl}
        alt="Suspicious activity frames"
        className="aspect-video w-full bg-black object-contain"
      />
    );
  }

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-border bg-background/40">
      {media}
      <p className="flex items-center gap-1 px-2 py-1 text-[10px] text-muted-foreground">
        <Play className="h-3 w-3" />
        {clipUrl && videoOk ? "Condensed suspicious clip" : "Keyframe preview"}
      </p>
    </div>
  );
}

function ActivityPage() {
  const { bubbleId } = Route.useParams();
  const [activities, setActivities] = useState<CameraActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  const load = useCallback(() => {
    setLoading(true);
    void fetchBubbleActivities(bubbleId)
      .then((list) => {
        setActivities(list);
        setError(null);
      })
      .catch((err) => {
        setActivities([]);
        setError(err instanceof Error ? err.message : "Could not load activity.");
      })
      .finally(() => setLoading(false));
  }, [bubbleId]);

  useEffect(() => {
    load();
    const id = setInterval(load, 20000);
    return () => clearInterval(id);
  }, [load]);

  const filtered =
    filter === "ai"
      ? activities
      : filter === "cameras"
        ? activities
        : activities;

  const groups = groupActivitiesByDay(filtered);

  return (
    <div className="px-5 pt-12">
      <header>
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Timeline</p>
        <h1 className="mt-1 font-display text-3xl">Activity</h1>
        <p className="mt-2 text-xs text-muted-foreground">
          Live cameras are scanned with YOLO; Nemotron summarizes suspicious clips.
        </p>
      </header>

      <div className="mt-5 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {(
          [
            ["all", "All"],
            ["ai", "AI alerts"],
            ["cameras", "Cameras"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`shrink-0 rounded-full border px-4 py-1.5 text-xs ${
              filter === key
                ? "border-transparent bg-gradient-gold text-gold-foreground shadow-gold"
                : "border-border bg-card text-muted-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
      {loading ? <p className="mt-6 text-sm text-muted-foreground">Loading activity…</p> : null}

      {!loading && !error && activities.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">
          No AI alerts yet. Keep a camera live on /device/live — the monitor analyzes each live feed.
        </p>
      ) : null}

      <div className="mt-6 space-y-7">
        {groups.map((g) => (
          <section key={g.day}>
            <h2 className="mb-3 text-xs uppercase tracking-[0.2em] text-muted-foreground">{g.day}</h2>
            <ol className="relative space-y-3 border-l border-border pl-5">
              {g.events.map((e) => {
                const who =
                  e.deviceName ??
                  (typeof e.nemotronReport?.person_behavior === "string"
                    ? e.nemotronReport.person_behavior
                    : e.incidentType.replace(/_/g, " "));
                return (
                  <li key={e.id} className="relative">
                    <span className="absolute -left-[27px] top-3 h-2 w-2 rounded-full bg-gold" />
                                    <div className="rounded-2xl border border-border bg-card p-3">
                      <div className="flex items-start gap-3">
                        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${riskTone(e.riskLevel)}`}>
                          <Video className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm">{e.title}</p>
                          <p className="text-xs text-muted-foreground">{who}</p>
                          {e.summary ? (
                            <p className="mt-1 text-xs text-foreground/80">{e.summary}</p>
                          ) : null}
                          <p className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                            {e.riskLevel} · {Math.round(e.suspicionScore * 100)}% suspicion
                          </p>
                        </div>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {formatActivityTime(e.createdAt)}
                        </span>
                      </div>
                      <ActivityClip clipUrl={e.clipPublicUrl} previewUrl={e.previewPublicUrl} />
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}
