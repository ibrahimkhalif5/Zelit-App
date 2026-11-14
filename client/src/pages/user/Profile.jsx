import { useState } from 'react';
import { CalendarDays, Mail, UserRound } from 'lucide-react';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import ErrorMessage from '../../components/common/ErrorMessage';
import FormField from '../../components/common/FormField';
import PageHeader from '../../components/common/PageHeader';
import { useAuth } from '../../hooks/useAuth';

const formatDate = (value) => {
  if (!value) return 'Not available';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Not available'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(date);
};

export default function Profile() {
  const { user, updateProfile } = useAuth();
  const [formData, setFormData] = useState({ username: user.username, email: user.email || '' });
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
    setIsSaving(true);
    setError('');
    setSaved(false);
    try {
      const updated = await updateProfile(formData);
      setFormData({ username: updated.username, email: updated.email });
      setSaved(true);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to update your profile.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="public-page container-xxl">
      <PageHeader title="Profile settings" subtitle="Update the profile details saved with your account." />
      <Card className="profile-card">
        <div className="profile-avatar" aria-hidden="true"><UserRound size={28} /></div>
        <div className="profile-heading">
          <h2>{user.username}</h2>
          <Badge variant="accent">{user.role}</Badge>
        </div>
        <p className="profile-joined"><CalendarDays size={15} /> Member since {formatDate(user.createdAt)}</p>

        {error && <ErrorMessage title="Profile was not updated">{error}</ErrorMessage>}
        {saved && <div className="profile-success" role="status">Profile updated successfully.</div>}

        <form className="profile-form" onSubmit={handleSubmit}>
          <FormField
            label="Username"
            name="username"
            type="text"
            minLength={3}
            maxLength={30}
            required
            value={formData.username}
            onChange={handleChange}
            icon={<UserRound size={17} />}
          />
          <FormField
            label="Email address"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={formData.email}
            onChange={handleChange}
            icon={<Mail size={17} />}
          />
          <Button type="submit" disabled={isSaving}>
            {isSaving ? 'Saving…' : 'Save profile'}
          </Button>
        </form>
        <p className="provider-note">Your account role is managed by the application and cannot be changed here.</p>
      </Card>
    </main>
  );
}
