"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/browser";
import { updateProfile, type Profile } from "../../services/profile.service";

const commonTimeZones = ["Asia/Kolkata", "America/Los_Angeles", "America/New_York", "Europe/London", "Europe/Paris", "Australia/Sydney", "UTC"];

export default function ProfileManager({ profile }: { profile: Profile }) {
  const client = useMemo(() => createClient(), []);
  const router = useRouter();
  const [displayName, setDisplayName] = useState(profile.displayName ?? "");
  const [timeZone, setTimeZone] = useState(profile.timezone);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(String(profile.dailyGoalMinutes));
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true); setMessage(null); setError(null);
    try {
      const goal = Number(dailyGoalMinutes);
      if (!Number.isInteger(goal) || goal < 1 || goal > 1440) throw new Error("Daily goal must be a whole number from 1 to 1440 minutes.");
      await updateProfile(client, { displayName: displayName.trim() || null, timezone: timeZone.trim(), dailyGoalMinutes: goal });
      setMessage("Settings saved.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Settings could not be saved.");
    } finally { setPending(false); }
  }

  return <section className="settings-card"><div><p className="label">Profile</p><h2>Shape your study day.</h2><p className="muted">Your timezone controls local-day analytics and daily goal boundaries.</p></div><form className="form-grid" onSubmit={submit}><label className="field field-wide"><span>Display name <em>optional</em></span><input value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={100} disabled={pending} /></label><label className="field"><span>Timezone</span><input list="studytrack-timezones" value={timeZone} onChange={(event) => setTimeZone(event.target.value)} required disabled={pending} /><datalist id="studytrack-timezones">{commonTimeZones.map((zone) => <option value={zone} key={zone} />)}</datalist></label><label className="field"><span>Daily goal (minutes)</span><input type="number" min={1} max={1440} step={1} value={dailyGoalMinutes} onChange={(event) => setDailyGoalMinutes(event.target.value)} required disabled={pending} /></label><div className="action-row field-wide"><button className="button" type="submit" disabled={pending}>{pending ? "Saving..." : "Save settings"}</button>{message ? <span className="muted" role="status">{message}</span> : null}</div></form>{error ? <p className="error" role="alert">{error}</p> : null}</section>;
}
