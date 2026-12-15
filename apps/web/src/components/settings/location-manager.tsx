"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/browser";
import { archiveLocation, createLocation, renameLocation, type Location } from "../../services/location.service";

export default function LocationManager({ locations }: { locations: Location[] }) {
  const client = useMemo(() => createClient(), []);
  const router = useRouter();
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      if (editingId) await renameLocation(client, editingId, { name });
      else await createLocation(client, { name });
      setName("");
      setEditingId(null);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Location could not be saved");
    } finally {
      setPending(false);
    }
  }

  async function archive(location: Location) {
    if (!window.confirm(`Archive "${location.name}"? Existing sessions will retain their location.`)) return;
    setPending(true);
    setError(null);
    try {
      await archiveLocation(client, location.id);
      if (editingId === location.id) {
        setEditingId(null);
        setName("");
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Location could not be archived");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="settings-card">
      <div><p className="label">Locations</p><h2>Where do you study?</h2><p className="muted">Create locations once, then select them when starting a session.</p></div>
      <form className="subject-form" onSubmit={submit}>
        <label className="field"><span>Name</span><input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required placeholder="e.g. Library" disabled={pending} /></label>
        <div className="action-row">
          <button className="button" type="submit" disabled={pending || !name.trim()}>{pending ? "Saving..." : editingId ? "Save location" : "Add location"}</button>
          {editingId ? <button className="button button-secondary" type="button" disabled={pending} onClick={() => { setEditingId(null); setName(""); }}>Cancel</button> : null}
        </div>
      </form>
      {error ? <p className="error" role="alert">{error}</p> : null}
      <div className="subject-list">
        {locations.filter((location) => !location.isArchived).map((location) => (
          <div className="subject-row" key={location.id}>
            <span>{location.name}</span>
            <div className="action-row">
              <button className="quiet-button" type="button" disabled={pending} onClick={() => { setEditingId(location.id); setName(location.name); }}>Rename</button>
              <button className="quiet-button danger-link" type="button" disabled={pending} onClick={() => void archive(location)}>Archive</button>
            </div>
          </div>
        ))}
        {locations.filter((location) => !location.isArchived).length === 0 ? <p className="muted">No locations yet.</p> : null}
      </div>
    </section>
  );
}
