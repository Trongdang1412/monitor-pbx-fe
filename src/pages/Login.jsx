import { useState } from 'react';
import { apiPost } from '../api.js';

// Không kết nối được (0) hoặc backend/DB chưa sẵn sàng
const UNAVAILABLE = [0, 502, 503, 504];

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await apiPost('/login', { username: username.trim(), password });
      onLogin(user);
    } catch (err) {
      if (UNAVAILABLE.includes(err.status)) {
        setError('Temporarily Unavailable'); // giữ lại mật khẩu để bấm thử lại
      } else {
        setError(err.message);
        setPassword('');
      }
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={submit}>
        <div className="brand">
          <span className="brand-dot">☎</span> Monitor PBX
        </div>
        <h1>Đăng nhập</h1>

        <label className="field">
          Tên đăng nhập
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoFocus
          />
        </label>

        <label className="field">
          Mật khẩu
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        </label>

        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}

        <button type="submit" disabled={submitting || !username.trim() || !password}>
          {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
        </button>
      </form>
    </div>
  );
}
