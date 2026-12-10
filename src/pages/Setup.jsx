import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout.jsx';
import FormField from '../components/FormField.jsx';
import Alert from '../components/Alert.jsx';
import Spinner, { FullPageLoader } from '../components/Spinner.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getSetupStatus } from '../services/authService.js';
import { getErrorMessage } from '../services/api.js';

export default function Setup() {
  const { user, loading, setup } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    businessName: '',
    fullName: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    setupKey: '',
  });

  useEffect(() => {
    getSetupStatus()
      .then((s) => {
        setStatus(s);
        if (!s.needsSetup) navigate('/login', { replace: true });
      })
      .catch((err) => {
        setStatus({ needsSetup: true, setupKeyRequired: false });
        setError(getErrorMessage(err));
      });
  }, [navigate]);

  if (loading || !status) return <FullPageLoader label="Checking setup status…" />;
  if (user) return <Navigate to="/" replace />;

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await setup({
        businessName: form.businessName.trim(),
        fullName: form.fullName.trim(),
        username: form.username.trim().toLowerCase(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        ...(status.setupKeyRequired ? { setupKey: form.setupKey } : {}),
      });
      navigate('/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      businessName={form.businessName || 'Restaurant POS'}
      title="Initial POS Setup"
      subtitle="Create your restaurant profile and first administrator account."
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {error && <Alert>{error}</Alert>}

        <FormField
          label="Restaurant / Lounge name"
          id="businessName"
          name="businessName"
          placeholder="e.g. Velvet Grill & Lounge"
          value={form.businessName}
          onChange={onChange}
          required
          autoFocus
        />

        <FormField
          label="Administrator full name"
          id="fullName"
          name="fullName"
          placeholder="e.g. Ada Okafor"
          value={form.fullName}
          onChange={onChange}
          required
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Username"
            id="username"
            name="username"
            placeholder="admin"
            autoComplete="username"
            value={form.username}
            onChange={onChange}
            required
          />
          <FormField
            label="Email address"
            id="email"
            name="email"
            type="email"
            placeholder="admin@restaurant.com"
            autoComplete="email"
            value={form.email}
            onChange={onChange}
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Password"
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            hint="Min. 8 chars with letter & number"
            value={form.password}
            onChange={onChange}
            required
          />
          <FormField
            label="Confirm password"
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={form.confirmPassword}
            onChange={onChange}
            required
          />
        </div>

        {status.setupKeyRequired && (
          <FormField
            label="Setup key"
            id="setupKey"
            name="setupKey"
            type="password"
            hint="Required by server configuration (SETUP_KEY)."
            value={form.setupKey}
            onChange={onChange}
            required
          />
        )}

        <button
          type="submit"
          disabled={submitting}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-amber font-semibold text-ink transition-colors hover:bg-amber-deep hover:text-white disabled:cursor-not-allowed disabled:opacity-70"
        >
          {submitting && <Spinner />}
          {submitting ? 'Creating account…' : 'Complete setup'}
        </button>
      </form>
    </AuthLayout>
  );
}
