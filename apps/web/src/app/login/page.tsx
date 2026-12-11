import LoginForm from "./login-form";

export default function LoginPage() {
  return (
    <main className="shell">
      <p className="eyebrow">StudyTrack</p>
      <h1>Return to your rhythm.</h1>
      <p className="lede">Sign in to recover your sessions and see your real study history.</p>
      <LoginForm />
    </main>
  );
}

