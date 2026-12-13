import LoginForm from "./login-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  return (
    <main className="shell">
      <p className="eyebrow">StudyTrack</p>
      <h1>Return to your rhythm.</h1>
      <p className="lede">Sign in to recover your sessions and see your real study history.</p>
      <LoginForm initialError={params.error === "callback" ? "Sign-in could not be completed. Please try again." : undefined} />
    </main>
  );
}

