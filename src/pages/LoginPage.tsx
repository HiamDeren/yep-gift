import { useState, type FormEvent } from 'react';
import type { User } from '../types';
import { login } from '../utils/storage';

const FALLBACK_ADMIN: User = { id: 'btc', rowNumber: 0, name: 'Ban Tổ Chức', isAdmin: true };

export function LoginPage({
  admins,
  onLogin,
  onBackToStage,
}: {
  admins: User[];
  onLogin: (admin: User) => void;
  onBackToStage: () => void;
}) {
  const [password, setPassword] = useState('');
  const [adminId, setAdminId] = useState('');
  const [error, setError] = useState('');
  const [isChecking, setIsChecking] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsChecking(true);
    const result = await login(password);
    setIsChecking(false);
    if (result.ok) {
      onLogin(admins.find((a) => a.id === adminId) ?? admins[0] ?? FALLBACK_ADMIN);
      return;
    }
    setPassword('');
    setError(result.error ?? 'Không đăng nhập được.');
  };

  return (
    <main className="on-stage stage items-center justify-center p-4">
      <form onSubmit={handleSubmit} className="ticket grid w-full max-w-[440px] gap-6 p-6 sm:p-10">
        <h1 className="font-display text-4xl leading-tight text-stage">Vào Setup</h1>

        <label className="field">
          <span>Mật khẩu Ban Tổ Chức</span>
          <input
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            autoFocus
            required
            className="input input-pass"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={error !== ''}
            aria-describedby="login-error"
          />
          <p id="login-error" role="alert" className="error empty:hidden">
            {error}
          </p>
        </label>

        {admins.length > 0 && (
          <label className="field">
            <span>Bạn là</span>
            <select
              className="input"
              value={adminId || admins[0].id}
              onChange={(e) => setAdminId(e.target.value)}
            >
              {admins.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <button type="submit" className="btn btn-red min-h-14 text-lg" disabled={isChecking}>
          {isChecking ? 'Đang kiểm tra…' : 'Vào Setup'}
        </button>
        <button type="button" className="link" onClick={onBackToStage}>
          Về màn quay số
        </button>
      </form>
    </main>
  );
}
