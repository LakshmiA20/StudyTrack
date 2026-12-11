"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { createClient } from "../../lib/supabase/browser";
import { createSubject, type Subject } from "../../services/subject.service";

export default function SubjectManager({ subjects }: { subjects: Subject[] }) {
  const client = useMemo(() => createClient(), []);
  const router = useRouter();
  const [name, setName] = useState("");
  const [color, setColor] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true); setError(null);
    try { await createSubject(client, { name, color: color || null }); setName(""); setColor(""); router.refresh(); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "Subject could not be created"); }
    finally { setPending(false); }
  }
  return <section className="settings-card"><div><p className="label">Subjects</p><h2>What are you studying?</h2><p className="muted">Create subjects once, then select them when you start a focus session.</p></div><form className="subject-form" onSubmit={submit}><label className="field"><span>Name</span><input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required placeholder="e.g. Biology" disabled={pending} /></label><label className="field"><span>Color <em>optional</em></span><input type="color" value={color || "#2f6f55"} onChange={(event) => setColor(event.target.value)} disabled={pending} /></label><button className="button" type="submit" disabled={pending || !name.trim()}>{pending ? "Adding..." : "Add subject"}</button></form>{error ? <p className="error" role="alert">{error}</p> : null}<div className="subject-list">{subjects.filter((subject) => !subject.isArchived).map((subject) => <div className="subject-row" key={subject.id}><span className="subject-swatch" style={{ background: subject.color ?? "var(--accent)" }} /><span>{subject.name}</span></div>)}{subjects.filter((subject) => !subject.isArchived).length === 0 ? <p className="muted">No subjects yet.</p> : null}</div></section>;
}
