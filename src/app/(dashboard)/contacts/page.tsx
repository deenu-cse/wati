'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { formatDate, formatPhoneNumber } from '@/lib/utils';
import { toast } from 'sonner';
import {
  Search,
  Plus,
  Upload,
  Loader2,
  Users,
  Tag,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

interface Contact {
  _id: string;
  waId: string;
  name: string;
  email?: string;
  tags: string[];
  source: string;
  optInStatus: boolean;
  lastMessageAt?: string;
  createdAt: string;
}

export default function ContactsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newContact, setNewContact] = useState({ waId: '', name: '', email: '' });

  const { data, isLoading } = useQuery({
    queryKey: ['contacts', search, page],
    queryFn: () => api.get(`/contacts?page=${page}&limit=20&search=${search}`),
  });

  const contacts: Contact[] = data?.data || [];
  const pagination = data?.pagination;

  const createMutation = useMutation({
    mutationFn: (contact: typeof newContact) => api.post('/contacts', contact),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      setShowAddModal(false);
      setNewContact({ waId: '', name: '', email: '' });
      toast.success('Contact created');
    },
    onError: (err: any) => toast.error(err.message),
  });

  const importMutation = useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return api.post('/contacts/import', formData);
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      toast.success(data.message);
    },
    onError: (err: any) => toast.error(err.message),
  });

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) importMutation.mutate(file);
  };

  return (
    <div className="h-screen flex flex-col bg-white">
      {/* Header */}
      <div className="h-16 border-b border-zinc-200 flex items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold text-zinc-900">Contacts</h1>
          <Badge variant="secondary">{pagination?.total || 0}</Badge>
        </div>
        <div className="flex items-center gap-2">
          <label className="cursor-pointer">
            <input type="file" accept=".csv" className="hidden" onChange={handleFileUpload} />
            <Button variant="outline" size="sm" asChild>
              <span>
                <Upload className="h-4 w-4" />
                Import CSV
              </span>
            </Button>
          </label>
          <Button size="sm" onClick={() => setShowAddModal(true)}>
            <Plus className="h-4 w-4" />
            Add Contact
          </Button>
        </div>
      </div>

      {/* Search */}
      <div className="px-6 py-3 border-b border-zinc-100">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <Input
            placeholder="Search by name, number, or tag..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="pl-9 h-9"
          />
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-48">
            <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
          </div>
        ) : contacts.length === 0 ? (
          <div className="text-center py-16">
            <Users className="h-12 w-12 text-zinc-300 mx-auto mb-3" />
            <p className="text-zinc-500 font-medium">No contacts found</p>
            <p className="text-zinc-400 text-sm mt-1">Add contacts manually or import from CSV</p>
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-zinc-50 sticky top-0">
              <tr>
                <th className="text-left text-xs font-medium text-zinc-500 uppercase px-6 py-3">Name</th>
                <th className="text-left text-xs font-medium text-zinc-500 uppercase px-6 py-3">WhatsApp</th>
                <th className="text-left text-xs font-medium text-zinc-500 uppercase px-6 py-3">Tags</th>
                <th className="text-left text-xs font-medium text-zinc-500 uppercase px-6 py-3">Source</th>
                <th className="text-left text-xs font-medium text-zinc-500 uppercase px-6 py-3">Status</th>
                <th className="text-left text-xs font-medium text-zinc-500 uppercase px-6 py-3">Last Message</th>
              </tr>
            </thead>
            <tbody>
              {contacts.map((contact) => (
                <tr key={contact._id} className="border-b border-zinc-50 hover:bg-zinc-50 transition-colors">
                  <td className="px-6 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-700 font-semibold text-xs">
                        {contact.name?.charAt(0).toUpperCase() || '?'}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-zinc-900">{contact.name || 'Unknown'}</p>
                        {contact.email && (
                          <p className="text-xs text-zinc-500">{contact.email}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-3">
                    <span className="text-sm text-zinc-600 font-mono">{formatPhoneNumber(contact.waId)}</span>
                  </td>
                  <td className="px-6 py-3">
                    <div className="flex flex-wrap gap-1">
                      {contact.tags.slice(0, 3).map((tag) => (
                        <Badge key={tag} variant="outline" className="text-[10px]">
                          {tag}
                        </Badge>
                      ))}
                      {contact.tags.length > 3 && (
                        <Badge variant="secondary" className="text-[10px]">
                          +{contact.tags.length - 3}
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-3">
                    <span className="text-xs text-zinc-500 capitalize">{contact.source}</span>
                  </td>
                  <td className="px-6 py-3">
                    <Badge variant={contact.optInStatus ? 'default' : 'destructive'} className="text-[10px]">
                      {contact.optInStatus ? 'Opted In' : 'Opted Out'}
                    </Badge>
                  </td>
                  <td className="px-6 py-3">
                    <span className="text-xs text-zinc-400">
                      {contact.lastMessageAt ? formatDate(contact.lastMessageAt) : '—'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="border-t border-zinc-200 px-6 py-3 flex items-center justify-between">
          <p className="text-sm text-zinc-500">
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} contacts)
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(page - 1)} disabled={!pagination.hasPrev}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={() => setPage(page + 1)} disabled={!pagination.hasNext}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Add Contact Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-xl">
            <h3 className="text-lg font-semibold text-zinc-900 mb-4">Add Contact</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">WhatsApp Number *</label>
                <Input
                  placeholder="e.g. 919876543210"
                  value={newContact.waId}
                  onChange={(e) => setNewContact({ ...newContact, waId: e.target.value.replace(/\D/g, '') })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Name</label>
                <Input
                  placeholder="Contact name"
                  value={newContact.name}
                  onChange={(e) => setNewContact({ ...newContact, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Email</label>
                <Input
                  type="email"
                  placeholder="email@example.com"
                  value={newContact.email}
                  onChange={(e) => setNewContact({ ...newContact, email: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <Button variant="outline" onClick={() => setShowAddModal(false)}>Cancel</Button>
              <Button
                onClick={() => createMutation.mutate(newContact)}
                disabled={!newContact.waId || createMutation.isPending}
              >
                {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Add Contact'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
