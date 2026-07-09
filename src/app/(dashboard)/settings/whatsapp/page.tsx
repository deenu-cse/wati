'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import {
  Loader2,
  Plug,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  Shield,
  Info,
} from 'lucide-react';

export default function WhatsAppSettingsPage() {
  const queryClient = useQueryClient();
  const { setWaAccountId } = useAuthStore();
  const [showToken, setShowToken] = useState(false);
  const [form, setForm] = useState({
    wabaId: '',
    phoneNumberId: '',
    accessToken: '',
    phoneNumber: '',
    businessDisplayName: '',
  });

  // Fetch current status
  const { data: statusData, isLoading: statusLoading } = useQuery({
    queryKey: ['whatsapp-status'],
    queryFn: () => api.get('/whatsapp/status'),
  });

  const status = statusData?.data;

  // Pre-fill form if account exists
  useEffect(() => {
    if (status?.account) {
      setForm((prev) => ({
        ...prev,
        wabaId: status.account.wabaId || '',
        phoneNumberId: status.account.phoneNumberId || '',
        phoneNumber: status.account.phoneNumber || '',
        businessDisplayName: status.account.businessDisplayName || '',
      }));
      setWaAccountId(status.account._id);
    }
  }, [status, setWaAccountId]);

  // Connect mutation
  const connectMutation = useMutation({
    mutationFn: () => api.post('/whatsapp/connect', form),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['whatsapp-status'] });
      if (data.data?.id) {
        setWaAccountId(data.data.id);
      }
      toast.success(data.message);
      setForm((prev) => ({ ...prev, accessToken: '' })); // Clear token from form
    },
    onError: (err: any) => toast.error(err.message),
  });

  return (
    <div className="h-screen overflow-y-auto">
      <div className="max-w-2xl mx-auto py-8 px-6">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-zinc-900">WhatsApp Settings</h1>
          <p className="text-zinc-500 text-sm mt-1">Connect your WhatsApp Business Account to start receiving messages</p>
        </div>

        {/* Connection Status */}
        <div className="bg-white border border-zinc-200 rounded-xl p-5 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                status?.connected ? 'bg-emerald-100' : 'bg-zinc-100'
              }`}>
                {status?.connected ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                ) : (
                  <XCircle className="h-5 w-5 text-zinc-400" />
                )}
              </div>
              <div>
                <p className="font-medium text-zinc-900">
                  {status?.connected ? 'Connected' : 'Not Connected'}
                </p>
                {status?.displayName && (
                  <p className="text-sm text-zinc-500">{status.displayName}</p>
                )}
                {status?.phoneNumber && (
                  <p className="text-xs text-zinc-400">{status.phoneNumber}</p>
                )}
              </div>
            </div>
            <Badge variant={status?.connected ? 'default' : 'secondary'}>
              {status?.connected ? 'Active' : status?.status === 'not_configured' ? 'Not Set Up' : 'Disconnected'}
            </Badge>
          </div>
        </div>

        {/* Info Box */}
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6 flex gap-3">
          <Info className="h-5 w-5 text-blue-500 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-blue-800">
            <p className="font-medium mb-1">How to get your credentials:</p>
            <ol className="list-decimal list-inside space-y-1 text-blue-700">
              <li>Go to <a href="https://business.facebook.com" target="_blank" rel="noopener" className="underline">Meta Business Suite</a></li>
              <li>Navigate to your WhatsApp Business Account settings</li>
              <li>Copy the Phone Number ID, WABA ID from the API Setup page</li>
              <li>Create a System User with a permanent access token</li>
            </ol>
          </div>
        </div>

        {/* Connection Form */}
        <div className="bg-white border border-zinc-200 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-5">
            <Shield className="h-5 w-5 text-emerald-600" />
            <h2 className="font-semibold text-zinc-900">WABA Credentials</h2>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">WABA ID *</label>
                <Input
                  value={form.wabaId}
                  onChange={(e) => setForm({ ...form, wabaId: e.target.value })}
                  placeholder="e.g. 123456789012345"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Phone Number ID *</label>
                <Input
                  value={form.phoneNumberId}
                  onChange={(e) => setForm({ ...form, phoneNumberId: e.target.value })}
                  placeholder="e.g. 123456789012345"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Phone Number *</label>
              <Input
                value={form.phoneNumber}
                onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                placeholder="e.g. +1 555 123 4567"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Business Display Name</label>
              <Input
                value={form.businessDisplayName}
                onChange={(e) => setForm({ ...form, businessDisplayName: e.target.value })}
                placeholder="Your Business Name"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">
                Permanent Access Token *
              </label>
              <div className="relative">
                <Input
                  type={showToken ? 'text' : 'password'}
                  value={form.accessToken}
                  onChange={(e) => setForm({ ...form, accessToken: e.target.value })}
                  placeholder="Paste your system user token here"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowToken(!showToken)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                >
                  {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                🔒 Your token is encrypted with AES-256-GCM before storage
              </p>
            </div>

            <Button
              onClick={() => connectMutation.mutate()}
              disabled={!form.wabaId || !form.phoneNumberId || !form.accessToken || !form.phoneNumber || connectMutation.isPending}
              className="w-full"
            >
              {connectMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Connecting...
                </>
              ) : (
                <>
                  <Plug className="h-4 w-4" />
                  {status?.connected ? 'Reconnect' : 'Connect WhatsApp'}
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
