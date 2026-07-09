'use client';

import { useState, useCallback, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Node,
  Edge,
  BackgroundVariant,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import {
  Save,
  ArrowLeft,
  Loader2,
  MessageSquare,
  HelpCircle,
  GitBranch,
  MousePointerClick,
  PhoneForwarded,
  Plus,
} from 'lucide-react';

const nodeTypeIcons: Record<string, any> = {
  message: MessageSquare,
  question: HelpCircle,
  condition: GitBranch,
  buttons: MousePointerClick,
  handoff: PhoneForwarded,
};

const nodeTypeColors: Record<string, string> = {
  message: 'border-blue-400 bg-blue-50',
  question: 'border-amber-400 bg-amber-50',
  condition: 'border-purple-400 bg-purple-50',
  buttons: 'border-emerald-400 bg-emerald-50',
  handoff: 'border-red-400 bg-red-50',
};

interface BuilderPageProps {
  params: Promise<{ id: string }>;
}

export default function ChatbotBuilderPage({ params }: BuilderPageProps) {
  const { id } = use(params);
  const router = useRouter();
  const queryClient = useQueryClient();

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [editData, setEditData] = useState<any>({});

  // Fetch flow
  const { data, isLoading } = useQuery({
    queryKey: ['chatbot', id],
    queryFn: () => api.get(`/chatbots/${id}`),
  });

  const flow = data?.data;

  // Initialize nodes/edges from flow data
  useEffect(() => {
    if (!flow?.nodes) return;

    const rfNodes: Node[] = flow.nodes.map((node: any) => ({
      id: node.id,
      position: node.position || { x: Math.random() * 500, y: Math.random() * 400 },
      data: {
        label: node.data?.text || node.data?.question || node.data?.bodyText || node.data?.handoffMessage || node.type,
        nodeType: node.type,
        ...node.data,
      },
      type: 'default',
      style: {
        padding: '12px 16px',
        minWidth: '180px',
        fontSize: '12px',
      },
    }));

    const rfEdges: Edge[] = [];
    flow.nodes.forEach((node: any) => {
      if (node.nextNodeId) {
        rfEdges.push({
          id: `${node.id}-${node.nextNodeId}`,
          source: node.id,
          target: node.nextNodeId,
          animated: true,
        });
      }
      // Button edges
      if (node.data?.buttons) {
        node.data.buttons.forEach((btn: any) => {
          if (btn.nextNodeId) {
            rfEdges.push({
              id: `${node.id}-btn-${btn.id}`,
              source: node.id,
              target: btn.nextNodeId,
              label: btn.title,
              animated: true,
            });
          }
        });
      }
      // Condition edges
      if (node.data?.conditions) {
        node.data.conditions.forEach((cond: any, i: number) => {
          if (cond.nextNodeId) {
            rfEdges.push({
              id: `${node.id}-cond-${i}`,
              source: node.id,
              target: cond.nextNodeId,
              label: `${cond.operator}: ${cond.value}`,
              animated: true,
            });
          }
        });
      }
    });

    setNodes(rfNodes);
    setEdges(rfEdges);
  }, [flow, setNodes, setEdges]);

  const onConnect = useCallback(
    (connection: Connection) => setEdges((eds) => addEdge({ ...connection, animated: true }, eds)),
    [setEdges]
  );

  const onNodeClick = useCallback((_: any, node: Node) => {
    setSelectedNode(node);
    setEditData(node.data);
  }, []);

  // Add node
  const addNode = (type: string) => {
    const newId = `node_${Date.now()}`;
    const newNode: Node = {
      id: newId,
      position: { x: 250, y: (nodes.length + 1) * 120 },
      data: {
        label: type === 'message' ? 'New Message' : type === 'question' ? 'New Question' : type,
        nodeType: type,
      },
      type: 'default',
      style: { padding: '12px 16px', minWidth: '180px', fontSize: '12px' },
    };
    setNodes((nds) => [...nds, newNode]);
  };

  // Save flow
  const saveMutation = useMutation({
    mutationFn: () => {
      const flowNodes = nodes.map((n) => ({
        id: n.id,
        type: n.data.nodeType || 'message',
        data: {
          text: n.data.text || n.data.label,
          question: n.data.question,
          variableName: n.data.variableName,
          bodyText: n.data.bodyText,
          buttons: n.data.buttons,
          conditions: n.data.conditions,
          defaultNextNodeId: n.data.defaultNextNodeId,
          handoffMessage: n.data.handoffMessage,
          mediaUrl: n.data.mediaUrl,
          mediaType: n.data.mediaType,
        },
        nextNodeId: edges.find((e) => e.source === n.id && !e.id.includes('-btn-') && !e.id.includes('-cond-'))?.target,
        position: n.position,
      }));

      return api.patch(`/chatbots/${id}`, {
        nodes: flowNodes,
        startNodeId: nodes[0]?.id || '',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chatbot', id] });
      toast.success('Flow saved!');
    },
    onError: (err: any) => toast.error(err.message),
  });

  // Update selected node
  const updateSelectedNode = () => {
    if (!selectedNode) return;
    setNodes((nds) =>
      nds.map((n) =>
        n.id === selectedNode.id
          ? {
              ...n,
              data: {
                ...n.data,
                ...editData,
                label: editData.text || editData.question || editData.bodyText || editData.handoffMessage || n.data.label,
              },
            }
          : n
      )
    );
    setSelectedNode(null);
    toast.success('Node updated');
  };

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <div className="h-14 bg-white border-b border-zinc-200 flex items-center justify-between px-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push('/chatbots')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <h1 className="font-semibold text-zinc-900">{flow?.name || 'Flow Builder'}</h1>
        </div>
        <div className="flex items-center gap-2">
          {/* Add Node Buttons */}
          {Object.entries(nodeTypeIcons).map(([type, Icon]) => (
            <Button key={type} variant="outline" size="sm" onClick={() => addNode(type)} title={`Add ${type} node`}>
              <Icon className="h-3.5 w-3.5" />
              <span className="capitalize text-xs">{type}</span>
            </Button>
          ))}
          <div className="w-px h-6 bg-zinc-200 mx-1" />
          <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} size="sm">
            {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save
          </Button>
        </div>
      </div>

      {/* Canvas */}
      <div className="flex-1 flex">
        <div className="flex-1">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={onNodeClick}
            fitView
            proOptions={{ hideAttribution: true }}
          >
            <Controls />
            <MiniMap
              nodeColor={(n) => n.data?.nodeType === 'message' ? '#60a5fa' : n.data?.nodeType === 'handoff' ? '#f87171' : '#34d399'}
              maskColor="rgba(0,0,0,0.1)"
            />
            <Background variant={BackgroundVariant.Dots} gap={16} size={1} color="#e5e7eb" />
          </ReactFlow>
        </div>

        {/* Side Panel — Node Editor */}
        {selectedNode && (
          <div className="w-80 border-l border-zinc-200 bg-white overflow-y-auto p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-sm text-zinc-900 capitalize">
                Edit {String(selectedNode.data.nodeType)} Node
              </h3>
              <Button variant="ghost" size="sm" onClick={() => setSelectedNode(null)}>✕</Button>
            </div>

            <div className="space-y-3">
              {(selectedNode.data.nodeType === 'message') && (
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1">Message Text</label>
                  <textarea
                    className="w-full border border-zinc-300 rounded-lg p-2 text-sm min-h-[80px]"
                    value={editData.text || ''}
                    onChange={(e) => setEditData({ ...editData, text: e.target.value })}
                  />
                </div>
              )}

              {selectedNode.data.nodeType === 'question' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 mb-1">Question</label>
                    <textarea
                      className="w-full border border-zinc-300 rounded-lg p-2 text-sm min-h-[60px]"
                      value={editData.question || ''}
                      onChange={(e) => setEditData({ ...editData, question: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 mb-1">Save answer as variable</label>
                    <Input
                      value={editData.variableName || ''}
                      onChange={(e) => setEditData({ ...editData, variableName: e.target.value })}
                      placeholder="e.g. customer_name"
                    />
                  </div>
                </>
              )}

              {selectedNode.data.nodeType === 'buttons' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 mb-1">Body Text</label>
                    <textarea
                      className="w-full border border-zinc-300 rounded-lg p-2 text-sm min-h-[60px]"
                      value={editData.bodyText || ''}
                      onChange={(e) => setEditData({ ...editData, bodyText: e.target.value })}
                    />
                  </div>
                  <p className="text-xs text-zinc-400">Buttons are connected via edges on the canvas</p>
                </>
              )}

              {selectedNode.data.nodeType === 'handoff' && (
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1">Handoff Message</label>
                  <textarea
                    className="w-full border border-zinc-300 rounded-lg p-2 text-sm min-h-[60px]"
                    value={editData.handoffMessage || ''}
                    onChange={(e) => setEditData({ ...editData, handoffMessage: e.target.value })}
                    placeholder="We'll connect you with a human agent..."
                  />
                </div>
              )}

              <Button onClick={updateSelectedNode} className="w-full" size="sm">
                Update Node
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
