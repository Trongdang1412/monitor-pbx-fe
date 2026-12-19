import { useCallback, useEffect, useState } from 'react';
import Modal from '../Modal.jsx';
import {
  ROLE_BADGE, ROLE_LABEL, ROLE_LEVEL, apiDelete, apiGet, apiPost, apiPut, fmtTime,
} from '../api.js';

// Quản lý tài khoản, nhóm theo khách hàng.
// Backend chỉ trả về tài khoản trong phạm vi của người đăng nhập và kiểm tra lại quyền ở mọi thao tác.
export default function UsersPage({ me }) {
  const [users, setUsers] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [dialog, setDialog] = useState(null); // { type: 'create' | 'edit' | 'reset' | 'delete', user?, customerId? }

  const isSuper = me.role === 'superadmin';

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    Promise.all([apiGet('/users'), apiGet('/customers')])
      .then(([u, c]) => {
        setUsers(u);
        setCustomers(c);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const close = () => setDialog(null);
  const done = (msg) => {
    setDialog(null);
    setNotice(msg);
    load();
  };
  const open = (d) => {
    setNotice('');
    setDialog(d);
  };

  const list = users || [];
  const groups = customers.map((c) => ({
    key: c.id,
    title: c.name,
    meta: `ID ${c.id} · ${c.code}`,
    customerId: c.id,
    users: list.filter((u) => u.customer_id === c.id),
  }));
  if (isSuper) {
    groups.unshift({
      key: 'system',
      title: 'Quản trị hệ thống',
      meta: 'Không thuộc khách hàng nào',
      customerId: null,
      users: list.filter((u) => u.customer_id === null),
    });
  }

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Người dùng</h1>
          <span className="muted">
            {loading && !users ? 'Đang tải...' : `${list.length} tài khoản${isSuper ? ` · ${customers.length} khách hàng` : ''}`}
          </span>
        </div>
        <div className="filter-actions">
          <button className="btn-ghost" onClick={load} disabled={loading}>Tải lại</button>
          <button onClick={() => open({ type: 'create', customerId: isSuper ? '' : me.customer_id })} disabled={!users}>
            Tạo tài khoản
          </button>
        </div>
      </header>

      {error && <div className="error" role="alert">{error}</div>}
      {notice && <div className="notice" role="status">{notice}</div>}

      {users && groups.map((g) => (
        <section key={g.key} className="card">
          <div className="card-title range-head">
            <span>
              {g.title} <span className="muted small">{g.meta} · {g.users.length} tài khoản</span>
            </span>
            {isSuper && (
              <button
                className="btn-ghost btn-sm"
                aria-label={`Tạo tài khoản cho ${g.title}`}
                onClick={() => open({ type: 'create', customerId: g.customerId })}
              >
                Tạo tài khoản
              </button>
            )}
          </div>
          {g.users.length === 0 ? (
            <div className="muted">Chưa có tài khoản.</div>
          ) : (
            <UserTable users={g.users} me={me} onAction={(type, user) => open({ type, user })} />
          )}
        </section>
      ))}

      {dialog?.type === 'create' && (
        <UserForm me={me} customers={customers} customerId={dialog.customerId} onClose={close} onDone={done} />
      )}
      {dialog?.type === 'edit' && (
        <UserForm me={me} customers={customers} user={dialog.user} onClose={close} onDone={done} />
      )}
      {dialog?.type === 'reset' && <ResetPassword user={dialog.user} onClose={close} onDone={done} />}
      {dialog?.type === 'delete' && <DeleteUser user={dialog.user} onClose={close} onDone={done} />}
    </>
  );
}

function UserTable({ users, me, onAction }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Tên đăng nhập</th>
            <th>Họ tên</th>
            <th>Cấp</th>
            <th>Quyền</th>
            <th>Máy lẻ</th>
            <th>Trạng thái</th>
            <th>Đăng nhập gần nhất</th>
            <th><span className="sr-only">Thao tác</span></th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>{u.id}</td>
              <td className="mono">{u.username}</td>
              <td>{u.full_name ?? ''}</td>
              <td>{u.role_level}</td>
              <td>
                <span className={`badge ${ROLE_BADGE[u.role] || 'badge-blue'}`}>{ROLE_LABEL[u.role] || u.role}</span>
              </td>
              <td className="mono">{u.extension ?? ''}</td>
              <td>
                <span className={`badge ${u.is_active ? 'badge-green' : 'badge-red'}`}>
                  {u.is_active ? 'Hoạt động' : 'Đã khoá'}
                </span>
              </td>
              <td>{u.last_login_at ? fmtTime(u.last_login_at) : <span className="muted">Chưa đăng nhập</span>}</td>
              <td>
                {u.id === me.id ? (
                  <span className="muted">Tài khoản của bạn</span>
                ) : (
                  <div className="row-actions">
                    <button className="btn-ghost btn-sm" onClick={() => onAction('edit', u)}>Sửa</button>
                    <button className="btn-ghost btn-sm" onClick={() => onAction('reset', u)}>Đặt lại mật khẩu</button>
                    <button className="btn-ghost btn-danger btn-sm" onClick={() => onAction('delete', u)}>Xóa</button>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FormActions({ onClose, saving, label, danger }) {
  return (
    <div className="form-actions">
      <button type="button" className="btn-ghost" onClick={onClose}>Hủy</button>
      <button type="submit" className={danger ? 'btn-danger-solid' : ''} disabled={saving}>
        {saving ? 'Đang xử lý...' : label}
      </button>
    </div>
  );
}

// Gửi form: giữ hộp thoại mở và hiện lỗi nếu backend từ chối
function useSubmit(action) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await action();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };
  return { error, saving, submit };
}

// Tạo (không có user) hoặc sửa tài khoản
function UserForm({ me, customers, user, customerId, onClose, onDone }) {
  const isSuper = me.role === 'superadmin';
  const [form, setForm] = useState({
    username: user?.username ?? '',
    full_name: user?.full_name ?? '',
    role: user?.role ?? (customerId === null ? 'superadmin' : 'viewer'),
    customer_id: String(user ? user.customer_id ?? '' : customerId ?? ''),
    extension: user?.extension ?? '',
    is_active: user?.is_active ?? true,
    password: '',
  });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const roles = Object.keys(ROLE_LEVEL).filter((r) => ROLE_LEVEL[r] <= ROLE_LEVEL[me.role]);

  const { error, saving, submit } = useSubmit(async () => {
    const body = {
      full_name: form.full_name,
      role: form.role,
      customer_id: form.role === 'superadmin' ? null : Number(form.customer_id),
      extension: form.role === 'agent' ? form.extension : '',
    };
    if (user) {
      await apiPut(`/users/${user.id}`, { ...body, is_active: form.is_active });
      onDone(`Đã cập nhật ${user.username}`);
    } else {
      const username = form.username.trim().toLowerCase();
      await apiPost('/users', { ...body, username, password: form.password });
      onDone(`Đã tạo ${username}. Người dùng sẽ phải đổi mật khẩu ở lần đăng nhập đầu.`);
    }
  });

  return (
    <Modal title={user ? `Sửa ${user.username}` : 'Tạo tài khoản'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        {!user && (
          <label className="field">
            Tên đăng nhập
            <input value={form.username} onChange={set('username')} placeholder="vd: trong.dc" autoComplete="off"
              autoCapitalize="none" spellCheck={false} minLength={3} maxLength={50} required autoFocus />
          </label>
        )}
        <label className="field">
          Họ tên
          <input value={form.full_name} onChange={set('full_name')} maxLength={100} autoComplete="off" />
        </label>
        <label className="field">
          Quyền
          <select value={form.role} onChange={set('role')}>
            {roles.map((r) => <option key={r} value={r}>Cấp {ROLE_LEVEL[r]} - {ROLE_LABEL[r]} ({r})</option>)}
          </select>
        </label>
        {isSuper && form.role !== 'superadmin' && (
          <label className="field">
            Khách hàng
            <select value={form.customer_id} onChange={set('customer_id')} required>
              <option value="">Chọn khách hàng</option>
              {customers.map((c) => <option key={c.id} value={c.id}>ID {c.id} - {c.code} - {c.name}</option>)}
            </select>
          </label>
        )}
        {form.role === 'agent' && (
          <label className="field">
            Máy lẻ
            <input value={form.extension} onChange={set('extension')} maxLength={30} required />
          </label>
        )}
        {user ? (
          <label className="check">
            <input type="checkbox" checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
            Cho phép đăng nhập (bỏ chọn để khoá tài khoản)
          </label>
        ) : (
          <label className="field">
            Mật khẩu tạm (ít nhất 12 ký tự)
            <input type="password" value={form.password} onChange={set('password')} autoComplete="new-password"
              minLength={12} required />
          </label>
        )}
        {error && <div className="error" role="alert">{error}</div>}
        <FormActions onClose={onClose} saving={saving} label={user ? 'Lưu' : 'Tạo tài khoản'} />
      </form>
    </Modal>
  );
}

function ResetPassword({ user, onClose, onDone }) {
  const [password, setPassword] = useState('');
  const { error, saving, submit } = useSubmit(async () => {
    await apiPost(`/users/${user.id}/password`, { password });
    onDone(`Đã đặt lại mật khẩu cho ${user.username}`);
  });
  return (
    <Modal title={`Đặt lại mật khẩu ${user.username}`} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <div className="muted">Tài khoản sẽ bị đăng xuất và phải đổi mật khẩu ở lần đăng nhập tới.</div>
        <label className="field">
          Mật khẩu tạm (ít nhất 12 ký tự)
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password" minLength={12} required autoFocus />
        </label>
        {error && <div className="error" role="alert">{error}</div>}
        <FormActions onClose={onClose} saving={saving} label="Đặt lại mật khẩu" />
      </form>
    </Modal>
  );
}

function DeleteUser({ user, onClose, onDone }) {
  const { error, saving, submit } = useSubmit(async () => {
    await apiDelete(`/users/${user.id}`);
    onDone(`Đã xóa ${user.username}`);
  });
  return (
    <Modal title={`Xóa ${user.username}?`} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <div>Tài khoản bị xóa hẳn, không khôi phục được. Nếu chỉ muốn tạm ngừng, hãy dùng Sửa để khoá tài khoản.</div>
        {error && <div className="error" role="alert">{error}</div>}
        <FormActions onClose={onClose} saving={saving} label="Xóa tài khoản" danger />
      </form>
    </Modal>
  );
}
