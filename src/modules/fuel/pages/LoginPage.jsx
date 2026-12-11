import { useState } from 'react';
import { Fuel, Lock, Mail } from 'lucide-react';
import { Button, Heading, Icon, Surface, Text, TextInput } from '@shared/components/atoms';
import { BrandLogo, FormField } from '@shared/components/molecules';
import { useAuth } from '../context/AuthContext';
import { useToast } from '@shared/context/ToastContext';

export function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const me = await login(email.trim(), password);
      toast.success(`Welcome back, ${me.full_name}.`);
    } catch (err) {
      toast.error(err.message || 'Sign in failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen login-bg-symmetrical relative overflow-hidden flex items-center justify-center p-4">
      {/* Symmetrical geometric framing accents */}
      <div className="pointer-events-none fixed inset-0">
        <div className="absolute top-0 inset-x-0 h-[3px] bg-brand" />
        <div className="absolute bottom-0 inset-x-0 h-[3px] bg-brand" />
        <div className="hidden sm:block absolute top-10 left-10 w-24 h-24 bg-sky-soft/70" />
        <div className="hidden sm:block absolute top-10 right-10 w-24 h-24 bg-sky-soft/70" />
        <div className="hidden sm:block absolute bottom-10 left-10 w-24 h-24 bg-sky-soft/70" />
        <div className="hidden sm:block absolute bottom-10 right-10 w-24 h-24 bg-sky-soft/70" />
      </div>

      <Surface elevation="md" className="relative z-10 w-full max-w-[420px] p-6 sm:p-8 flex flex-col gap-6">
        <div className="w-full h-[3px] bg-sky -mt-6 sm:-mt-8" />

        <div className="flex flex-col items-center text-center gap-2 pt-1">
          <BrandLogo name="FuelFlow" icon={Fuel} />
          <Heading as="h1" size="lg" className="mt-2">
            Sign In
          </Heading>
          <Text size="sm" tone="muted">
            Enter your account credentials to continue
          </Text>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <FormField id="login-email" label="Work Email" required>
            <TextInput
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              autoComplete="email"
              leftIcon={<Icon as={Mail} size="sm" />}
              required
            />
          </FormField>

          <FormField id="login-password" label="Password" required>
            <TextInput
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              leftIcon={<Icon as={Lock} size="sm" />}
              required
            />
          </FormField>

          <Button type="submit" variant="primary" fullWidth disabled={submitting} className="mt-1">
            {submitting ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>
      </Surface>
    </div>
  );
}
