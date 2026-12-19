// Địa chỉ backend. Để trống => gọi cùng domain (/api), dùng proxy của Vite khi dev
// hoặc reverse proxy khi deploy. Có thể đặt VITE_API_URL=http://host:8080 lúc build.
const BASE = import.meta.env.VITE_API_URL || '';

export async function apiGet(path, params = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== '' && v !== null && v !== undefined) qs.append(k, v);
  }
  const url = `${BASE}/api${path}${qs.toString() ? `?${qs}` : ''}`;
  return request(url);
}

// Gửi JSON
async function send(method, path, data) {
  return request(`${BASE}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
}

export const apiPost = (path, data) => send('POST', path, data);
export const apiPut = (path, data) => send('PUT', path, data);
export const apiDelete = (path) => send('DELETE', path);

// Lỗi có kèm mã HTTP để giao diện phân biệt 401 / 503...
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Cookie đăng nhập (HttpOnly) do trình duyệt tự gửi. Backend khác origin (VITE_API_URL) thì cần 'include'.
const CREDENTIALS = BASE ? 'include' : 'same-origin';

async function request(url, options = {}) {
  let res;
  try {
    res = await fetch(url, { credentials: CREDENTIALS, ...options });
  } catch {
    throw new ApiError(0, 'Không kết nối được backend');
  }
  if (res.status === 204) return null;
  // 401: chưa đăng nhập hoặc phiên hết hạn -> App tự chuyển về trang đăng nhập
  if (res.status === 401) {
    let msg = 'Phiên đăng nhập đã hết hạn';
    try {
      msg = (await res.json())?.error || msg;
    } catch {
      // bỏ qua
    }
    window.dispatchEvent(new Event('auth:unauthorized'));
    throw new ApiError(401, msg);
  }
  // 502/503/504: backend hoặc database chưa sẵn sàng -> giao diện vẫn hiển thị, chỉ báo không có dữ liệu
  if ([502, 503, 504].includes(res.status)) {
    throw new ApiError(res.status, `Backend chưa sẵn sàng (HTTP ${res.status}), đang thử lại...`);
  }
  let body;
  try {
    body = await res.json();
  } catch {
    throw new ApiError(res.status, `Phản hồi không hợp lệ từ backend (HTTP ${res.status})`);
  }
  if (!res.ok) throw new ApiError(res.status, body?.error || `HTTP ${res.status}`);
  return body;
}

// ---- định dạng ----
export const fmtNum = (n) => Number(n || 0).toLocaleString('vi-VN');
export const fmtMoney = (n) => `${Number(n || 0).toLocaleString('vi-VN')} ₫`;
export const fmtPct = (n) => `${Number(n || 0).toFixed(1)}%`;
export const fmtTime = (v) => (v ? new Date(v).toLocaleString('vi-VN') : '');

export function fmtDur(sec) {
  sec = Math.round(sec || 0);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (x) => String(x).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

// Chuyển Date <-> giá trị của input datetime-local (giờ địa phương)
export function toLocalInput(d) {
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}
export const fromLocalInput = (s) => (s ? new Date(s).toISOString() : '');

export function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

// ---- phân quyền (khớp với backend) ----
export const ROLE_LABEL = {
  superadmin: 'Quản trị cấp cao',
  admin: 'Quản trị viên',
  viewer: 'Người xem',
  agent: 'Nhân viên',
};
export const ROLE_BADGE = {
  superadmin: 'badge-red',
  admin: 'badge-amber',
  viewer: 'badge-blue',
  agent: 'badge-green',
};
export const ROLE_LEVEL = { superadmin: 3, admin: 2, viewer: 1, agent: 1 };

// Chỉ dùng để ẩn/hiện giao diện; quyền thật do backend kiểm tra.
export const hasRole = (user, minRole) => (ROLE_LEVEL[user?.role] ?? 0) >= ROLE_LEVEL[minRole];

export const SIDE_LABEL = { CALLER: 'Người gọi', CALLEE: 'Người nghe', SYSTEM: 'Hệ thống' };
