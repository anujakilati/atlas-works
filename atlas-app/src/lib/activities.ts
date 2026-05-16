import { supabase } from "@/lib/supabase";
import { publicStorageUrl } from "@/lib/devices";

function formatDbError(err: unknown, fallback: string) {
  const e = err as { message?: string; details?: string; hint?: string };
  const message = [e.message, e.details, e.hint].filter(Boolean).join(" — ") || fallback;
  if (/device_events|camera_activities|PGRST204/i.test(message)) {
    return "Events table needs an update. Run supabase/device_events.sql in Supabase SQL Editor.";
  }
  if (/row-level security|42501|403|permission denied/i.test(message)) {
    return "Database permission denied. Run supabase/device_events.sql in Supabase SQL Editor.";
  }
  return message || fallback;
}

export type CameraActivity = {
  id: string;
  bubbleId: string;
  deviceId: string;
  title: string;
  summary: string;
  incidentType: string;
  riskLevel: string;
  suspicionScore: number;
  clipStoragePath: string | null;
  clipPublicUrl: string | null;
  previewPublicUrl: string | null;
  nemotronReport: Record<string, unknown>;
  createdAt: string;
  deviceName?: string;
};

type DeviceEventRow = {
  id: string;
  bubble: string;
  device: string;
  event_type: string;
  event_subtype: string;
  risk_level: string;
  confidence: number;
  incident_confirmed: boolean;
  metadata: Record<string, unknown> | null;
  created_at: string;
  devices?: { name: string } | { name: string }[] | null;
};

function metaString(meta: Record<string, unknown>, key: string): string {
  const v = meta[key];
  return typeof v === "string" ? v : "";
}

function toActivity(row: DeviceEventRow): CameraActivity {
  const meta = row.metadata ?? {};
  const deviceJoin = row.devices;
  const deviceName = Array.isArray(deviceJoin) ? deviceJoin[0]?.name : deviceJoin?.name;
  const clipPath =
    metaString(meta, "clip_storage_path") ||
    (typeof meta.clip_storage_path === "string" ? meta.clip_storage_path : null);
  const previewPath =
    metaString(meta, "preview_storage_path") ||
    (typeof meta.preview_storage_path === "string" ? meta.preview_storage_path : null);
  const suspicion =
    typeof meta.suspicion_score === "number"
      ? meta.suspicion_score
      : typeof row.confidence === "number"
        ? row.confidence
        : 0;

  return {
    id: row.id,
    bubbleId: row.bubble,
    deviceId: row.device,
    title: metaString(meta, "title") || row.event_type.replace(/_/g, " "),
    summary: metaString(meta, "summary"),
    incidentType: row.event_type,
    riskLevel: row.risk_level ?? "medium",
    suspicionScore: suspicion,
    clipStoragePath: clipPath,
    clipPublicUrl: clipPath ? publicStorageUrl(clipPath) : null,
    previewPublicUrl: previewPath
      ? publicStorageUrl(previewPath)
      : metaString(meta, "preview_url") || null,
    nemotronReport: meta,
    createdAt: row.created_at,
    deviceName,
  };
}

export function formatActivityTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatActivityDay(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
}

export function groupActivitiesByDay(activities: CameraActivity[]) {
  const map = new Map<string, CameraActivity[]>();
  for (const a of activities) {
    const day = formatActivityDay(a.createdAt);
    const list = map.get(day) ?? [];
    list.push(a);
    map.set(day, list);
  }
  return Array.from(map.entries()).map(([day, events]) => ({ day, events }));
}

export async function fetchBubbleActivities(bubbleId: string, limit = 50) {
  const { data, error } = await supabase
    .from("device_events")
    .select(
      "id, bubble, device, event_type, event_subtype, risk_level, confidence, incident_confirmed, metadata, created_at, devices(name)",
    )
    .eq("bubble", bubbleId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(formatDbError(error, "Could not load activity."));
  return (data as DeviceEventRow[]).map(toActivity);
}
