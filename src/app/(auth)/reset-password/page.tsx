import { redirect } from 'next/navigation';

export default function ResetPasswordFallbackPage() {
  redirect('/forgot-password');
}
