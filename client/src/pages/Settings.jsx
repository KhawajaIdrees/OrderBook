import { useState } from 'react';
import axios from 'axios';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faFloppyDisk, faLock, faStore, faUser } from '@fortawesome/free-solid-svg-icons';
import { useAuth } from '../context/AuthContext';

function Settings() {
  const { user, updateUser } = useAuth();
  const [storeName, setStoreName] = useState(user?.store_name || '');
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ current_password: '', new_password: '' });
  const [passwordMessage, setPasswordMessage] = useState(null);
  const [passwordBusy, setPasswordBusy] = useState(false);

  const saveSettings = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await axios.put('/api/auth/store', { store_name: storeName });
      updateUser(response.data.user);
      setMessage({ type: 'success', text: 'Store settings saved.' });
    } catch (error) {
      setMessage({
        type: 'danger',
        text: error.response?.data?.error || 'Could not save store settings.'
      });
    } finally {
      setBusy(false);
    }
  };

  const updatePassword = async (event) => {
    event.preventDefault();
    setPasswordBusy(true);
    setPasswordMessage(null);
    try {
      const response = await axios.put('/api/auth/password', passwordForm);
      setPasswordMessage({ type: 'success', text: response.data.message });
      setPasswordForm({ current_password: '', new_password: '' });
    } catch (error) {
      setPasswordMessage({
        type: 'danger',
        text: error.response?.data?.error || 'Could not update password.'
      });
    } finally {
      setPasswordBusy(false);
    }
  };

  return (
    <section className="settings-page">
      <header className="settings-page-header">
        <span className="eyebrow">WORKSPACE PREFERENCES</span>
        <h1>Settings</h1>
        <p>Manage your store identity and account security.</p>
      </header>

      <div className="settings-grid">
        <section className="card settings-card">
          <div className="card-body">
            <div className="settings-card-heading">
              <span className="settings-card-icon settings-store-icon">
                <FontAwesomeIcon icon={faStore} aria-hidden="true" />
              </span>
              <div>
                <h2>Store profile</h2>
                <p>Choose the name displayed across your workspace.</p>
              </div>
            </div>

            {message && <div className={`alert alert-${message.type}`}>{message.text}</div>}

            <form className="settings-form" onSubmit={saveSettings}>
              <div className="settings-field">
                <label className="form-label" htmlFor="store-name">Store name</label>
                <input
                  id="store-name"
                  className="form-control"
                  value={storeName}
                  onChange={(event) => setStoreName(event.target.value)}
                  maxLength={120}
                  required
                />
                <span className="settings-field-help">This name appears in your welcome message.</span>
              </div>

              <div className="settings-account">
                <span className="settings-account-icon">
                  <FontAwesomeIcon icon={faUser} aria-hidden="true" />
                </span>
                <div>
                  <span className="settings-account-label">SIGNED IN AS</span>
                  <strong>{user?.name}</strong>
                  <span>{user?.email}</span>
                </div>
              </div>

              <button type="submit" className="btn btn-primary settings-submit" disabled={busy}>
                <FontAwesomeIcon icon={faFloppyDisk} aria-hidden="true" />
                {busy ? 'Saving...' : 'Save store name'}
              </button>
            </form>
          </div>
        </section>

        <section className="card settings-card">
          <div className="card-body">
            <div className="settings-card-heading">
              <span className="settings-card-icon settings-security-icon">
                <FontAwesomeIcon icon={faLock} aria-hidden="true" />
              </span>
              <div>
                <h2>Account security</h2>
                <p>Update your password to keep your account secure.</p>
              </div>
            </div>

            {passwordMessage && <div className={`alert alert-${passwordMessage.type}`}>{passwordMessage.text}</div>}

            <form className="settings-form" onSubmit={updatePassword}>
              <div className="settings-field">
                <label className="form-label" htmlFor="current-password">Current password</label>
                <input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  className="form-control"
                  value={passwordForm.current_password}
                  onChange={(event) => setPasswordForm({ ...passwordForm, current_password: event.target.value })}
                  required
                />
              </div>

              <div className="settings-field">
                <label className="form-label" htmlFor="new-password">New password</label>
                <input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  className="form-control"
                  minLength={3}
                  value={passwordForm.new_password}
                  onChange={(event) => setPasswordForm({ ...passwordForm, new_password: event.target.value })}
                  required
                />
                <span className="settings-field-help">Use at least 3 characters.</span>
              </div>

              <button type="submit" className="btn btn-outline-primary settings-submit" disabled={passwordBusy}>
                <FontAwesomeIcon icon={faLock} aria-hidden="true" />
                {passwordBusy ? 'Updating...' : 'Update password'}
              </button>
            </form>
          </div>
        </section>
      </div>
    </section>
  );
}

export default Settings;
