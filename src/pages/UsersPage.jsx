import { useCallback, useEffect, useState } from 'react';
import { ROLE_BADGE, ROLE_LABEL, apiGet, fmtTime } from '../api.js';

// Danh sách tài khoản (chỉ admin trở lên thấy mục này; backend cũng chặn bằng 403)
export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    apiGet('/users')
      .then(setUsers)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Người dùng</h1>
          <span className="muted">{loading ? 'Đang tải...' : `${users.length} tài khoản`}</span>
        </div>
        <button className="btn-ghost" onClick={load} disabled={loading}>
          Tải lại
        </button>
      </header>

      {error && <div className="error">{error}</div>}

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Tên đăng nhập</th>
                <th>Họ tên</th>
                <th>Quyền</th>
                <th>Máy lẻ</th>
                <th>Trạng thái</th>
                <th>Đăng nhập gần nhất</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="r">{u.id}</td>
                  <td className="mono">{u.username}</td>
                  <td>{u.full_name ?? ''}</td>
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
                </tr>
              ))}
              {!loading && users.length === 0 && !error && (
                <tr>
                  <td colSpan={7} className="muted">
                    Chưa có tài khoản.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
