"use client";

import { useState, useEffect } from "react";
import { Aperture, ArrowRight, Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(()=>{
    const code=new URLSearchParams(window.location.search).get("error");
    if(code){
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setError(code==="not_invited"?"This Google account is not invited to the private evaluation.":code==="google_unavailable"?"Google sign-in is not configured yet. Use evaluator access.":"Google sign-in could not be completed. Try again.");
    }
  },[]);
  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST", credentials: "same-origin", headers: {"Content-Type": "application/json"},
        body: JSON.stringify({username, password}),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) throw new Error(data?.error || "Unable to sign in.");
      setPassword("");
      window.location.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
      setBusy(false);
    }
  }

  return (
    <main className="cf-login-shell">
      <div className="cf-login-brand">
        <span className="brand-mark"><Aperture size={27}/></span>
        <span>CreativeFlow <em>AI</em></span>
      </div>
      <section className="cf-login-panel reveal">
        <div className="cf-login-emblem"><LockKeyhole size={26} strokeWidth={1.5}/></div>
        <h1>Welcome to your<br/><em>creative workspace.</em></h1>
        <p className="cf-login-intro">Sign in with an invited Google account or evaluator credentials.</p>
        <a className="cf-google-button" href="/api/auth/google"><span className="cf-google-mark">G</span> Continue with Google</a>
        <div className="cf-login-divider"><span/>Evaluator access<span/></div>
        <form className="cf-login-form" onSubmit={signIn}>
          <label htmlFor="username">Username</label>
          <input id="username" name="username" autoComplete="username" autoCapitalize="none" required maxLength={200}
            value={username} onChange={event=>setUsername(event.target.value)} placeholder="Your username" disabled={busy}/>
          <label htmlFor="password">Password</label>
          <div className="cf-password-field">
            <input id="password" name="password" autoComplete="current-password" type={showPassword?"text":"password"} required
              value={password} onChange={event=>setPassword(event.target.value)} placeholder="Your password" disabled={busy} maxLength={1024}/>
            <button type="button" className="icon-button" onClick={()=>setShowPassword(!showPassword)} aria-label={showPassword?"Hide password":"Show password"}>
              {showPassword?<EyeOff size={18}/>:<Eye size={18}/>}
            </button>
          </div>
          {error&&<p role="alert" className="error-banner">{error}</p>}
          <button type="submit" className="gold-button cf-login-submit" disabled={busy || !username.trim() || !password}>
            {busy?<><Loader2 className="spin" size={19}/> Signing in…</>:<>Sign in <ArrowRight size={19}/></>}
          </button>
        </form>
        <p className="cf-login-note">Private evaluation workspace. No fal account required.</p>
      </section>
    </main>
  );
}
