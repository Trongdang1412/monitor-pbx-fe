import { useCallback, useEffect, useState } from 'react';
import Dashboard from './pages/Dashboard.jsx';
import CdrPage from './pages/CdrPage.jsx';
import UsersPage from './pages/UsersPage.jsx';
import Login from './pages/Login.jsx';
import ChangePasswordForm from './pages/ChangePassword.jsx';
import Modal from './Modal.jsx';
import { ROLE_BADGE, ROLE_LABEL, apiGet, apiPost, hasRole } from './api.js';

// minRole: role thấp nhất được thấy mục này trên menu (quyền thật do backend kiểm tra)
const PAGES = [
  { key: 'dashboard', label: 'Dashboard', icon: '▦', minRole: 'viewer' },
  { key: 'cdr', label: 'CDR', icon: '☰', minRole: 'viewer' },
  { key: 'users', label: 'Người dùng', icon: '☺', minRole: 'admin' },
];

// Điều hướng đơn giản bằng hash (#dashboard, #cdr, #users)
function usePage() {
  const read = () => (window.location.hash.replace('#', '') || 'dashboard');
  const [page, setPage] = useState(read);
  useEffect(() => {
    const onHash = () => setPage(read());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  return page;
}

export default function App() {
  // undefined = đang kiểm tra phiên, null = chưa đăng nhập
  const [user, setUser] = useState(undefined);
  // true = chưa hỏi được backend về phiên đăng nhập (backend/DB chưa sẵn sàng)
  const [backendDown, setBackendDown] = useState(false);

  const checkSession = useCallback(() => {
    apiGet('/me')
      .then((u) => {
        setBackendDown(false);
        setUser(u);
      })
      .catch((e) => {
        // Lỗi gì cũng hiện trang đăng nhập, backend chưa sẵn sàng thì thử lại ngầm
        setBackendDown(e.status !== 401);
        setUser(null);
      });
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  // Backend chưa sẵn sàng lúc tải trang: thử lại mỗi 5 giây để khôi phục phiên cũ (nếu còn)
  useEffect(() => {
    if (!backendDown || user) return undefined;
    const t = setInterval(checkSession, 5000);
    return () => clearInterval(t);
  }, [backendDown, user, checkSession]);

  // Bất kỳ API nào trả 401 (phiên hết hạn, bị đăng xuất từ nơi khác...) -> về trang đăng nhập
  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener('auth:unauthorized', onUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', onUnauthorized);
  }, []);

  const logout = useCallback(() => {
    apiPost('/logout')
      .catch(() => {}) // dù lỗi vẫn về trang đăng nhập
      .finally(() => setUser(null));
  }, []);

  if (user === undefined) {
    return (
      <div className="login-page">
        <div className="login-card">
          <span className="muted">Đang tải...</span>
        </div>
      </div>
    );
  }
  if (user === null) return <Login onLogin={setUser} />;

  // Đang dùng mật khẩu tạm: phải đổi xong mới vào được (backend cũng chặn các API khác)
  if (user.must_change_password) {
    return (
      <div className="login-page">
        <div className="login-card">
          <div className="brand">
            <span className="brand-dot">☎</span> Monitor PBX
          </div>
          <h1>Đổi mật khẩu</h1>
          <div className="muted">Bạn đang dùng mật khẩu tạm. Hãy đặt mật khẩu riêng để tiếp tục.</div>
          <ChangePasswordForm
            onDone={() => setUser({ ...user, must_change_password: false })}
            onCancel={logout}
            cancelLabel="Đăng xuất"
          />
        </div>
      </div>
    );
  }

  return <Shell user={user} onLogout={logout} />;
}

function Shell({ user, onLogout }) {
  const hashPage = usePage();
  const [changingPassword, setChangingPassword] = useState(false);
  const pages = PAGES.filter((p) => hasRole(user, p.minRole));
  const page = pages.some((p) => p.key === hashPage) ? hashPage : 'dashboard';

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-dot">☎</span> Monitor PBX
        </div>
        <nav>
          {pages.map((p) => (
            <a key={p.key} href={`#${p.key}`} className={`nav-item${page === p.key ? ' active' : ''}`}>
              <span className="nav-icon">{p.icon}</span>
              {p.label}
            </a>
          ))}
        </nav>
        <div className="user-box">
          <div className="user-name">{user.full_name || user.username}</div>
          <span className={`badge ${ROLE_BADGE[user.role] || 'badge-blue'}`}>{ROLE_LABEL[user.role] || user.role}</span>
          {user.customer_name && <div className="muted small">{user.customer_code} - {user.customer_name}</div>}
          {user.role === 'agent' && <div className="muted small">Máy lẻ {user.extension}</div>}
          <button className="btn-ghost logout" onClick={() => setChangingPassword(true)}>
            Đổi mật khẩu
          </button>
          <button className="btn-ghost logout" onClick={onLogout}>
            Đăng xuất
          </button>
        </div>
      </aside>
      <main className="main">
        {page === 'cdr' && <CdrPage user={user} />}
        {page === 'users' && <UsersPage me={user} />}
        {page === 'dashboard' && <Dashboard user={user} />}
      </main>
      {changingPassword && (
        <Modal title="Đổi mật khẩu" onClose={() => setChangingPassword(false)}>
          <ChangePasswordForm onDone={() => setChangingPassword(false)} onCancel={() => setChangingPassword(false)} />
        </Modal>
      )}
    </div>
  );
}
