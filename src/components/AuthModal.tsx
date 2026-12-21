import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Eye,
  EyeOff,
  Mail,
  Phone,
  User as UserIcon,
  Calendar,
  KeyRound,
  ArrowLeft,
  CheckCircle2,
  MoreVertical,
  Trash2,
  RotateCcw,
  MessageCircle,
  Radio,
  Users,
  QrCode,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';
import { ShareQRModal } from './ShareQRModal';
import {
  getUserPassword,
  removeUserPassword,
  getDeviceAccountIds,
  forgetDeviceAccount,
  clearDeviceAccounts,
  getHiddenDeviceAccountIds,
  hideDeviceAccount,
} from '../utils/settingsStore';
import { User } from '../types';

const GENDER_OPTIONS = ['Female', 'Male', 'Prefer not to say'] as const;
type AuthView = 'login' | 'signup' | 'forgot';

export function AuthModal() {
  const { users, login, register, resetPassword } = useAuth();
  const [view, setView] = useState<AuthView>('login');

  // Shared credentials
  const [contact, setContact] = useState(''); // mobile number, email, username, or name
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // New account user information
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [birthday, setBirthday] = useState('');
  const [gender, setGender] = useState<string>('');

  // Device quick-login shortcuts only for accounts previously used on this browser
  const [deviceAccountIds, setDeviceAccountIds] = useState<string[]>(() =>
    getDeviceAccountIds()
  );
  const [hiddenDeviceIds, setHiddenDeviceIds] = useState<string[]>(() =>
    getHiddenDeviceAccountIds()
  );
  const [deviceMenuState, setDeviceMenuState] = useState<{
    user: User;
    top: number;
    left: number;
  } | null>(null);

  // Reset password state
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);

  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  const passwordInputRef = useRef<HTMLInputElement>(null);

  const trimmedContact = contact.trim();
  const looksLikePhone = trimmedContact.length > 0 && /^[\d+\s\-()]+$/.test(trimmedContact);
  const looksLikeEmail = trimmedContact.includes('@');

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');

    if (!trimmedContact) {
      setError('Please enter your mobile number, email, username, or name.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await login(trimmedContact, password);
      if (!res.success) {
        setError(res.error || 'Incorrect email, phone, or password. Please try again.');
      } else {
        setDeviceAccountIds(getDeviceAccountIds());
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');

    if (!firstName.trim()) {
      setError('Please enter your first name.');
      return;
    }
    if (!lastName.trim()) {
      setError('Please enter your last name.');
      return;
    }
    if (!trimmedContact) {
      setError('Please enter your mobile number or email.');
      return;
    }
    if (!password) {
      setError('Please create a password (at least 6 characters).');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (!birthday) {
      setError('Please select your birthday.');
      return;
    }
    if (!gender) {
      setError('Please select your gender.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await register({
        firstName,
        middleName,
        lastName,
        contact: trimmedContact,
        password,
        birthday,
        gender,
      });

      if (!result.ok) {
        setError(result.error || 'Could not create your account. Please try again.');
      } else {
        setDeviceAccountIds(getDeviceAccountIds());
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');
    const targetIdent = resetIdentifier.trim() || trimmedContact;
    if (!targetIdent) {
      setError('Please enter your mobile number, email, username, or name.');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await resetPassword(targetIdent, newPassword);
      if (!res.ok) {
        setError(res.error || 'Could not reset password. Please check your account details.');
      } else {
        setDeviceAccountIds(getDeviceAccountIds());
        setResetSuccess(true);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSelectAccount = async (user: User) => {
    if (isSubmitting) return;
    setError('');
    const savedPass = getUserPassword(user.id);
    const ident = user.email || user.phone || user.username || user.name;
    if (!savedPass) {
      setContact(ident);
      setPassword('');
      setView('login');
      setTimeout(() => {
        passwordInputRef.current?.focus();
      }, 100);
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await login(ident, savedPass);
      if (!res.success) {
        setContact(ident);
        setPassword('');
        setView('login');
        setError('Please re-enter your password for this account.');
        setTimeout(() => {
          passwordInputRef.current?.focus();
        }, 100);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const openForgotPassword = (initialTarget?: string) => {
    setError('');
    setResetSuccess(false);
    setResetIdentifier(initialTarget || trimmedContact);
    setNewPassword('');
    setView('forgot');
  };

  return (
    <div className="fixed inset-0 z-50 bg-gradient-to-br from-slate-100 via-blue-50/40 to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center my-auto">
        {/* Left Brand Story (Desktop) */}
        <div className="hidden lg:block lg:col-span-6 space-y-5 pr-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white font-display font-extrabold text-3xl shadow-md">
              f
            </div>
            <span className="font-display font-extrabold text-3xl text-slate-900 dark:text-white tracking-tight">
              FRIENDS CHAT
            </span>
          </div>
          <h2 className="font-display text-3xl font-bold text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
            Share moments, chat live, and stay close with your circle.
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md">
            Create posts with custom themes and polls, hop onto voice or video calls with live whiteboard sharing, and explore community groups and events.
          </p>
          <div className="space-y-3 pt-2 text-xs text-slate-700 dark:text-slate-300">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <MessageCircle size={16} />
              </div>
              <span className="font-medium">Real-time messaging with reactions, voice notes, and calls</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Radio size={16} />
              </div>
              <span className="font-medium">Interactive polls, stories, reels, and live community broadcasts</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Users size={16} />
              </div>
              <span className="font-medium">Marketplace, events RSVP, groups, pages, and instant search</span>
            </div>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-6 w-full max-w-md mx-auto bg-white dark:bg-slate-900 max-h-[94vh] overflow-y-auto rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-5">
          {/* Header */}
          <div className="text-center space-y-1.5">
            <div className="lg:hidden w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white font-display font-extrabold text-2xl mx-auto shadow-md">
              f
            </div>
            <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
              {view === 'login'
                ? 'Welcome back'
                : view === 'signup'
                ? 'Create an account'
                : 'Reset password'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {view === 'login'
                ? 'Sign in to FRIENDS CHAT to connect with friends.'
                : view === 'signup'
                ? 'Quick and easy setup — join in seconds.'
                : 'Find your account and set a new password.'}
            </p>
          </div>

        {error && (
          <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 p-3.5 rounded-xl text-xs font-semibold space-y-2">
            <p>{error}</p>
          </div>
        )}

        {/* LOGIN FORM */}
        {view === 'login' && (
          <form onSubmit={handleLoginSubmit} className="space-y-3.5">
            <div className="relative">
              {looksLikePhone ? (
                <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-blue-500 pointer-events-none" />
              ) : (
                <Mail size={16} className={`absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${looksLikeEmail ? 'text-blue-500' : 'text-slate-400'}`} />
              )}
              <input
                type="text"
                placeholder="Mobile number, email, or name"
                value={contact}
                onChange={(e) => {
                  setContact(e.target.value);
                  setError('');
                }}
                autoComplete="username"
                className="w-full bg-slate-50 dark:bg-slate-800 pl-10 pr-4 py-3 rounded-xl text-sm text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="space-y-1">
              <div className="relative">
                <input
                  ref={passwordInputRef}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  autoComplete="current-password"
                  className="w-full bg-slate-50 dark:bg-slate-800 px-4 pr-20 py-3 rounded-xl text-sm text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  <span>{showPassword ? 'Hide' : 'Show'}</span>
                </button>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => openForgotPassword()}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline pt-0.5 cursor-pointer font-medium"
                >
                  Forgot password?
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold py-3.5 rounded-xl shadow-lg transition-all text-base cursor-pointer"
            >
              {isSubmitting ? 'Logging In...' : 'Log In'}
            </button>
          </form>
        )}

        {/* SIGN UP FORM */}
        {view === 'signup' && (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="relative">
                <UserIcon size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="First Name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  autoComplete="given-name"
                  className="w-full bg-slate-50 dark:bg-slate-800 pl-10 pr-3 py-3 rounded-xl text-sm text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 outline-none focus:border-blue-600"
                />
              </div>

              <input
                type="text"
                placeholder="Middle Name (optional)"
                value={middleName}
                onChange={(e) => setMiddleName(e.target.value)}
                autoComplete="additional-name"
                className="w-full bg-slate-50 dark:bg-slate-800 px-3.5 py-3 rounded-xl text-sm text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 outline-none focus:border-blue-600"
              />
            </div>

            <div className="relative">
              <UserIcon size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Last Name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                autoComplete="family-name"
                className="w-full bg-slate-50 dark:bg-slate-800 pl-10 pr-4 py-3 rounded-xl text-sm text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 outline-none focus:border-blue-600"
              />
            </div>

            <div className="relative">
              {looksLikePhone ? (
                <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-blue-500 pointer-events-none" />
              ) : (
                <Mail size={16} className={`absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${looksLikeEmail ? 'text-blue-500' : 'text-gray-400'}`} />
              )}
              <input
                type="text"
                placeholder="Mobile number or email"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                autoComplete="username"
                className="w-full bg-gray-50 dark:bg-gray-800 pl-10 pr-4 py-3 rounded-xl text-sm text-gray-900 dark:text-white border border-gray-300 dark:border-gray-700 outline-none focus:border-blue-600"
              />
            </div>

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="New password (min. 6 characters)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                className="w-full bg-gray-50 dark:bg-gray-800 px-4 pr-20 py-3 rounded-xl text-sm text-gray-900 dark:text-white border border-gray-300 dark:border-gray-700 outline-none focus:border-blue-600"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-200/70 dark:hover:bg-gray-700/70 transition-colors cursor-pointer"
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                <span>{showPassword ? 'Hide' : 'Show'}</span>
              </button>
            </div>

            <div className="space-y-3 pt-1 border-t border-gray-100 dark:border-gray-800">
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 pt-1">
                Personal Information
              </p>

              {/* Birthday */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
                  <Calendar size={13} className="text-gray-400" />
                  Birthday
                </label>
                <input
                  type="date"
                  value={birthday}
                  onChange={(e) => setBirthday(e.target.value)}
                  max={new Date().toISOString().split('T')[0]}
                  className="w-full bg-gray-50 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white border border-gray-300 dark:border-gray-700 outline-none focus:border-blue-600"
                />
              </div>

              {/* Gender */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">
                  Gender
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {GENDER_OPTIONS.map((option) => {
                    const active = gender === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setGender(option)}
                        className={`px-2 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer truncate ${
                          active
                            ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-600 text-blue-700 dark:text-blue-300 shadow-xs'
                            : 'bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                        }`}
                      >
                        {option === 'Prefer not to say' ? 'Other' : option}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold py-3.5 rounded-xl shadow-lg transition-all text-base cursor-pointer"
            >
              {isSubmitting ? 'Creating Account...' : 'Sign Up'}
            </button>
          </form>
        )}

        {/* FORGOT / RESET PASSWORD FORM */}
        {view === 'forgot' && (
          <form onSubmit={handleResetPasswordSubmit} className="space-y-3.5">
            {resetSuccess ? (
              <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 p-4 rounded-xl text-xs font-medium space-y-2 text-center">
                <CheckCircle2 size={24} className="mx-auto text-emerald-600" />
                <p className="font-bold text-sm">Password updated successfully!</p>
                <p>You are now logged into FRIENDS CHAT.</p>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Your Mobile number, Email, or Name
                  </label>
                  <input
                    type="text"
                    placeholder="Enter registered contact or name"
                    value={resetIdentifier}
                    onChange={(e) => setResetIdentifier(e.target.value)}
                    className="w-full bg-gray-50 dark:bg-gray-800 px-4 py-3 rounded-xl text-sm text-gray-900 dark:text-white border border-gray-300 dark:border-gray-700 outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Create New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      placeholder="New password (min. 6 characters)"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full bg-gray-50 dark:bg-gray-800 px-4 pr-20 py-3 rounded-xl text-sm text-gray-900 dark:text-white border border-gray-300 dark:border-gray-700 outline-none focus:border-blue-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-gray-500 dark:text-gray-400 hover:text-blue-600 transition-colors"
                    >
                      {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      <span>{showNewPassword ? 'Hide' : 'Show'}</span>
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold py-3.5 rounded-xl shadow-lg transition-all text-sm cursor-pointer"
                >
                  {isSubmitting ? 'Updating Password...' : 'Reset Password & Log In'}
                </button>
              </>
            )}
          </form>
        )}

        {/* Switch mode links */}
        <div className="text-center pt-1 space-y-1">
          {view === 'forgot' ? (
            <button
              type="button"
              onClick={() => {
                setView('login');
                setError('');
              }}
              className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              <ArrowLeft size={14} />
              Back to Log In
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setView(view === 'login' ? 'signup' : 'login');
                setError('');
                setShowPassword(false);
              }}
              className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              {view === 'login' ? 'Create new account' : 'Already have an account? Log In'}
            </button>
          )}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
            >
              <QrCode size={14} className="text-blue-600 dark:text-blue-400" />
              Scan QR to open on phone
            </button>
          </div>
        </div>

        <ShareQRModal isOpen={showQrModal} onClose={() => setShowQrModal(false)} />

        {/* ACCOUNTS SAVED ON THIS DEVICE ONLY */}
        {view === 'login' && (() => {
          const visibleDeviceUsers = users.filter(
            (u) => deviceAccountIds.includes(u.id) && !hiddenDeviceIds.includes(u.id)
          );
          if (visibleDeviceUsers.length === 0) return null;
          return (
            <>
              <hr className="border-slate-200 dark:border-slate-800" />
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    Saved on this Device
                  </p>
                  {visibleDeviceUsers.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        visibleDeviceUsers.forEach((u) => removeUserPassword(u.id));
                        setDeviceAccountIds(clearDeviceAccounts());
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 cursor-pointer"
                    >
                      <RotateCcw size={11} />
                      Clear all
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                  {visibleDeviceUsers.map((user) => (
                    <div
                      key={user.id}
                      className="relative flex items-center gap-2 p-2 pr-7 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-900/30 border border-slate-200 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-600 transition-all group"
                    >
                      <button
                        type="button"
                        onClick={() => void handleSelectAccount(user)}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <Avatar
                          src={user.avatar}
                          alt={user.name}
                          className="w-8 h-8 rounded-full shrink-0"
                          iconSize={15}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400">
                            {user.name}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {user.email || user.phone || `@${user.username}`}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (deviceMenuState?.user.id === user.id) {
                            setDeviceMenuState(null);
                            return;
                          }
                          const rect = e.currentTarget.getBoundingClientRect();
                          setDeviceMenuState({
                            user,
                            top: Math.min(window.innerHeight - 80, rect.bottom + 4),
                            left: Math.max(8, Math.min(window.innerWidth - 208, rect.right - 200)),
                          });
                        }}
                        title={`Account options for ${user.name}`}
                        aria-label={`Account options for ${user.name}`}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <MoreVertical size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {deviceMenuState &&
                createPortal(
                  <div
                    onMouseDown={(e) => e.stopPropagation()}
                    style={{ top: deviceMenuState.top, left: deviceMenuState.left }}
                    className="fixed z-[100] w-52 bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 p-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = deviceMenuState.user.id;
                        removeUserPassword(targetId);
                        setDeviceAccountIds(forgetDeviceAccount(targetId));
                        setHiddenDeviceIds(hideDeviceAccount(targetId));
                        setDeviceMenuState(null);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer text-left"
                    >
                      <Trash2 size={13} />
                      Remove account from device
                    </button>
                  </div>,
                  document.body
                )}
            </>
          );
        })()}
        </div>
      </div>
    </div>
  );
}