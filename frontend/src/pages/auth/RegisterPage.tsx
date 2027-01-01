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
import {
  AUTH_ROUTES,
  AUTH_SUCCESS_MESSAGES,
  PHONE_PATTERN,
} from '../../constants/auth';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { register, googleSignIn } = useAuth();

  const fromLocation = (location.state as any)?.from;
  const redirectTarget =
    typeof fromLocation === 'string'
      ? fromLocation
      : fromLocation?.pathname
      ? `${fromLocation.pathname}${fromLocation.search || ''}`
      : AUTH_ROUTES.home;
  const { cartItems } = useCart();
  const buying = redirectTarget.startsWith('/checkout') || cartItems.length > 0;

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);

  interface Errors {
    fullName?: string;
    email?: string;
    mobileNumber?: string;
    password?: string;
    confirmPassword?: string;
    agreeTerms?: string;
    general?: string;
  }

  const [errors, setErrors] = useState<Errors>({});

  // Live password feedback (same rule as the server: at least 8 characters).
  const strength = (() => {
    if (!password) return null;
    let score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
    if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++;
    if (password.length < 8) return { bars: 1, label: 'Too short', color: 'bg-rose-500', text: 'text-rose-600' };
    if (score <= 2) return { bars: 2, label: 'Fair', color: 'bg-amber-500', text: 'text-amber-600' };
    if (score === 3) return { bars: 3, label: 'Good', color: 'bg-emerald-500', text: 'text-emerald-600' };
    return { bars: 4, label: 'Strong', color: 'bg-emerald-600', text: 'text-emerald-700' };
  })();
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: Errors = {};

    if (!fullName.trim()) {
      newErrors.fullName = 'Full name is required';
    }

    if (!email.trim()) {
      newErrors.email = 'Email address is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = 'Please enter a valid email address';
    }

    if (!mobileNumber.trim()) {
      newErrors.mobileNumber = 'Mobile number is required';
    } else if (!PHONE_PATTERN.test(mobileNumber.replace(/[\s-]/g, ''))) {
      newErrors.mobileNumber = 'Please enter a valid mobile number';
    }

    if (!password) {
      newErrors.password = 'Password is required';
    } else if (password.length < 8) {
      newErrors.password = 'Password must contain at least 8 characters';
    }

    if (!confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password';
    } else if (password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    if (!agreeTerms) {
      newErrors.agreeTerms = 'Please accept Terms of Service';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    const result = await register({
      fullName: fullName.trim(),
      email: email.trim(),
      mobileNumber: mobileNumber.trim(),
      password,
    });

    if (!result.success || !result.user) {
      setErrors({ general: result.error || 'Registration failed. Please try again.' });
      setIsSubmitting(false);
      return;
    }

    navigate(redirectTarget, {
      replace: true,
      state: { authMessage: AUTH_SUCCESS_MESSAGES.register },
    });
  };

  const handleGoogleCredential = async (credential: string) => {
    const result = await googleSignIn(credential);
    if (result.success) {
      navigate(redirectTarget, {
        replace: true,
        state: { authMessage: AUTH_SUCCESS_MESSAGES.google },
      });
    } else {
      setErrors({ general: result.error || 'Google sign-up failed.' });
    }
  };

  const clear = (key: keyof Errors) => {
    if (errors[key] || errors.general) setErrors((prev) => ({ ...prev, [key]: undefined, general: undefined }));
  };

  const aside = (
    <div className="flex flex-col gap-4 lg:gap-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Create your free account</h1>
        <p className="text-xs text-slate-500">Keep every purchase in one place, with lifetime downloads.</p>
      </div>
      {errors.general && (
        <div role="alert" className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-xl animate-fade-in">
          {errors.general}
        </div>
      )}
      <GoogleButton
        onCredential={handleGoogleCredential}
        onError={() => setErrors({ general: 'Google sign-up was cancelled or failed.' })}
      />
      {buying && <GuestCheckoutPrompt highlight onContinue={() => navigate('/checkout?guest=1', { replace: true })} />}
      <AuthBenefits />
    </div>
  );

  return (
    <AuthLayout type="register" aside={aside}>
      <div className="space-y-4">
        <div className="lg:hidden"><AuthDivider text="or sign up with email" /></div>
        <h2 className="hidden lg:block text-sm font-extrabold text-slate-900">Sign up with email</h2>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <AuthInput
              label="Full Name"
              type="text"
              autoComplete="name"
              placeholder="Rahul Sharma"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                clear('fullName');
              }}
              error={errors.fullName}
            />
            <AuthInput
              label="Mobile Number"
              type="tel"
              autoComplete="tel-national"
              inputMode="numeric"
              placeholder="9876543210"
              prefixElement={<span className="font-semibold text-slate-600">+91</span>}
              value={mobileNumber}
              onChange={(e) => {
                setMobileNumber(e.target.value);
                clear('mobileNumber');
              }}
              error={errors.mobileNumber}
            />
          </div>

          <AuthInput
            label="Email Address"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              clear('email');
            }}
            error={errors.email}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <PasswordInput
              label="Password"
              autoComplete="new-password"
              placeholder="Min. 8 characters"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clear('password');
              }}
              error={errors.password}
            />
            <PasswordInput
              label="Confirm Password"
              autoComplete="new-password"
              placeholder="Re-enter password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                clear('confirmPassword');
              }}
              error={errors.confirmPassword}
            />
          </div>

          {(strength || passwordsMatch) && !errors.password && !errors.confirmPassword && (
            <div className="flex items-center gap-3 -mt-1" aria-live="polite">
              {strength && (
                <>
                  <div className="flex flex-1 gap-1">
                    {[1, 2, 3, 4].map((n) => (
                      <span key={n} className={`h-1 flex-1 rounded-full ${n <= strength.bars ? strength.color : 'bg-slate-200'}`} />
                    ))}
                  </div>
                  <span className={`text-[11px] font-semibold ${strength.text}`}>{strength.label}</span>
                </>
              )}
              {passwordsMatch && <span className="text-[11px] font-semibold text-emerald-600">✓ Passwords match</span>}
            </div>
          )}

          <div className="space-y-1">
            <div className="flex items-start gap-2">
              <input
                id="terms-checkbox"
                type="checkbox"
                checked={agreeTerms}
                onChange={(e) => {
                  setAgreeTerms(e.target.checked);
                  clear('agreeTerms');
                }}
                className="w-3.5 h-3.5 mt-0.5 rounded border-slate-300 cursor-pointer accent-[#F5A000] shrink-0"
              />
              <label htmlFor="terms-checkbox" className="text-xs text-slate-600 leading-tight select-none cursor-pointer">
                I agree to the{' '}
                <a href="#terms" onClick={(e) => e.preventDefault()} className="text-[#D97706] font-semibold hover:underline">
                  Terms of Service
                </a>{' '}
                and{' '}
                <a href="/privacy-policy" target="_blank" rel="noreferrer" className="text-[#D97706] font-semibold hover:underline">
                  Privacy Policy
                </a>
              </label>
            </div>
            {errors.agreeTerms && <p className="text-[11px] text-red-600 font-medium pl-1">{errors.agreeTerms}</p>}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full inline-flex items-center justify-center gap-2 bg-[#F5A000] hover:bg-[#e09200] active:bg-[#c98300] disabled:opacity-60 text-white font-bold text-sm py-3 px-4 rounded-xl shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer"
          >
            {isSubmitting && <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
            {isSubmitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-center pt-1 text-xs text-slate-500 font-medium">
          Already have an account?{' '}
          <Link to="/login" state={{ from: fromLocation }} className="text-[#D97706] hover:text-amber-700 font-bold transition-colors">
            Sign In
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
};

export default RegisterPage;
