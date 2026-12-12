import React, { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEye, faEyeSlash } from '@fortawesome/free-solid-svg-icons';
import { useAuth } from '../context/AuthContext';
import './Login.css';

function GoogleLogo() {
  return (
    <svg className="login-social-logo" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

function FacebookLogo() {
  return (
    <svg className="login-social-logo" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#1877F2" d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047v-2.66c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.971H15.83c-1.491 0-1.956.93-1.956 1.874v2.276h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z" />
    </svg>
  );
}

function Login() {
  const { user, ready, login, register, loginWithGoogle, loginWithFacebook } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState(location.state?.mode === 'register' ? 'register' : 'login');
  const [formData, setFormData] = useState({
    name: '',
    username: 'idrees',
    email: '',
    password: '123'
  });
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [providers, setProviders] = useState({ googleClientId: '', facebookAppId: '' });

  useEffect(() => {
    if (location.state?.mode === 'register') setMode('register');
    if (location.state?.mode === 'login') setMode('login');
  }, [location.state]);

  useEffect(() => {
    axios.get('/api/auth/providers')
      .then((res) => setProviders({
        googleClientId: res.data.googleClientId || import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
        facebookAppId: res.data.facebookAppId || import.meta.env.VITE_FACEBOOK_APP_ID || ''
      }))
      .catch(() => setProviders({
        googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
        facebookAppId: import.meta.env.VITE_FACEBOOK_APP_ID || ''
      }));
  }, []);

  useEffect(() => {
    if (!providers.googleClientId) return;

    const loadGoogle = () => {
      if (!window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: providers.googleClientId,
        callback: async (response) => {
          try {
            setBusy(true);
            setMessage(null);
            await loginWithGoogle(response.credential);
            navigate('/');
          } catch (err) {
            setMessage({ type: 'danger', text: err.response?.data?.error || 'Google sign-in failed' });
          } finally {
            setBusy(false);
          }
        }
      });
    };

    if (window.google?.accounts?.id) {
      loadGoogle();
      return;
    }

    const existing = document.getElementById('google-gsi');
    if (existing) {
      existing.addEventListener('load', loadGoogle);
      return () => existing.removeEventListener('load', loadGoogle);
    }

    const script = document.createElement('script');
    script.id = 'google-gsi';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = loadGoogle;
    document.head.appendChild(script);
  }, [providers.googleClientId, loginWithGoogle, navigate]);

  useEffect(() => {
    if (!providers.facebookAppId) return;

    window.fbAsyncInit = function () {
      window.FB.init({
        appId: providers.facebookAppId,
        cookie: true,
        xfbml: false,
        version: 'v21.0'
      });
    };

    if (document.getElementById('facebook-jssdk')) return;

    const script = document.createElement('script');
    script.id = 'facebook-jssdk';
    script.src = 'https://connect.facebook.net/en_US/sdk.js';
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }, [providers.facebookAppId]);

  if (ready && user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      if (mode === 'forgot') {
        await axios.post('/api/auth/forgot-password', {
          email: formData.email,
          password: formData.password
        });
        setMessage({ type: 'success', text: 'Password updated. You can sign in with your new password.' });
        setMode('login');
        setFormData({ ...formData, password: '' });
        return;
      }
      if (mode === 'register') {
        await register(formData.name, formData.username, formData.email, formData.password);
      } else {
        await login(formData.username, formData.password);
      }
      navigate('/');
    } catch (err) {
      setMessage({ type: 'danger', text: err.response?.data?.error || 'Could not complete sign-in' });
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleClick = () => {
    if (!providers.googleClientId || !window.google?.accounts?.id) {
      setMessage({ type: 'danger', text: 'Google sign-in is not configured yet' });
      return;
    }
    window.google.accounts.id.prompt();
  };

  const handleFacebookClick = () => {
    if (!providers.facebookAppId || !window.FB) {
      setMessage({ type: 'danger', text: 'Facebook sign-in is not configured yet' });
      return;
    }

    window.FB.login(async (response) => {
      if (!response.authResponse) {
        setMessage({ type: 'danger', text: 'Facebook sign-in was cancelled' });
        return;
      }
      try {
        setBusy(true);
        setMessage(null);
        await loginWithFacebook(response.authResponse.accessToken);
        navigate('/');
      } catch (err) {
        setMessage({ type: 'danger', text: err.response?.data?.error || 'Facebook sign-in failed' });
      } finally {
        setBusy(false);
      }
    }, { scope: 'email,public_profile' });
  };

  return (
    <section className="login-page">
      <div className="login-card">
        <span className="eyebrow">ACCOUNT</span>
        <h2>{mode === 'login' ? 'Sign in' : mode === 'forgot' ? 'Reset password' : 'Create an account'}</h2>
        <p>
          {mode === 'login'
            ? 'Use your username and password, or continue with Google or Facebook.'
            : mode === 'forgot'
              ? 'Enter the email on your account and choose a new password.'
              : 'Create an OrderBook account, or continue with Google or Facebook.'}
        </p>

        {message && <div className={`alert alert-${message.type}`}>{message.text}</div>}

        <form onSubmit={handleSubmit} className="login-form">
          {mode === 'register' && (
            <input
              className="form-control"
              placeholder="Name"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          )}
          {mode !== 'login' && (
            <input
              type="email"
              className="form-control"
              placeholder="Email"
              required
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            />
          )}
          {mode !== 'forgot' && (
            <input
              className="form-control"
              placeholder="Username"
              required
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
            />
          )}
          <div className="login-password-wrap">
            <input
              type={showPassword ? 'text' : 'password'}
              className="form-control"
              placeholder={mode === 'forgot' ? 'New password' : 'Password'}
              required
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            />
            <button
              type="button"
              className="login-eye-btn"
              onClick={() => setShowPassword((open) => !open)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              <FontAwesomeIcon icon={showPassword ? faEyeSlash : faEye} />
            </button>
          </div>
          {mode === 'login' && (
            <button type="button" className="login-forgot" onClick={() => { setMode('forgot'); setMessage(null); }}>
              Forgot password?
            </button>
          )}
          <button type="submit" className="btn btn-primary w-100" disabled={busy}>
            {busy ? 'Please wait...' : mode === 'login' ? 'Login' : mode === 'forgot' ? 'Update password' : 'Create account'}
          </button>
        </form>

        {mode !== 'forgot' && (
          <>
            <div className="login-divider"><span>or</span></div>

            <div className="login-social">
              <button type="button" className="login-social-btn login-social-google" onClick={handleGoogleClick} disabled={busy}>
                <GoogleLogo />
                Google
              </button>
              <button type="button" className="login-social-btn login-social-facebook" onClick={handleFacebookClick} disabled={busy}>
                <FacebookLogo />
                Facebook
              </button>
            </div>
          </>
        )}

        <button
          type="button"
          className="login-switch"
          onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login');
            setMessage(null);
          }}
        >
          {mode === 'login' ? 'Need an account? Create one' : 'Back to sign in'}
        </button>
      </div>
    </section>
  );
}

export default Login;
