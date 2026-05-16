import { supabase } from "@/lib/supabase";

function formatDbError(err: unknown, fallback: string) {
  const e = err as { message?: string; details?: string; hint?: string };
  const message = [e.message, e.details, e.hint].filter(Boolean).join(" — ") || fallback;
  if (/doors|PGRST204/i.test(message) && /doors/i.test(message)) {
    return "Doors table needs an update. Run supabase/doors.sql in Supabase SQL Editor.";
  }
  if (/row-level security|42501|403|permission denied/i.test(message)) {
    return "Database permission denied. Run supabase/doors.sql in Supabase SQL Editor.";
  }
  return message || fallback;
}

export type Door = {
  id: string;
  bubbleId: string;
  name: string;
  location: string;
  status: "online" | "offline";
  locked: boolean;
  battery: number;
  lastOpened: string | null;
  createdAt: string;
};

type DoorRow = {
  id: string;
  bubble: string;
  name: string;
  location: string;
  status: string;
  locked: boolean;
  battery: number;
  last_opened: string | null;
  created_at: string;
};

export const LOCATION_OPTIONS = [
  "Front door",
  "Back door",
  "Side entrance",
  "Garage",
  "Main entrance",
  "Patio",
  "Basement",
  "Other",
] as const;

function toDoor(row: DoorRow): Door {
  const status = row.status as Door["status"];
  return {
    id: row.id,
    bubbleId: row.bubble,
    name: row.name,
    location: row.location ?? "",
    status: status === "offline" ? "offline" : "online",
    locked: Boolean(row.locked),
    battery: typeof row.battery === "number" ? row.battery : 100,
    lastOpened: row.last_opened,
    createdAt: row.created_at,
  };
}

export async function fetchBubbleDoors(bubbleId: string) {
  const { data, error } = await supabase
    .from("doors")
    .select("id, bubble, name, location, status, locked, battery, last_opened, created_at")
    .eq("bubble", bubbleId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(formatDbError(error, "Could not load doors."));
  return (data as DoorRow[]).map(toDoor);
}

export async function createDoor(bubbleId: string, input: { name: string; location: string }) {
  const name = input.name.trim();
  const location = input.location.trim();
  if (!name) throw new Error("Enter a door name.");
  if (!location) throw new Error("Choose a location.");

  const { data, error } = await supabase
    .from("doors")
    .insert({
      bubble: bubbleId,
      name,
      location,
      status: "online",
      locked: true,
      battery: 100,
    })
    .select("id, bubble, name, location, status, locked, battery, last_opened, created_at")
    .single();

  if (error) throw new Error(formatDbError(error, "Could not add door."));
  return toDoor(data as DoorRow);
}

export async function lockAllBubbleDoors(bubbleId: string) {
  const { data, error } = await supabase
    .from("doors")
    .update({ locked: true })
    .eq("bubble", bubbleId)
    .select("id, bubble, name, location, status, locked, battery, last_opened, created_at")
    .order("created_at", { ascending: true });

  if (error) throw new Error(formatDbError(error, "Could not lock all doors."));
  return (data as DoorRow[]).map(toDoor);
}

export async function setDoorLocked(doorId: string, locked: boolean) {
  const patch: { locked: boolean; last_opened?: string } = { locked };
  if (!locked) {
    patch.last_opened = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from("doors")
    .update(patch)
    .eq("id", doorId)
    .select("id, bubble, name, location, status, locked, battery, last_opened, created_at")
    .single();

  if (error) throw new Error(formatDbError(error, "Could not update door."));
  return toDoor(data as DoorRow);
}

export async function deleteDoor(doorId: string) {
  const { error } = await supabase.from("doors").delete().eq("id", doorId);
  if (error) throw new Error(formatDbError(error, "Could not delete door."));
}
