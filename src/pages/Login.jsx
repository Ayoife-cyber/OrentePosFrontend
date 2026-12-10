import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout.jsx';
import FormField from '../components/FormField.jsx';
import Alert from '../components/Alert.jsx';
import Spinner, { FullPageLoader } from '../components/Spinner.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getSetupStatus } from '../services/authService.js';
import { getErrorMessage } from '../services/api.js';

export default function Login() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [status, setStatus] = useState(null);
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    getSetupStatus()
      .then((s) => {
        setStatus(s);
        if (s.needsSetup) navigate('/setup', { replace: true });
      })
      .catch((err) => {
        setStatus({ businessName: null });
        setError(getErrorMessage(err));
      });
  }, [navigate]);

  if (loading || !status) return <FullPageLoader />;
  if (user) return <Navigate to="/" replace />;

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(form);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      businessName={status.businessName}
      logo={status.logo}
      title="Sign in"
      subtitle="Use the username or email your administrator gave you."
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {location.state?.notice && !error && <Alert type="info">{location.state.notice}</Alert>}
        {error && <Alert>{error}</Alert>}
        <FormField label="Username or email" id="identifier" name="identifier" autoComplete="username" value={form.identifier} onChange={onChange} required autoFocus />
        <FormField label="Password" id="password" name="password" type="password" autoComplete="current-password" value={form.password} onChange={onChange} required />
        <button
          type="submit"
          disabled={submitting}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-amber font-semibold text-ink transition-colors hover:bg-amber-deep hover:text-white disabled:cursor-not-allowed disabled:opacity-70"
        >
          {submitting && <Spinner />}
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthLayout>
  );
}
