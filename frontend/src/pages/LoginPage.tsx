import { useState } from 'react';
import type { FormEvent } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { useAuth } from '../auth/AuthContext';
import { ApiError } from '../api/client';
import { BrandMark } from '../components/BrandMark';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

export function LoginPage() {
  const { loginWithGoogle, loginWithPassword } = useAuth();
  const [email, setEmail] = useState('admin@university.edu');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleDevelopmentLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Enter both email and password.');
      return;
    }
    setSubmitting(true);
    try {
      await loginWithPassword(email.trim(), password);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleLogin(credential: string) {
    setError('');
    setSubmitting(true);
    try {
      await loginWithGoogle(credential);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Google login failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-layout">
      <section className="login-aside">
        <BrandMark />
        <div className="login-aside-copy">
          <span className="eyebrow">HUMAN RESOURCES · 4.2</span>
          <h1>People management, with clarity.</h1>
          <p>Manage employee records, departments and workforce capacity in one focused workspace.</p>
        </div>
        <div className="login-aside-foot"><span className="pulse-dot" /> Academic ERP · Employee module</div>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <div className="login-mobile-brand"><BrandMark /></div>
          <span className="eyebrow">WELCOME BACK</span>
          <h2>Sign in to your workspace</h2>
          <p className="muted">Use your university Google account or a local development account.</p>

          {GOOGLE_CLIENT_ID ? (
            <div className="google-login-wrap">
              <GoogleLogin
                onSuccess={(result) => result.credential && void handleGoogleLogin(result.credential)}
                onError={() => setError('Google sign-in could not be completed. Try again.')}
                useOneTap={false}
                theme="outline"
                shape="rectangular"
                size="large"
                width="360"
                text="signin_with"
              />
            </div>
          ) : (
            <div className="setup-note">
              <strong>Google login is not configured yet.</strong>
              <span>Add VITE_GOOGLE_CLIENT_ID to frontend/.env and GOOGLE_CLIENT_ID to the backend environment to enable it.</span>
            </div>
          )}

          <div className="or-divider"><span /> <small>DEVELOPMENT LOGIN</small> <span /></div>
          <form onSubmit={handleDevelopmentLogin} className="login-form">
            <label htmlFor="email">Email address</label>
            <input id="email" type="email" autoComplete="username" value={email}
              onChange={(event) => setEmail(event.target.value)} placeholder="name@university.edu" required />
            <label htmlFor="password">Password</label>
            <input id="password" type="password" autoComplete="current-password" value={password}
              onChange={(event) => setPassword(event.target.value)} placeholder="Enter password" required />
            {error && <div className="form-alert" role="alert">{error}</div>}
            <button className="button button-primary button-full" type="submit" disabled={submitting}>
              {submitting ? 'Signing in…' : 'Sign in'} <span aria-hidden="true">→</span>
            </button>
          </form>
          <div className="demo-accounts">
            <strong>Local demo accounts</strong>
            <div><span>Admin</span><code>admin@university.edu</code><code>Admin@12345</code></div>
            <div><span>Normal user</span><code>user@university.edu</code><code>User@12345</code></div>
            <small>Development login is available only when the backend runs with the dev profile.</small>
          </div>
        </div>
      </section>
    </main>
  );
}
