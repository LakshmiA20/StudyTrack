"use client";

import { FormEvent, useState } from "react";
import { createClient } from "../../lib/supabase/browser";
import { signIn } from "../../services/auth.service";

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    try {
      await signIn(createClient(), { email, password });
      window.location.assign("/dashboard");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to sign in");
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <label>Email<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
      <label>Password<input type="password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
      <button className="button" type="submit">Sign in</button>
      {message ? <p role="alert" className="error">{message}</p> : null}
    </form>
  );
}

