import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { ShieldCheck, Sparkles } from 'lucide-react';
import { auth, isFirebaseConfigured } from '../firebase/config';
import { setDemoUser } from '../utils/db';

export default function Login({ onLoginSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password.trim()) {
      setError('Please enter both email and password.');
      return;
    }

    setLoading(true);
    try {
      if (isFirebaseConfigured && auth) {
        const cred = isRegister
          ? await createUserWithEmailAndPassword(auth, email.trim(), password)
          : await signInWithEmailAndPassword(auth, email.trim(), password);
        onLoginSuccess({ uid: cred.user.uid, email: cred.user.email });
      } else {
        // Local-first mode when Firebase env variables are not configured yet
        const uid = 'local_' + btoa(email.trim().toLowerCase()).replace(/[^a-zA-Z0-9]/g, '').slice(0, 16);
        const demoUser = { uid, email: email.trim().toLowerCase(), isLocalMode: true };
        setDemoUser(demoUser);
        onLoginSuccess(demoUser);
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = () => {
    const demoUser = { uid: 'demo_student_01', email: 'student@worksave.app', isLocalMode: true };
    setDemoUser(demoUser);
    onLoginSuccess(demoUser);
  };

  return (
    <div className="login-wrapper">
      <div className="login-card">
        <div className="login-brand">
          <div className="brand-badge large">
            <ShieldCheck size={28} />
          </div>
          <h1>WorkSave</h1>
          <p className="tagline">Never lose your work. Resume exactly where you left off.</p>
          <span className="pill-problem">SNH WD-01 • StateSync Web</span>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          <h2>{isRegister ? 'Create an Account' : 'Sign In to Your Workspace'}</h2>

          {error && <div className="error-box">{error}</div>}

          <label>
            <span>Email Address</span>
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          <label>
            <span>Password</span>
            <input
              type="password"
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </label>

          <button type="submit" className="btn-primary full-width" disabled={loading}>
            {loading ? 'Please wait...' : isRegister ? 'Create Account' : 'Log In'}
          </button>
        </form>

        {!isFirebaseConfigured && (
          <div className="demo-box">
            <p>
              Running in <strong>Local-First Mode</strong> (no Firebase <code>.env</code> detected).
              Add your Firebase keys to enable cloud sync across devices.
            </p>
            <button type="button" className="btn-secondary full-width" onClick={handleQuickDemo}>
              <Sparkles size={16} />
              <span>Instant Demo Login (student@worksave.app)</span>
            </button>
          </div>
        )}

        <div className="login-switch">
          {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setIsRegister(!isRegister);
              setError('');
            }}
          >
            {isRegister ? 'Sign in' : 'Create one'}
          </button>
        </div>
      </div>
    </div>
  );
}
