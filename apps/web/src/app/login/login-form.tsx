"use client";

import { FormEvent, useState } from "react";
import { createClient } from "../../lib/supabase/browser";
import { signIn, signUp } from "../../services/auth.service";

export default function LoginForm({ initialError }: { initialError?: string }) {
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState(initialError ?? "");
  const [messageKind, setMessageKind] = useState<"error" | "success">("error");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setMessage("");
    setPending(true);
    try {
      const result = mode === "sign-in"
        ? await signIn(createClient(), { email, password })
        : await signUp(createClient(), { email, password });
      if (mode === "sign-up" && !result.session) {
        setMessageKind("success");
        setMessage("Account created. Check your email to confirm it, then sign in.");
        setPassword("");
        setPending(false);
        return;
      }
      window.location.assign("/dashboard");
    } catch (error) {
      setMessageKind("error");
      setMessage(error instanceof Error ? error.message : mode === "sign-in" ? "Unable to sign in" : "Unable to create account");
      setPending(false);
    }
  }

  function toggleMode() {
    if (pending) return;
    setMode((current) => current === "sign-in" ? "sign-up" : "sign-in");
    setMessage("");
  }

  return (
    <form className="auth-form" onSubmit={submit} aria-busy={pending}>
      <label>Email<input type="email" name="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} disabled={pending} /></label>
      <label>Password<input type="password" name="password" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} disabled={pending} /></label>
      <button className="button" type="submit" disabled={pending}>{pending ? mode === "sign-in" ? "Signing in..." : "Creating account..." : mode === "sign-in" ? "Sign in" : "Create account"}</button>
      {message ? <p role={messageKind === "error" ? "alert" : "status"} className={messageKind === "error" ? "error" : "form-hint"}>{message}</p> : null}
      <button className="quiet-button" type="button" onClick={toggleMode} disabled={pending}>{mode === "sign-in" ? "New to StudyTrack? Create an account" : "Already have an account? Sign in"}</button>
    </form>
  );
}
