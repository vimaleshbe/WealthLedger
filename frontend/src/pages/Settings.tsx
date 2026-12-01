import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Check, Pencil, Plus, Trash2, Users, X } from "lucide-react";
import PageHeader from "../components/PageHeader";
import { Button } from "../components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Spinner } from "../components/ui/spinner";
import { useToast } from "../components/ui/toast";
import {
  useCreateOwner,
  useDeleteOwner,
  useOwners,
  useRenameOwner,
} from "../api/owners";
import type { Owner } from "../api/owners";

export default function Settings() {
  const { data, isLoading, error: loadError } = useOwners();
  const createOwner = useCreateOwner();
  const renameOwner = useRenameOwner();
  const deleteOwner = useDeleteOwner();
  const { success, error: showError } = useToast();

  const owners = data?.owners ?? [];
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Settings · WealthLedger";
  }, []);

  const errorMessage = (err: unknown, fallback: string) =>
    err instanceof Error ? err.message : fallback;

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setFormError(null);
    try {
      await createOwner.mutateAsync(name);
      setNewName("");
      success("Owner added");
    } catch (err) {
      setFormError(errorMessage(err, "Unable to add owner."));
    }
  };

  const startEditing = (owner: Owner) => {
    setEditingId(owner.id);
    setEditingName(owner.name);
    setFormError(null);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditingName("");
  };

  const handleRename = async (ownerId: number) => {
    const name = editingName.trim();
    if (!name) {
      setFormError("Owner name is required.");
      return;
    }
    setFormError(null);
    try {
      await renameOwner.mutateAsync({ id: ownerId, name });
      cancelEditing();
      success("Owner renamed");
    } catch (err) {
      setFormError(errorMessage(err, "Unable to rename owner."));
    }
  };

  const handleDelete = async (owner: Owner) => {
    if (owner.asset_count > 0) return;
    if (!window.confirm(`Delete owner "${owner.name}"?`)) return;
    setFormError(null);
    try {
      await deleteOwner.mutateAsync(owner.id);
      success("Owner deleted");
    } catch (err) {
      showError(errorMessage(err, "Unable to delete owner."));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage the owner labels used to group your assets."
      />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Users className="h-4 w-4" />
            </span>
            <div>
              <CardTitle>Owners</CardTitle>
              <CardDescription>
                The first owner is the default for new assets. Renaming updates
                every asset that uses it; an owner with assets cannot be
                deleted.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleCreate} className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="New owner name"
              maxLength={64}
              aria-label="New owner name"
              disabled={createOwner.isPending}
            />
            <Button
              type="submit"
              disabled={createOwner.isPending || !newName.trim()}
            >
              {createOwner.isPending ? (
                <Spinner size="sm" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Add owner
            </Button>
          </form>

          {formError && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {formError}
            </p>
          )}

          {loadError && (
            <p className="text-sm text-destructive">
              {errorMessage(loadError, "Unable to load owners.")}
            </p>
          )}

          {isLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner size="sm" />
              Loading owners…
            </div>
          ) : owners.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No owners yet. Add one to start assigning assets.
            </p>
          ) : (
            <ul className="divide-y divide-border/60">
              {owners.map((owner) => (
                <li key={owner.id} className="flex items-center gap-2 py-3">
                  {editingId === owner.id ? (
                    <>
                      <Input
                        value={editingName}
                        onChange={(event) => setEditingName(event.target.value)}
                        maxLength={64}
                        aria-label={`Rename ${owner.name}`}
                        autoFocus
                        disabled={renameOwner.isPending}
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => void handleRename(owner.id)}
                        disabled={renameOwner.isPending}
                        aria-label="Save owner name"
                        title="Save"
                      >
                        <Check className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={cancelEditing}
                        disabled={renameOwner.isPending}
                        aria-label="Cancel rename"
                        title="Cancel"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-medium">
                            {owner.name}
                          </span>
                          {owner.is_default && (
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                              Default
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {owner.asset_count}{" "}
                          {owner.asset_count === 1 ? "asset" : "assets"}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => startEditing(owner)}
                          aria-label={`Rename ${owner.name}`}
                          title="Rename owner"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => void handleDelete(owner)}
                          disabled={
                            owner.asset_count > 0 || deleteOwner.isPending
                          }
                          aria-label={`Delete ${owner.name}`}
                          title={
                            owner.asset_count > 0
                              ? "Reassign or rename this owner's assets first"
                              : "Delete owner"
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
