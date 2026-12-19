'use client';
import { useState } from 'react';

export default function PasswordSettings({
  update,
}: {
  update: (current: string, next: string) => Promise<void>;
}) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  return (
    <div className="password-box">
      <h3>Şifremi değiştir</h3>
      <p>Giriş şifreni buradan güncelleyebilirsin.</p>
      <form
        className="compact-form-grid"
        onSubmit={async (e) => {
          e.preventDefault();
          setError('');
          setNotice('');
          if (next !== confirm) {
            setError('Yeni şifreler aynı olmalı.');
            return;
          }
          if (next === current) {
            setError('Yeni şifren mevcut şifrenden farklı olmalı.');
            return;
          }
          setBusy(true);
          try {
            await update(current, next);
            setNotice('Şifren değiştirildi.');
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setCurrent('');
            setNext('');
            setConfirm('');
            setBusy(false);
          }
        }}
      >
        <label>
          Mevcut şifre
          <input
            type="password"
            required
            autoComplete="current-password"
            maxLength={256}
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </label>
        <label>
          Yeni şifre
          <input
            type="password"
            required
            autoComplete="new-password"
            minLength={6}
            maxLength={128}
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
        </label>
        <label>
          Yeni şifre tekrar
          <input
            type="password"
            required
            autoComplete="new-password"
            minLength={6}
            maxLength={128}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </label>
        <div className="compact-drawer-foot">
          <button className="primary" disabled={busy}>
            {busy ? 'Güncelleniyor…' : 'Şifremi Güncelle'}
          </button>
        </div>
      </form>
      {error && (
        <p className="alert compact-alert" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="compact-notice" role="status">
          ✓ {notice}
        </p>
      )}
    </div>
  );
}
