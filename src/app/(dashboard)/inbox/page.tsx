'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import { useAuthStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { formatDate, formatPhoneNumber, truncate, cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  Send,
  Search,
  Loader2,
  MessageSquare,
  CheckCheck,
  Check,
  Clock,
  AlertCircle,
  User,
  Tag,
  X,
  Bot,
} from 'lucide-react';

interface Conversation {
  _id: string;
  contactId: { _id: string; name: string; waId: string; tags: string[]; optInStatus: boolean };
  status: string;
  unreadCount: number;
  lastMessagePreview: string;
  lastMessageAt: string;
}

interface Message {
  _id: string;
  direction: 'inbound' | 'outbound';
  type: string;
  content: { text?: string; caption?: string; templateName?: string; mediaUrl?: string };
  status: string;
  sentByBot: boolean;
  timestamp: string;
}

export default function InboxPage() {
  const queryClient = useQueryClient();
  const { waAccountId } = useAuthStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [messageText, setMessageText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch conversations
  const { data: convoData, isLoading: convoLoading } = useQuery({
    queryKey: ['conversations'],
    queryFn: () => api.get('/conversations?limit=50'),
    refetchInterval: 30000,
  });

  const conversations: Conversation[] = convoData?.data || [];

  // Fetch selected conversation messages
  const { data: chatData, isLoading: chatLoading } = useQuery({
    queryKey: ['conversation', selectedId],
    queryFn: () => api.get(`/conversations/${selectedId}?limit=100`),
    enabled: !!selectedId,
  });

  const messages: Message[] = chatData?.data?.messages || [];
  const selectedConvo = chatData?.data?.conversation;

  // Send message mutation
  const sendMutation = useMutation({
    mutationFn: (text: string) =>
      api.post(`/conversations/${selectedId}/messages`, { type: 'text', text }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversation', selectedId] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      setMessageText('');
    },
    onError: (err: any) => toast.error(err.message || 'Failed to send message'),
  });

  // Socket.IO real-time events
  useEffect(() => {
    const socket = getSocket();

    const handleNewMessage = (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      if (data.conversationId === selectedId) {
        queryClient.invalidateQueries({ queryKey: ['conversation', selectedId] });
      }
    };

    const handleStatusUpdate = (data: any) => {
      if (data.conversationId === selectedId) {
        queryClient.invalidateQueries({ queryKey: ['conversation', selectedId] });
      }
    };

    socket.on('new-message', handleNewMessage);
    socket.on('message-status', handleStatusUpdate);
    socket.on('conversation-updated', handleNewMessage);

    return () => {
      socket.off('new-message', handleNewMessage);
      socket.off('message-status', handleStatusUpdate);
      socket.off('conversation-updated', handleNewMessage);
    };
  }, [selectedId, queryClient]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Filter conversations
  const filtered = conversations.filter((c) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      c.contactId?.name?.toLowerCase().includes(term) ||
      c.contactId?.waId?.includes(term) ||
      c.lastMessagePreview?.toLowerCase().includes(term)
    );
  });

  const handleSend = () => {
    if (!messageText.trim() || !selectedId) return;
    sendMutation.mutate(messageText.trim());
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'sent': return <Check className="h-3.5 w-3.5 tick-sent" />;
      case 'delivered': return <CheckCheck className="h-3.5 w-3.5 tick-delivered" />;
      case 'read': return <CheckCheck className="h-3.5 w-3.5 tick-read" />;
      case 'failed': return <AlertCircle className="h-3.5 w-3.5 tick-failed" />;
      default: return <Clock className="h-3.5 w-3.5 text-zinc-300" />;
    }
  };

  return (
    <div className="h-screen flex">
      {/* Left Panel — Conversation List */}
      <div className="w-[380px] border-r border-zinc-200 bg-white flex flex-col">
        {/* Header */}
        <div className="h-16 border-b border-zinc-100 flex items-center px-4 gap-3">
          <h1 className="text-lg font-semibold text-zinc-900">Inbox</h1>
          <Badge variant="secondary" className="text-xs">
            {conversations.length}
          </Badge>
        </div>

        {/* Search */}
        <div className="p-3 border-b border-zinc-100">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <Input
              placeholder="Search conversations..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-9 text-sm"
            />
          </div>
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto scrollbar-thin">
          {convoLoading ? (
            <div className="flex items-center justify-center h-32">
              <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 px-4">
              <MessageSquare className="h-10 w-10 text-zinc-300 mx-auto mb-3" />
              <p className="text-zinc-500 text-sm">No conversations yet</p>
              <p className="text-zinc-400 text-xs mt-1">Messages will appear here when customers reach out</p>
            </div>
          ) : (
            filtered.map((convo) => (
              <button
                key={convo._id}
                onClick={() => setSelectedId(convo._id)}
                className={cn(
                  'w-full text-left px-4 py-3 border-b border-zinc-50 hover:bg-zinc-50 transition-colors',
                  selectedId === convo._id && 'bg-emerald-50 border-l-2 border-l-emerald-500'
                )}
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center flex-shrink-0 text-emerald-700 font-semibold text-sm">
                    {convo.contactId?.name?.charAt(0).toUpperCase() || '?'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="font-medium text-sm text-zinc-900 truncate">
                        {convo.contactId?.name || formatPhoneNumber(convo.contactId?.waId)}
                      </p>
                      <span className="text-xs text-zinc-400 flex-shrink-0 ml-2">
                        {formatDate(convo.lastMessageAt)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between mt-0.5">
                      <p className="text-xs text-zinc-500 truncate">
                        {truncate(convo.lastMessagePreview || '', 50)}
                      </p>
                      {convo.unreadCount > 0 && (
                        <span className="bg-emerald-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 flex-shrink-0 ml-2">
                          {convo.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Middle Panel — Chat Window */}
      <div className="flex-1 flex flex-col bg-[#f0f2f5]">
        {!selectedId ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <MessageSquare className="h-10 w-10 text-emerald-500" />
              </div>
              <h2 className="text-xl font-semibold text-zinc-700 mb-1">Select a conversation</h2>
              <p className="text-zinc-400 text-sm">Choose a conversation from the left panel to start chatting</p>
            </div>
          </div>
        ) : (
          <>
            {/* Chat Header */}
            <div className="h-16 bg-white border-b border-zinc-200 flex items-center px-4 gap-3">
              <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-700 font-semibold">
                {selectedConvo?.contactId?.name?.charAt(0).toUpperCase() || '?'}
              </div>
              <div className="flex-1">
                <p className="font-medium text-zinc-900">
                  {selectedConvo?.contactId?.name || 'Unknown'}
                </p>
                <p className="text-xs text-zinc-500">
                  {formatPhoneNumber(selectedConvo?.contactId?.waId || '')}
                </p>
              </div>
              <Badge
                variant={selectedConvo?.status === 'resolved' ? 'secondary' : 'default'}
              >
                {selectedConvo?.status || 'open'}
              </Badge>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin">
              {chatLoading ? (
                <div className="flex items-center justify-center h-full">
                  <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
                </div>
              ) : messages.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-zinc-400 text-sm">No messages yet</p>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg._id}
                    className={cn(
                      'flex',
                      msg.direction === 'outbound' ? 'justify-end' : 'justify-start'
                    )}
                  >
                    <div
                      className={cn(
                        'max-w-[65%] px-3.5 py-2 shadow-sm',
                        msg.direction === 'inbound' ? 'chat-bubble-inbound' : 'chat-bubble-outbound'
                      )}
                    >
                      {msg.sentByBot && (
                        <div className="flex items-center gap-1 mb-1">
                          <Bot className="h-3 w-3 text-emerald-600" />
                          <span className="text-[10px] text-emerald-600 font-medium">Bot</span>
                        </div>
                      )}
                      <p className="text-sm text-zinc-800 whitespace-pre-wrap break-words">
                        {msg.content?.text || msg.content?.caption || `[${msg.type}]`}
                      </p>
                      <div className="flex items-center justify-end gap-1 mt-1">
                        <span className="text-[10px] text-zinc-400">
                          {new Date(msg.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {msg.direction === 'outbound' && getStatusIcon(msg.status)}
                      </div>
                    </div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="bg-white border-t border-zinc-200 px-4 py-3">
              <div className="flex items-center gap-3">
                <Input
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type a message..."
                  className="flex-1"
                  disabled={sendMutation.isPending}
                />
                <Button
                  onClick={handleSend}
                  disabled={!messageText.trim() || sendMutation.isPending}
                  size="icon"
                >
                  {sendMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Right Panel — Contact Info (when conversation selected) */}
      {selectedId && selectedConvo && (
        <div className="w-[300px] border-l border-zinc-200 bg-white overflow-y-auto scrollbar-thin">
          <div className="p-5">
            {/* Contact Avatar + Name */}
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-3 text-emerald-700 font-bold text-xl">
                {selectedConvo.contactId?.name?.charAt(0).toUpperCase() || '?'}
              </div>
              <h3 className="font-semibold text-zinc-900">
                {selectedConvo.contactId?.name}
              </h3>
              <p className="text-sm text-zinc-500">
                {formatPhoneNumber(selectedConvo.contactId?.waId || '')}
              </p>
            </div>

            {/* Contact Details */}
            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
                  Status
                </label>
                <div className="mt-1">
                  <Badge variant={selectedConvo.contactId?.optInStatus ? 'default' : 'destructive'}>
                    {selectedConvo.contactId?.optInStatus ? 'Opted In' : 'Opted Out'}
                  </Badge>
                </div>
              </div>

              {selectedConvo.contactId?.tags?.length > 0 && (
                <div>
                  <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Tags
                  </label>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {selectedConvo.contactId.tags.map((tag: string) => (
                      <Badge key={tag} variant="outline" className="text-xs">
                        <Tag className="h-2.5 w-2.5 mr-1" />
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

