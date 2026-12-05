import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import AuthLayout from '../../components/auth/AuthLayout';
import AuthInput from '../../components/auth/AuthInput';
import PasswordInput from '../../components/auth/PasswordInput';
import GoogleButton from '../../components/auth/GoogleButton';
import AuthDivider from '../../components/auth/AuthDivider';
import GuestCheckoutPrompt from '../../components/auth/GuestCheckoutPrompt';
import AuthBenefits from '../../components/auth/AuthBenefits';
import { useAuth } from '../../hooks/useAuth';
import { useCart } from '../../context/CartContext';
import { AUTH_ROUTES, AUTH_SUCCESS_MESSAGES } from '../../constants/auth';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, googleSignIn } = useAuth();

  const fromLocation = (location.state as any)?.from;
  const redirectTarget =
    typeof fromLocation === 'string'
      ? fromLocation
      : fromLocation?.pathname
      ? `${fromLocation.pathname}${fromLocation.search || ''}`
      : AUTH_ROUTES.home;
  const fromCheckout = redirectTarget.startsWith('/checkout');
  const { cartItems } = useCart();
  // Mid-purchase visitors get the guest option at the top; everyone else sees it under the form.
  const buying = fromCheckout || cartItems.length > 0;

  // Guest: go straight to guest checkout when there is something to buy, otherwise keep browsing.
  const continueAsGuest = () => {
    if (fromCheckout || cartItems.length > 0) {
      navigate('/checkout?guest=1', { replace: true });
    } else {
      navigate(fromLocation ? redirectTarget : '/products', { replace: true });
    }
  };

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  const [errors, setErrors] = useState<{ identifier?: string; password?: string; general?: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: { identifier?: string; password?: string } = {};

    if (!identifier.trim()) {
      newErrors.identifier = 'Email address is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier.trim())) {
      newErrors.identifier = 'Please enter a valid email address';
    }

    if (!password) {
      newErrors.password = 'Password is required';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    const result = await login(identifier.trim(), password);

    if (!result.success || !result.user) {
      setErrors({ general: result.error || 'Invalid email or password.' });
      setIsSubmitting(false);
      return;
    }

    navigate(redirectTarget, {
      replace: true,
      state: { authMessage: AUTH_SUCCESS_MESSAGES.login },
    });
  };

  const handleGoogleCredential = async (credential: string) => {
    setErrors({});
    const result = await googleSignIn(credential);
    if (!result.success || !result.user) {
      setErrors({ general: result.error || 'Google sign-in failed.' });
      return;
    }
    navigate(redirectTarget, {
      replace: true,
      state: { authMessage: AUTH_SUCCESS_MESSAGES.google },
    });
  };

  const errorBanner = errors.general && (
    <div role="alert" className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-xl flex items-center gap-2 animate-fade-in">
      <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 20 20" aria-hidden="true">
        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
      </svg>
      <span>{errors.general}</span>
    </div>
  );

  const aside = (
    <div className="flex flex-col gap-4 lg:gap-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Welcome back</h1>
        <p className="text-xs text-slate-500">Sign in to access your downloads and orders.</p>
      </div>
      {errorBanner}
      <GoogleButton
        onCredential={handleGoogleCredential}
        onError={() => setErrors({ general: 'Google sign-in was cancelled or failed.' })}
      />
      <GuestCheckoutPrompt highlight={buying} onContinue={continueAsGuest} />
      <AuthBenefits />
    </div>
  );

  return (
    <AuthLayout type="login" aside={aside}>
      <div className="space-y-4">
        <div className="lg:hidden"><AuthDivider text="or sign in with email" /></div>
        <h2 className="hidden lg:block text-sm font-extrabold text-slate-900">Sign in with email</h2>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <AuthInput
            label="Email Address"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            value={identifier}
            onChange={(e) => {
              setIdentifier(e.target.value);
              if (errors.identifier || errors.general) setErrors((prev) => ({ ...prev, identifier: undefined, general: undefined }));
            }}
            error={errors.identifier}
          />

          <PasswordInput
            label="Password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errors.password || errors.general) setErrors((prev) => ({ ...prev, password: undefined, general: undefined }));
            }}
            error={errors.password}
            rightLabelAction={
              <Link to="/forgot-password" className="text-xs font-semibold text-[#D97706] hover:text-amber-700 transition-colors">
                Forgot password?
              </Link>
            }
          />

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full inline-flex items-center justify-center gap-2 bg-[#F5A000] hover:bg-[#e09200] active:bg-[#c98300] disabled:opacity-60 text-white font-bold text-sm py-3 px-4 rounded-xl shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer"
          >
            {isSubmitting && <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
            {isSubmitting ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <p className="text-center pt-1 text-xs text-slate-500 font-medium">
          New here?{' '}
          <Link to="/register" state={{ from: fromLocation }} className="text-[#D97706] hover:text-amber-700 font-bold transition-colors">
            Create a free account
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
};

export default LoginPage;
