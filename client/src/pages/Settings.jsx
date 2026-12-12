import { useState } from 'react';
import axios from 'axios';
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
      <span className="eyebrow">STORE PROFILE</span>
      <h1>Settings</h1>
      <p className="text-muted">Update the store name shown on your OrderBook home page.</p>

      {message && <div className={`alert alert-${message.type}`}>{message.text}</div>}

      <div className="card settings-card">
        <div className="card-body">
          <form onSubmit={saveSettings}>
            <label className="form-label" htmlFor="store-name">Store name</label>
            <input
              id="store-name"
              className="form-control"
              value={storeName}
              onChange={(event) => setStoreName(event.target.value)}
              maxLength={120}
              required
            />
            <div className="settings-account text-muted">
              Signed in as {user?.name} ({user?.email})
            </div>

            <div className="card settings-card mt-4">
              <div className="card-body">
                <h2 className="h5">Change password</h2>
                <p className="text-muted">Confirm your current password before choosing a new one.</p>
                {passwordMessage && <div className={`alert alert-${passwordMessage.type}`}>{passwordMessage.text}</div>}
                <form onSubmit={updatePassword}>
                  <label className="form-label" htmlFor="current-password">Current password</label>
                  <input
                    id="current-password"
                    type="password"
                    className="form-control mb-3"
                    value={passwordForm.current_password}
                    onChange={(event) => setPasswordForm({ ...passwordForm, current_password: event.target.value })}
                    required
                  />
                  <label className="form-label" htmlFor="new-password">New password</label>
                  <input
                    id="new-password"
                    type="password"
                    className="form-control"
                    minLength={3}
                    value={passwordForm.new_password}
                    onChange={(event) => setPasswordForm({ ...passwordForm, new_password: event.target.value })}
                    required
                  />
                  <button type="submit" className="btn btn-outline-primary mt-3" disabled={passwordBusy}>
                    {passwordBusy ? 'Updating...' : 'Update password'}
                  </button>
                </form>
              </div>
            </div>
            <button type="submit" className="btn btn-primary mt-3" disabled={busy}>
              {busy ? 'Saving...' : 'Save settings'}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}

export default Settings;
