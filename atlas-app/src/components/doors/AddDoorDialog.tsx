import { useState } from "react";
import { createDoor, LOCATION_OPTIONS, type Door } from "@/lib/doors";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type AddDoorDialogProps = {
  bubbleId: string;
  bubbleName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDoorAdded?: (door: Door) => void;
};

export function AddDoorDialog({
  bubbleId,
  bubbleName,
  open,
  onOpenChange,
  onDoorAdded,
}: AddDoorDialogProps) {
  const [name, setName] = useState("");
  const [location, setLocation] = useState<string>(LOCATION_OPTIONS[0]);
  const [customLocation, setCustomLocation] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setName("");
    setLocation(LOCATION_OPTIONS[0]);
    setCustomLocation("");
    setError(null);
    setLoading(false);
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const resolvedLocation = location === "Other" ? customLocation.trim() : location;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const door = await createDoor(bubbleId, { name, location: resolvedLocation });
      onDoorAdded?.(door);
      handleOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add door.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="border-border bg-card sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Add door</DialogTitle>
          <DialogDescription>
            Add another entrance to {bubbleName}. You can lock and unlock each door from the vault home.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-2 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="door-name">Door name</Label>
            <Input
              id="door-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Garage"
              className="rounded-xl border-border bg-background"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="door-location">Location</Label>
            <Select value={location} onValueChange={setLocation}>
              <SelectTrigger id="door-location" className="rounded-xl border-border bg-background">
                <SelectValue placeholder="Choose location" />
              </SelectTrigger>
              <SelectContent>
                {LOCATION_OPTIONS.map((opt) => (
                  <SelectItem key={opt} value={opt}>
                    {opt}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {location === "Other" ? (
              <Input
                value={customLocation}
                onChange={(e) => setCustomLocation(e.target.value)}
                placeholder="Describe the entrance"
                className="rounded-xl border-border bg-background"
                required
              />
            ) : null}
          </div>

          {error ? <p className="text-sm text-danger">{error}</p> : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-gold py-3 text-sm font-medium text-gold-foreground disabled:opacity-60"
          >
            {loading ? "Adding…" : "Add door"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
