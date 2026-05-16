import { createFileRoute, Link } from "@tanstack/react-router";
import { Lock, Unlock, Wifi, Battery, Bell, UserPlus, ChevronRight, ShieldCheck, Video, Plus, ChevronLeft, Trash2 } from "lucide-react";
import { AddMemberDialog } from "@/components/bubbles/AddMemberDialog";
import { AddDeviceDialog } from "@/components/devices/AddDeviceDialog";
import { AddDoorDialog } from "@/components/doors/AddDoorDialog";
import { fetchBubbleDevices } from "@/lib/devices";
import { deleteDoor, fetchBubbleDoors, lockAllBubbleDoors, setDoorLocked, type Door } from "@/lib/doors";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useCallback, useEffect, useRef, useState } from "react";
import lockHero from "@/assets/lock-hero.jpg";
import { fetchBubble, type BubbleType } from "@/lib/bubbles";
import { bubbleTypeConfig } from "@/components/bubbles/bubble-styles";

export const Route = createFileRoute("/vault/$bubbleId/")({
  component: VaultHomePage,
  head: () => ({
    meta: [{ title: "Vault" }],
  }),
});

function VaultHomePage() {
  const { bubbleId } = Route.useParams();
  const [doors, setDoors] = useState<Door[]>([]);
  const [activeDoor, setActiveDoor] = useState<Door | null>(null);
  const [doorsLoading, setDoorsLoading] = useState(true);
  const [lockBusy, setLockBusy] = useState(false);
  const [lockAllBusy, setLockAllBusy] = useState(false);
  const [bubbleName, setBubbleName] = useState("Your bubble");
  const [bubbleType, setBubbleType] = useState<BubbleType>("house");
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [addDeviceOpen, setAddDeviceOpen] = useState(false);
  const [addDoorOpen, setAddDoorOpen] = useState(false);
  const [deleteDoorOpen, setDeleteDoorOpen] = useState(false);
  const [doorActionError, setDoorActionError] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deviceCount, setDeviceCount] = useState(0);

  const loadDoors = useCallback(() => {
    setDoorsLoading(true);
    void fetchBubbleDoors(bubbleId)
      .then((list) => {
        setDoors(list);
        setActiveDoor((prev) => {
          if (prev && list.some((d) => d.id === prev.id)) {
            return list.find((d) => d.id === prev.id) ?? list[0] ?? null;
          }
          return list[0] ?? null;
        });
      })
      .catch(() => {
        setDoors([]);
        setActiveDoor(null);
      })
      .finally(() => setDoorsLoading(false));
  }, [bubbleId]);

  useEffect(() => {
    void fetchBubble(bubbleId)
      .then((b) => {
        setBubbleName(b.name);
        setBubbleType(b.type);
      })
      .catch(() => {
        setBubbleName("Your bubble");
      });
    void fetchBubbleDevices(bubbleId)
      .then((d) => setDeviceCount(d.length))
      .catch(() => setDeviceCount(0));
    loadDoors();
  }, [bubbleId, loadDoors]);

  const handleLockAll = () => {
    if (lockAllBusy || lockBusy || deleteBusy || doors.length === 0) return;
    setLockAllBusy(true);
    setDoorActionError(null);
    void lockAllBubbleDoors(bubbleId)
      .then((updated) => {
        setDoors(updated);
        setActiveDoor((prev) => {
          if (!prev) return updated[0] ?? null;
          return updated.find((d) => d.id === prev.id) ?? updated[0] ?? null;
        });
      })
      .catch((err) => {
        setDoorActionError(err instanceof Error ? err.message : "Could not lock all doors.");
      })
      .finally(() => setLockAllBusy(false));
  };

  const handleLockToggle = () => {
    if (!activeDoor || lockBusy || lockAllBusy) return;
    const nextLocked = !activeDoor.locked;
    setLockBusy(true);
    void setDoorLocked(activeDoor.id, nextLocked)
      .then((updated) => {
        setActiveDoor(updated);
        setDoors((list) => list.map((d) => (d.id === updated.id ? updated : d)));
      })
      .catch(() => undefined)
      .finally(() => setLockBusy(false));
  };

  const handleDeleteDoor = () => {
    if (!activeDoor || deleteBusy) return;
    setDeleteBusy(true);
    setDoorActionError(null);
    void deleteDoor(activeDoor.id)
      .then(() => {
        const remaining = doors.filter((d) => d.id !== activeDoor.id);
        setDoors(remaining);
        setActiveDoor(remaining[0] ?? null);
        setDeleteDoorOpen(false);
      })
      .catch((err) => {
        setDoorActionError(err instanceof Error ? err.message : "Could not delete door.");
      })
      .finally(() => setDeleteBusy(false));
  };

  const typeLabel = bubbleTypeConfig[bubbleType].label;

  return (
    <div className="px-5 pt-12">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <Link
            to="/"
            className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground"
          >
            <ChevronLeft className="h-3 w-3" /> All bubbles
          </Link>
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{typeLabel}</p>
          <h1 className="mt-1 truncate font-display text-3xl leading-none">{bubbleName}</h1>
        </div>
        <button className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full border border-border bg-card">
          <Bell className="h-4 w-4" />
          <span className="absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-full bg-gold" />
        </button>
      </header>

      <section className="relative mt-6 overflow-hidden rounded-3xl border border-border bg-card shadow-soft">
        <div className="relative h-64">
          <img
            src={lockHero}
            alt="Front door smart lock"
            className="absolute inset-0 h-full w-full object-cover opacity-90"
            width={1024}
            height={1280}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-card via-card/30 to-transparent" />
          <div className="absolute left-5 top-5 flex flex-col items-start gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`relative h-2 w-2 rounded-full ${activeDoor?.locked !== false ? "bg-success" : "bg-danger"}`}
              >
                <span
                  className={`absolute inset-0 rounded-full ${activeDoor?.locked !== false ? "pulse-ring" : ""}`}
                />
              </span>
              <span className="text-xs uppercase tracking-wider text-foreground/80">
                {activeDoor?.locked !== false ? "Secured" : "Unlocked"}
              </span>
            </div>
            {!doorsLoading && doors.length > 0 ? (
              <button
                type="button"
                onClick={handleLockAll}
                disabled={lockAllBusy || lockBusy || deleteBusy}
                className="inline-flex items-center gap-1.5 rounded-full border border-foreground/20 bg-card/80 px-3 py-1.5 text-[11px] font-medium text-foreground/90 backdrop-blur-sm transition hover:border-gold hover:bg-card disabled:opacity-50"
              >
                <Lock className="h-3.5 w-3.5 shrink-0" />
                {lockAllBusy ? "Locking…" : "Lock all"}
              </button>
            ) : null}
          </div>
          <div className="absolute right-5 top-5 flex items-center gap-3 text-xs text-foreground/70">
            <span className="inline-flex items-center gap-1">
              <Battery className="h-3.5 w-3.5" />
              {activeDoor?.battery ?? "—"}%
            </span>
            <span className="inline-flex items-center gap-1">
              <Wifi className="h-3.5 w-3.5" />
              {activeDoor?.status === "online" ? "Online" : "Offline"}
            </span>
          </div>
        </div>

        <div className="p-5 pt-2">
          {doorsLoading ? (
            <p className="text-sm text-muted-foreground">Loading entrances…</p>
          ) : (
            <>
              <div className="mb-3 flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {doors.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setActiveDoor(d)}
                    className={`shrink-0 rounded-full border px-3 py-1.5 text-xs transition ${
                      d.id === activeDoor?.id
                        ? "border-transparent bg-gradient-gold text-gold-foreground shadow-gold"
                        : "border-border bg-background/60 text-muted-foreground"
                    }`}
                  >
                    {d.name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setAddDoorOpen(true)}
                  aria-label="Add door"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-dashed border-border/80 bg-background/60 text-muted-foreground transition hover:border-gold hover:bg-gold/10 hover:text-gold"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              {doorActionError ? (
                <p className="mb-2 text-xs text-danger">{doorActionError}</p>
              ) : null}

              {activeDoor ? (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                        {activeDoor.location}
                      </p>
                      <h2 className="mt-1 font-display text-3xl">{activeDoor.name}</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteDoorOpen(true)}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border bg-background/60 text-muted-foreground transition hover:border-danger hover:text-danger"
                      aria-label={`Delete ${activeDoor.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <SlideToLock
                    locked={activeDoor.locked}
                    disabled={lockBusy || lockAllBusy || deleteBusy}
                    onToggle={handleLockToggle}
                  />
                </>
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">Tap + to add your first entrance</p>
              )}
            </>
          )}
        </div>
      </section>

      <section className="mt-5 grid grid-cols-2 gap-3">
        <QuickAction
          icon={UserPlus}
          title="Add member"
          subtitle="Share invite code"
          onClick={() => setAddMemberOpen(true)}
        />
        <QuickAction
          icon={Video}
          title="Live view"
          subtitle={deviceCount === 1 ? "1 camera" : `${deviceCount} cameras`}
          bubbleId={bubbleId}
          to="camera"
        />
        <QuickAction
          icon={ShieldCheck}
          title="Guardian"
          subtitle="3 rules active"
          bubbleId={bubbleId}
          to="commands"
          accent
        />
        <QuickAction
          icon={Plus}
          title="Add device"
          subtitle="Pair camera"
          onClick={() => setAddDeviceOpen(true)}
        />
      </section>

      <AddMemberDialog
        bubbleId={bubbleId}
        bubbleName={bubbleName}
        open={addMemberOpen}
        onOpenChange={setAddMemberOpen}
      />

      <AddDeviceDialog
        bubbleId={bubbleId}
        bubbleName={bubbleName}
        open={addDeviceOpen}
        onOpenChange={setAddDeviceOpen}
        onDeviceAdded={() => setDeviceCount((n) => n + 1)}
      />

      <AddDoorDialog
        bubbleId={bubbleId}
        bubbleName={bubbleName}
        open={addDoorOpen}
        onOpenChange={setAddDoorOpen}
        onDoorAdded={(door) => {
          setDoors((list) => [...list, door]);
          setActiveDoor(door);
          setDoorActionError(null);
        }}
      />

      <AlertDialog open={deleteDoorOpen} onOpenChange={setDeleteDoorOpen}>
        <AlertDialogContent className="border-border bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-xl">Delete entrance?</AlertDialogTitle>
            <AlertDialogDescription>
              {activeDoor
                ? `“${activeDoor.name}” will be removed from ${bubbleName}. This cannot be undone.`
                : "This entrance will be removed."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteBusy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteBusy}
              className="bg-danger text-white hover:bg-danger/90"
              onClick={(e) => {
                e.preventDefault();
                handleDeleteDoor();
              }}
            >
              {deleteBusy ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <section className="mt-6">
        <div className="mb-3 flex items-end justify-between">
          <h3 className="font-display text-2xl">Today</h3>
          <Link
            to="/vault/$bubbleId/activity"
            params={{ bubbleId }}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground"
          >
            View all <ChevronRight className="h-3 w-3" />
          </Link>
        </div>
        <ul className="space-y-2">
          <ActivityRow time="9:42 AM" title="Front door unlocked" who="Hanna · fingerprint" tone="success" />
          <ActivityRow time="8:15 AM" title="Motion detected" who="Backyard camera" tone="muted" />
          <ActivityRow time="7:03 AM" title="Unknown face flagged" who="Doorbell · AI alert" tone="danger" />
        </ul>
      </section>
    </div>
  );
}

const THUMB_SIZE = 48;
const SLIDE_THRESHOLD = 0.85;

function SlideToLock({
  locked,
  disabled,
  onToggle,
}: {
  locked: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);
  const offsetRef = useRef(0);
  const [maxOffset, setMaxOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const draggingRef = useRef(false);
  const dragStart = useRef({ x: 0, offset: 0 });

  const measure = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const trackInset = 4;
    const next = Math.max(0, track.clientWidth - THUMB_SIZE - trackInset * 2);
    setMaxOffset(next);
  }, []);

  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);

  const setSlideOffset = useCallback((value: number) => {
    offsetRef.current = value;
    setOffset(value);
  }, []);

  useEffect(() => {
    setSlideOffset(locked ? 0 : maxOffset);
  }, [locked, maxOffset, setSlideOffset]);

  const progress = maxOffset > 0 ? offset / maxOffset : 0;

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    setDragging(true);
    dragStart.current = { x: e.clientX, offset };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current) return;
    const delta = e.clientX - dragStart.current.x;
    const next = Math.max(0, Math.min(maxOffset, dragStart.current.offset + delta));
    setSlideOffset(next);
  };

  const finishDrag = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);

    const currentProgress = maxOffset > 0 ? offsetRef.current / maxOffset : 0;
    const shouldUnlock = locked && currentProgress >= SLIDE_THRESHOLD;
    const shouldLock = !locked && currentProgress <= 1 - SLIDE_THRESHOLD;

    if (shouldUnlock || shouldLock) {
      onToggle();
    } else {
      setSlideOffset(locked ? 0 : maxOffset);
    }
  };

  return (
    <div
      ref={trackRef}
      className={`relative mt-5 h-14 w-full overflow-hidden rounded-2xl border border-border bg-background/40 touch-none select-none transition-shadow ${
        locked ? "" : "ring-gold"
      } ${disabled ? "pointer-events-none opacity-60" : ""}`}
    >
      <div
        className="absolute inset-y-1 left-1 rounded-xl bg-gradient-gold/25"
        style={{
          width: offset + THUMB_SIZE,
          transition: dragging ? "none" : "width 0.35s cubic-bezier(0.34, 1.2, 0.64, 1)",
        }}
      />
      <span
        className="pointer-events-none absolute inset-0 flex items-center justify-center text-center font-medium"
        style={{
          opacity: 1 - progress * 0.65,
          transition: dragging ? "none" : "opacity 0.25s ease",
        }}
      >
        {locked ? "Slide to unlock" : "Slide to lock"}
      </span>
      <button
        type="button"
        data-thumb
        aria-label={locked ? "Slide to unlock" : "Slide to lock"}
        className="absolute top-1 left-1 z-10 grid h-12 w-12 cursor-grab place-items-center rounded-xl bg-gradient-gold text-gold-foreground shadow-gold active:cursor-grabbing active:scale-95"
        style={{
          transform: `translateX(${offset}px)`,
          transition: dragging ? "none" : "transform 0.35s cubic-bezier(0.34, 1.2, 0.64, 1)",
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onLostPointerCapture={finishDrag}
      >
        {locked ? <Lock className="h-5 w-5" /> : <Unlock className="h-5 w-5" />}
      </button>
    </div>
  );
}

function QuickAction({
  icon: Icon,
  title,
  subtitle,
  bubbleId,
  to,
  accent,
  onClick,
  className,
}: {
  icon: typeof Lock;
  title: string;
  subtitle: string;
  bubbleId?: string;
  to?: "camera" | "commands";
  accent?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  const inner = (
    <div
      className={`relative h-full overflow-hidden rounded-2xl border border-border p-4 ${
        accent ? "bg-gradient-gold text-gold-foreground" : "bg-card"
      }`}
    >
      <Icon className="h-5 w-5" strokeWidth={1.8} />
      <p className="mt-6 text-sm font-medium">{title}</p>
      <p className={`text-xs ${accent ? "text-gold-foreground/70" : "text-muted-foreground"}`}>{subtitle}</p>
    </div>
  );

  if (to === "camera" && bubbleId) {
    return (
      <Link to="/vault/$bubbleId/camera" params={{ bubbleId }}>
        {inner}
      </Link>
    );
  }
  if (to === "commands" && bubbleId) {
    return (
      <Link to="/vault/$bubbleId/commands" params={{ bubbleId }}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" className={`text-left ${className ?? ""}`} onClick={onClick}>
      {inner}
    </button>
  );
}

function ActivityRow({
  time,
  title,
  who,
  tone,
}: {
  time: string;
  title: string;
  who: string;
  tone: "success" | "danger" | "muted";
}) {
  const dot = tone === "success" ? "bg-success" : tone === "danger" ? "bg-danger" : "bg-muted-foreground";
  return (
    <li className="flex items-center gap-3 rounded-2xl border border-border bg-card/60 p-3">
      <span className={`h-2 w-2 rounded-full ${dot}`} />
      <div className="flex-1">
        <p className="text-sm">{title}</p>
        <p className="text-xs text-muted-foreground">{who}</p>
      </div>
      <span className="text-xs text-muted-foreground">{time}</span>
    </li>
  );
}
