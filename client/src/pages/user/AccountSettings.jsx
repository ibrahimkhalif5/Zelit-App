import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import ErrorMessage from '../../components/common/ErrorMessage';
import FormField from '../../components/common/FormField';
import PageHeader from '../../components/common/PageHeader';
import { changePassword } from '../../services/authService';

const EMPTY_FORM = { currentPassword: '', newPassword: '', confirmPassword: '' };

export default function AccountSettings() {
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const handleChange = (event) => {
    setFormData((previous) => ({ ...previous, [event.target.name]: event.target.value }));
    setError('');
    setSaved(false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (formData.newPassword !== formData.confirmPassword) {
      setError('The new password and confirmation do not match.');
      return;
    }

    setIsSaving(true);
    setError('');
    setSaved(false);
    try {
      await changePassword({
        currentPassword: formData.currentPassword,
        newPassword: formData.newPassword,
      });
      setFormData(EMPTY_FORM);
      setSaved(true);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to update your password.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="public-page container-xxl">
      <PageHeader title="Account settings" subtitle="Manage the password used to sign in to ZELIT." />
      <Card className="account-settings-card">
        <div className="settings-section-heading">
          <div className="profile-avatar" aria-hidden="true"><KeyRound size={24} /></div>
          <div>
            <h2>Change password</h2>
            <p>Choose a password between 8 and 72 UTF-8 bytes.</p>
          </div>
        </div>

        {error && <ErrorMessage title="Password was not updated">{error}</ErrorMessage>}
        {saved && <div className="profile-success" role="status">Password updated successfully.</div>}

        <form className="account-settings-form" onSubmit={handleSubmit}>
          <FormField
            label="Current password"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            required
            value={formData.currentPassword}
            onChange={handleChange}
          />
          <FormField
            label="New password"
            name="newPassword"
            type="password"
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            required
            value={formData.newPassword}
            onChange={handleChange}
          />
          <FormField
            label="Confirm new password"
            name="confirmPassword"
            type="password"
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            required
            value={formData.confirmPassword}
            onChange={handleChange}
          />
          <Button type="submit" disabled={isSaving}>
            {isSaving ? 'Saving…' : 'Update password'}
          </Button>
        </form>
      </Card>
    </main>
  );
}
