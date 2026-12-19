import { useState } from 'react';
import { apiPost } from '../api.js';

// Form đổi mật khẩu của chính mình. Dùng trong hộp thoại và ở lần đăng nhập đầu (mật khẩu tạm).
export default function ChangePasswordForm({ onDone, onCancel, cancelLabel = 'Hủy' }) {
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    if (form.next !== form.confirm) {
      setError('Hai lần nhập mật khẩu mới không giống nhau');
      return;
    }
    setError('');
    setSaving(true);
    try {
      await apiPost('/me/password', { current_password: form.current, new_password: form.next });
      onDone();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <label className="field">
        Mật khẩu hiện tại
        <input type="password" value={form.current} onChange={set('current')} autoComplete="current-password" required autoFocus />
      </label>
      <label className="field">
        Mật khẩu mới (ít nhất 12 ký tự)
        <input type="password" value={form.next} onChange={set('next')} autoComplete="new-password" minLength={12} required />
      </label>
      <label className="field">
        Nhập lại mật khẩu mới
        <input type="password" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" required />
      </label>
      {error && <div className="error" role="alert">{error}</div>}
      <div className="form-actions">
        <button type="button" className="btn-ghost" onClick={onCancel}>{cancelLabel}</button>
        <button type="submit" disabled={saving}>{saving ? 'Đang lưu...' : 'Đổi mật khẩu'}</button>
      </div>
    </form>
  );
}
