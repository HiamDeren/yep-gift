import { useState, type FormEvent } from 'react';
import { login } from '../utils/storage';

export function LoginPage({
  onLogin,
  onBackToStage,
}: {
  onLogin: () => void;
  onBackToStage: () => void;
}) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isChecking, setIsChecking] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsChecking(true);
    const result = await login(password);
    setIsChecking(false);
    if (result.ok) {
      onLogin();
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
          <span>Mật khẩu</span>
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
