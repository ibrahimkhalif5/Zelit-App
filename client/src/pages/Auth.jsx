import { useRef, useState } from 'react';
import { LogIn, UserPlus, Mail, Lock, User, Eye, EyeOff } from 'lucide-react';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import FormField from '../components/common/FormField';
import Modal from '../components/common/Modal';
import { useAuth } from '../hooks/useAuth';
import { showError, showSuccess } from '../utils/alerts';

export default function Auth({ onClose, initialMode = 'login', isPage = false, onModeChange }) {
  const { authenticate } = useAuth();
  const [isRegister, setIsRegister] = useState(initialMode === 'register');
  const [formData, setFormData] = useState({ username: '', email: '', password: '' });
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const submissionInFlightRef = useRef(false);

  const handleChange = (e) => {
    if (submissionInFlightRef.current) return;
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submissionInFlightRef.current) return;
    submissionInFlightRef.current = true;
    setLoading(true);

    const submittedAsRegister = isRegister;
    let authenticationError = null;
    try {
      await authenticate(submittedAsRegister ? 'register' : 'login', formData);
    } catch (err) {
      authenticationError = err;
    } finally {
      submissionInFlightRef.current = false;
      setLoading(false);
    }

    if (authenticationError) {
      const message = authenticationError.response?.data?.error || authenticationError.message || 'Try again in a moment.';
      void showError('Authentication failed', message).catch((notificationError) => {
        console.error('Unable to display authentication error:', notificationError);
      });
      return;
    }

    // Close/navigate immediately after AuthContext stores the session. The success alert
    // must not hold the form in its processing state or keep the modal mounted.
    onClose?.();
    void showSuccess(
      submittedAsRegister ? 'Account created' : 'Welcome back',
      submittedAsRegister ? 'Your ZELIT account is ready.' : 'You are signed in.',
    ).catch((notificationError) => {
      console.error('Unable to display authentication success:', notificationError);
    });
  };

  const handleModeChange = () => {
    if (submissionInFlightRef.current) return;
    const nextMode = !isRegister;
    if (isPage && onModeChange) {
      onModeChange(nextMode ? 'register' : 'login');
      return;
    }
    setIsRegister(nextMode);
  };

  const content = (
    <>
      {!isPage && (
          <button className="auth-close-button" type="button" onClick={onClose} aria-label="Close">
          ✕
        </button>
      )}
      <h2 className="auth-heading" id="auth-title">
        {isRegister
          ? <UserPlus color="var(--sonix-accent)" />
          : <LogIn color="var(--sonix-accent)" />}
        {isRegister ? 'Create account' : 'Welcome back'}
      </h2>
      <p className="auth-description">
        {isRegister ? 'Join ZELIT to save tracks and build playlists.' : 'Sign in to continue to your music library.'}
      </p>
      <form className="auth-form" onSubmit={handleSubmit}>
        {isRegister && (
          <FormField
            label="Username"
            name="username"
            type="text"
            minLength={3}
            maxLength={30}
            placeholder="Choose a username"
            autoComplete="username"
            icon={<User size={18} />}
            required
            disabled={loading}
            value={formData.username}
            onChange={handleChange}
          />
        )}
        <FormField
          label="Email address"
          name="email"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          icon={<Mail size={18} />}
          required
          disabled={loading}
          value={formData.email}
          onChange={handleChange}
        />
        <FormField
          label="Password"
          name="password"
          type={isPasswordVisible ? 'text' : 'password'}
          minLength={isRegister ? 8 : undefined}
          maxLength={isRegister ? 72 : undefined}
          placeholder="Enter your password"
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          icon={<Lock size={18} />}
          required
          disabled={loading}
          value={formData.password}
          onChange={handleChange}
          trailingAction={(
            <button
              className="sonix-password-toggle"
              type="button"
              onClick={() => setIsPasswordVisible((visible) => !visible)}
              aria-label={isPasswordVisible ? 'Hide password' : 'Show password'}
              aria-pressed={isPasswordVisible}
              disabled={loading}
            >
              {isPasswordVisible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          )}
        />
        <Button className="auth-submit-button" type="submit" disabled={loading}>
          {loading ? 'Processing...' : isRegister ? 'Create account' : 'Log in'}
        </Button>
      </form>
      <div className="auth-switch">
        {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
        <button className="auth-switch-button" type="button" onClick={handleModeChange}>
          {isRegister ? 'Log in' : 'Register'}
        </button>
      </div>
    </>
  );

  if (isPage) {
    return (
      <main className="auth-page container-xxl">
        <Card as="section" className="auth-dialog auth-page-card" aria-labelledby="auth-title">
          {content}
        </Card>
      </main>
    );
  }

  return <Modal className="auth-dialog" titleId="auth-title" onClose={onClose}>{content}</Modal>;
}
