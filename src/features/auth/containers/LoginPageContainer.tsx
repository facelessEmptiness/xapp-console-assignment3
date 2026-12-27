import { Navigate, useLocation } from 'react-router-dom';
import { getErrorMessage } from '../../../shared/lib';
import { ROLE_LABELS } from '../../../shared/model/access';
import { DEMO_ACCOUNTS } from '../../../shared/model/demoAccounts';
import { LoginForm } from '../components/LoginForm';
import { useAuth, useLogin } from '../hooks/useAuth';

const demoAccounts = DEMO_ACCOUNTS.map(({ role, email, password }) => ({
  label: ROLE_LABELS[role],
  email,
  password,
}));

interface FromState {
  from?: { pathname: string; search?: string };
}

export default function LoginPageContainer() {
  const { isAuthenticated } = useAuth();
  const { login, isLoading, error } = useLogin();
  const from = (useLocation().state as FromState | null)?.from;
  const target = from ? `${from.pathname}${from.search ?? ''}` : '/dashboard';

  if (isAuthenticated) return <Navigate to={target} replace />;

  const handleSubmit = (email: string, password: string) => {
    login({ email, password }).catch(() => {
      // The mutation exposes the error; a successful login renders Navigate above.
    });
  };

  return (
    <div className="login-page">
      <LoginForm
        isLoading={isLoading}
        errorMessage={error ? getErrorMessage(error) : undefined}
        demoAccounts={demoAccounts}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
