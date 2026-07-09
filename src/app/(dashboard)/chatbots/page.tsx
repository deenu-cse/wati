'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/lib/utils';
import { toast } from 'sonner';
import {
  Plus,
  Bot,
  Loader2,
  Play,
  Pause,
  Pencil,
  Trash2,
  Zap,
  MessageSquare,
} from 'lucide-react';

interface ChatbotFlow {
  _id: string;
  name: string;
  trigger: 'keyword' | 'default' | 'welcome_message';
  triggerKeywords: string[];
  nodes: any[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function ChatbotsPage() {
  const queryClient = useQueryClient();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newFlow, setNewFlow] = useState({
    name: '',
    trigger: 'keyword' as const,
    triggerKeywords: '',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['chatbots'],
    queryFn: () => api.get('/chatbots'),
  });

  const flows: ChatbotFlow[] = data?.data || [];

  const createMutation = useMutation({
    mutationFn: (flow: any) => api.post('/chatbots', flow),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chatbots'] });
      setShowCreateModal(false);
      setNewFlow({ name: '', trigger: 'keyword', triggerKeywords: '' });
      toast.success('Chatbot flow created');
    },
    onError: (err: any) => toast.error(err.message),
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/chatbots/${id}/toggle`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['chatbots'] });
      toast.success(data.message);
    },
    onError: (err: any) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/chatbots/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chatbots'] });
      toast.success('Flow deleted');
    },
    onError: (err: any) => toast.error(err.message),
  });

  const handleCreate = () => {
    createMutation.mutate({
      name: newFlow.name,
      trigger: newFlow.trigger,
      triggerKeywords: newFlow.triggerKeywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean),
    });
  };

  const triggerLabel = (trigger: string) => {
    switch (trigger) {
      case 'keyword': return 'Keyword';
      case 'default': return 'Default';
      case 'welcome_message': return 'Welcome';
      default: return trigger;
    }
  };

  return (
    <div className="h-screen flex flex-col bg-white">
      {/* Header */}
      <div className="h-16 border-b border-zinc-200 flex items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold text-zinc-900">Chatbots</h1>
          <Badge variant="secondary">{flows.length}</Badge>
        </div>
        <Button size="sm" onClick={() => setShowCreateModal(true)}>
          <Plus className="h-4 w-4" />
          Create Flow
        </Button>
      </div>

      {/* Flow List */}
      <div className="flex-1 overflow-auto p-6">
        {isLoading ? (
          <div className="flex items-center justify-center h-48">
            <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
          </div>
        ) : flows.length === 0 ? (
          <div className="text-center py-16">
            <Bot className="h-12 w-12 text-zinc-300 mx-auto mb-3" />
            <p className="text-zinc-500 font-medium">No chatbot flows yet</p>
            <p className="text-zinc-400 text-sm mt-1">Create your first automated flow</p>
            <Button className="mt-4" onClick={() => setShowCreateModal(true)}>
              <Plus className="h-4 w-4" />
              Create your first flow
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {flows.map((flow) => (
              <div
                key={flow._id}
                className="border border-zinc-200 rounded-xl p-5 hover:shadow-md transition-shadow bg-white"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                      flow.isActive ? 'bg-emerald-100' : 'bg-zinc-100'
                    }`}>
                      <Zap className={`h-4 w-4 ${flow.isActive ? 'text-emerald-600' : 'text-zinc-400'}`} />
                    </div>
                    <div>
                      <h3 className="font-medium text-zinc-900 text-sm">{flow.name}</h3>
                      <Badge variant="outline" className="text-[10px] mt-0.5">
                        {triggerLabel(flow.trigger)}
                      </Badge>
                    </div>
                  </div>
                  <Badge variant={flow.isActive ? 'default' : 'secondary'} className="text-[10px]">
                    {flow.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>

                {flow.triggerKeywords.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-3">
                    {flow.triggerKeywords.map((kw) => (
                      <span
                        key={kw}
                        className="text-[10px] bg-zinc-100 text-zinc-600 px-2 py-0.5 rounded-full"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-1.5 text-xs text-zinc-400 mb-4">
                  <MessageSquare className="h-3 w-3" />
                  {flow.nodes.length} nodes
                  <span className="mx-1">•</span>
                  Updated {formatDate(flow.updatedAt)}
                </div>

                <div className="flex items-center gap-2">
                  <Link href={`/chatbots/${flow._id}/builder`} className="flex-1">
                    <Button variant="outline" size="sm" className="w-full">
                      <Pencil className="h-3.5 w-3.5" />
                      Edit Flow
                    </Button>
                  </Link>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => toggleMutation.mutate(flow._id)}
                  >
                    {flow.isActive ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50"
                    onClick={() => {
                      if (confirm('Delete this flow?')) deleteMutation.mutate(flow._id);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-xl">
            <h3 className="text-lg font-semibold text-zinc-900 mb-4">Create Chatbot Flow</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Flow Name *</label>
                <Input
                  placeholder="e.g. FAQ Bot"
                  value={newFlow.name}
                  onChange={(e) => setNewFlow({ ...newFlow, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Trigger Type</label>
                <select
                  value={newFlow.trigger}
                  onChange={(e) => setNewFlow({ ...newFlow, trigger: e.target.value as any })}
                  className="w-full h-10 rounded-lg border border-zinc-300 px-3 text-sm bg-white"
                >
                  <option value="keyword">Keyword Match</option>
                  <option value="welcome_message">Welcome Message (first contact)</option>
                  <option value="default">Default (catch-all)</option>
                </select>
              </div>
              {newFlow.trigger === 'keyword' && (
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">Trigger Keywords</label>
                  <Input
                    placeholder="hello, hi, help (comma separated)"
                    value={newFlow.triggerKeywords}
                    onChange={(e) => setNewFlow({ ...newFlow, triggerKeywords: e.target.value })}
                  />
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <Button variant="outline" onClick={() => setShowCreateModal(false)}>Cancel</Button>
              <Button onClick={handleCreate} disabled={!newFlow.name || createMutation.isPending}>
                {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
