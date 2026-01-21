'use client';

import { useState, useEffect } from 'react';
import {
  Bot,
  Loader2,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Play,
  RefreshCw,
  FileText,
  BarChart3,
  MessageSquare,
  Lightbulb,
  Settings,
  Zap,
  Clock,
  Activity,
  Trash2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { api } from '@/lib/api';
import { cn, formatDate } from '@/lib/utils';
import { toast } from 'sonner';

interface AIStatus {
  configured_provider: string;
  anthropic_available: boolean;
  openai_available: boolean;
  gemini_available: boolean;
  is_available: boolean;
  available_providers: string[];
  message: string;
}

interface ProviderInfo {
  available: boolean;
  model: string;
  description: string;
}

interface ProvidersData {
  default_provider: string;
  available_providers: string[];
  providers: Record<string, ProviderInfo>;
}

interface TestResult {
  id: number;
  timestamp: string;
  agent_type: string;
  provider: string;
  success: boolean;
  response_time_ms: number;
  error_message?: string;
  response_preview?: string;
}

interface ObservabilityStats {
  total_tests: number;
  success_rate: number;
  avg_response_time_ms: number;
  tests_by_provider: Record<string, { total: number; success: number }>;
  tests_by_agent: Record<string, { total: number; success: number }>;
}

interface Agent {
  id: string;
  name: string;
  description: string;
  icon: React.ElementType;
  color: string;
  capabilities: string[];
}

const PROVIDERS = [
  { id: 'anthropic', name: 'Anthropic Claude', icon: '🟣' },
  { id: 'openai', name: 'OpenAI GPT-4', icon: '🟢' },
  { id: 'gemini', name: 'Google Gemini', icon: '🔵' },
];

const agents: Agent[] = [
  {
    id: 'facilitator',
    name: 'Facilitator Agent',
    description: 'Guides meetings, manages timing, and helps with the IDS process.',
    icon: MessageSquare,
    color: 'blue',
    capabilities: [
      'Meeting section introductions',
      'IDS process guidance',
      'Time management alerts',
      'Meeting flow optimization',
    ],
  },
  {
    id: 'notes',
    name: 'Notes Agent',
    description: 'Generates meeting summaries and extracts action items automatically.',
    icon: FileText,
    color: 'green',
    capabilities: [
      'Meeting summary generation',
      'Action item extraction',
      'Decision documentation',
      'Key points highlighting',
    ],
  },
  {
    id: 'analytics',
    name: 'Analytics Agent',
    description: 'Analyzes scorecard trends and provides data-driven insights.',
    icon: BarChart3,
    color: 'purple',
    capabilities: [
      'Trend analysis',
      'Performance insights',
      'Anomaly detection',
      'Predictive recommendations',
    ],
  },
  {
    id: 'suggestions',
    name: 'Issue Suggestions',
    description: 'Suggests potential issues based on data analysis.',
    icon: Lightbulb,
    color: 'orange',
    capabilities: [
      'Pattern recognition',
      'Proactive issue identification',
      'Risk assessment',
      'Improvement suggestions',
    ],
  },
];

export default function AgentsPage() {
  const [aiStatus, setAiStatus] = useState<AIStatus | null>(null);
  const [providers, setProviders] = useState<ProvidersData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [testingAgent, setTestingAgent] = useState<string | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<string>('');
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [observabilityStats, setObservabilityStats] = useState<ObservabilityStats | null>(null);
  const [showObservability, setShowObservability] = useState(false);
  const [agentTestResults, setAgentTestResults] = useState<
    Record<string, { success: boolean; message: string; provider: string; time: number }>
  >({});

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [statusData, providersData, resultsData, statsData] = await Promise.all([
        api.getAIStatus(),
        api.getAIProviders(),
        api.getAgentObservabilityResults(20),
        api.getAgentObservabilityStats(),
      ]);
      setAiStatus(statusData);
      setProviders(providersData);
      setTestResults(resultsData.results);
      setObservabilityStats(statsData);
      if (!selectedProvider && providersData.default_provider) {
        setSelectedProvider(providersData.default_provider);
      }
    } catch (err) {
      console.error('Failed to fetch AI data:', err);
      toast.error('Failed to load AI status');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const testAgent = async (agentId: string) => {
    if (!selectedProvider) {
      toast.error('Please select a provider first');
      return;
    }

    setTestingAgent(agentId);
    try {
      const result = await api.testAgent(agentId, selectedProvider);
      setAgentTestResults((prev) => ({
        ...prev,
        [agentId]: {
          success: result.success,
          message: result.success
            ? result.response_preview?.substring(0, 100) + '...' || 'Response received'
            : result.error_message || 'Test failed',
          provider: result.provider,
          time: result.response_time_ms,
        },
      }));

      if (result.success) {
        toast.success(`${agentId} Agent test successful (${result.response_time_ms.toFixed(0)}ms)`);
      } else {
        toast.error(`${agentId} Agent test failed: ${result.error_message}`);
      }

      // Refresh observability data
      const [resultsData, statsData] = await Promise.all([
        api.getAgentObservabilityResults(20),
        api.getAgentObservabilityStats(),
      ]);
      setTestResults(resultsData.results);
      setObservabilityStats(statsData);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Test failed';
      setAgentTestResults((prev) => ({
        ...prev,
        [agentId]: { success: false, message, provider: selectedProvider, time: 0 },
      }));
      toast.error(`Agent test failed: ${message}`);
    } finally {
      setTestingAgent(null);
    }
  };

  const clearObservability = async () => {
    try {
      await api.clearAgentObservability();
      setTestResults([]);
      setObservabilityStats({
        total_tests: 0,
        success_rate: 0,
        avg_response_time_ms: 0,
        tests_by_provider: {},
        tests_by_agent: {},
      });
      toast.success('Observability data cleared');
    } catch {
      toast.error('Failed to clear observability data');
    }
  };

  const getColorClasses = (color: string) => {
    const colors: Record<string, { bg: string; text: string; border: string; light: string }> = {
      blue: { bg: 'bg-blue-100', text: 'text-blue-600', border: 'border-blue-200', light: 'bg-blue-50' },
      green: { bg: 'bg-green-100', text: 'text-green-600', border: 'border-green-200', light: 'bg-green-50' },
      purple: { bg: 'bg-purple-100', text: 'text-purple-600', border: 'border-purple-200', light: 'bg-purple-50' },
      orange: { bg: 'bg-orange-100', text: 'text-orange-600', border: 'border-orange-200', light: 'bg-orange-50' },
    };
    return colors[color] || colors.blue;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">AI Agents</h1>
          <p className="text-gray-600">Manage, configure and test AI automation agents</p>
        </div>
        <button onClick={fetchData} className="btn-secondary flex items-center gap-2">
          <RefreshCw className="w-4 h-4" />
          Refresh Status
        </button>
      </div>

      {/* AI Service Status Card */}
      <div className="card mb-8">
        <div className="flex items-start gap-4">
          <div
            className={cn(
              'p-3 rounded-xl',
              aiStatus?.is_available ? 'bg-success-100' : 'bg-danger-100'
            )}
          >
            {aiStatus?.is_available ? (
              <Zap className="w-8 h-8 text-success-600" />
            ) : (
              <AlertCircle className="w-8 h-8 text-danger-600" />
            )}
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
              AI Service Status
              <span
                className={cn(
                  'px-2 py-0.5 rounded-full text-xs font-medium',
                  aiStatus?.is_available
                    ? 'bg-success-100 text-success-700'
                    : 'bg-danger-100 text-danger-700'
                )}
              >
                {aiStatus?.is_available ? 'Active' : 'Unavailable'}
              </span>
            </h2>
            <p className="text-gray-600 mt-1">{aiStatus?.message}</p>

            {/* Provider Selection */}
            <div className="mt-4 p-4 bg-gray-50 rounded-lg">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select AI Provider for Testing
              </label>
              <div className="flex flex-wrap gap-3">
                {PROVIDERS.map((provider) => {
                  const isAvailable = providers?.providers[provider.id]?.available;
                  const isSelected = selectedProvider === provider.id;
                  return (
                    <button
                      key={provider.id}
                      onClick={() => isAvailable && setSelectedProvider(provider.id)}
                      disabled={!isAvailable}
                      className={cn(
                        'flex items-center gap-2 px-4 py-2 rounded-lg border-2 transition-all',
                        isSelected
                          ? 'border-primary-500 bg-primary-50 text-primary-700'
                          : isAvailable
                          ? 'border-gray-200 bg-white hover:border-gray-300 text-gray-700'
                          : 'border-gray-100 bg-gray-50 text-gray-400 cursor-not-allowed'
                      )}
                    >
                      <span>{provider.icon}</span>
                      <span className="font-medium">{provider.name}</span>
                      {isAvailable ? (
                        <CheckCircle2 className="w-4 h-4 text-success-500" />
                      ) : (
                        <XCircle className="w-4 h-4 text-gray-400" />
                      )}
                    </button>
                  );
                })}
              </div>
              {selectedProvider && providers?.providers[selectedProvider] && (
                <p className="mt-2 text-sm text-gray-500">
                  Model: {providers.providers[selectedProvider].model} -{' '}
                  {providers.providers[selectedProvider].description}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Observability Stats */}
      {observabilityStats && observabilityStats.total_tests > 0 && (
        <div className="card mb-8">
          <div
            className="flex items-center justify-between cursor-pointer"
            onClick={() => setShowObservability(!showObservability)}
          >
            <div className="flex items-center gap-3">
              <Activity className="w-5 h-5 text-primary-600" />
              <h3 className="font-semibold text-gray-900">Agent Observability</h3>
              <span className="px-2 py-0.5 bg-primary-100 text-primary-700 rounded-full text-xs font-medium">
                {observabilityStats.total_tests} tests
              </span>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-6 text-sm">
                <div>
                  <span className="text-gray-500">Success Rate:</span>{' '}
                  <span
                    className={cn(
                      'font-semibold',
                      observabilityStats.success_rate >= 80
                        ? 'text-success-600'
                        : observabilityStats.success_rate >= 50
                        ? 'text-warning-600'
                        : 'text-danger-600'
                    )}
                  >
                    {observabilityStats.success_rate}%
                  </span>
                </div>
                <div>
                  <span className="text-gray-500">Avg Response:</span>{' '}
                  <span className="font-semibold text-gray-900">
                    {observabilityStats.avg_response_time_ms.toFixed(0)}ms
                  </span>
                </div>
              </div>
              {showObservability ? (
                <ChevronUp className="w-5 h-5 text-gray-400" />
              ) : (
                <ChevronDown className="w-5 h-5 text-gray-400" />
              )}
            </div>
          </div>

          {showObservability && (
            <div className="mt-4 pt-4 border-t">
              {/* Stats by Provider */}
              <div className="grid grid-cols-3 gap-4 mb-4">
                {Object.entries(observabilityStats.tests_by_provider).map(([provider, stats]) => (
                  <div key={provider} className="p-3 bg-gray-50 rounded-lg">
                    <p className="text-xs text-gray-500 uppercase font-medium mb-1">{provider}</p>
                    <p className="text-lg font-semibold">
                      {stats.success}/{stats.total}{' '}
                      <span className="text-sm font-normal text-gray-500">
                        ({((stats.success / stats.total) * 100).toFixed(0)}%)
                      </span>
                    </p>
                  </div>
                ))}
              </div>

              {/* Recent Test Results */}
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-gray-700">Recent Test Results</p>
                <button
                  onClick={clearObservability}
                  className="text-sm text-danger-600 hover:text-danger-700 flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  Clear
                </button>
              </div>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {testResults.map((result) => (
                  <div
                    key={result.id}
                    className={cn(
                      'flex items-center justify-between p-2 rounded-lg text-sm',
                      result.success ? 'bg-success-50' : 'bg-danger-50'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      {result.success ? (
                        <CheckCircle2 className="w-4 h-4 text-success-600" />
                      ) : (
                        <XCircle className="w-4 h-4 text-danger-600" />
                      )}
                      <span className="font-medium capitalize">{result.agent_type}</span>
                      <span className="text-gray-500">via {result.provider}</span>
                    </div>
                    <div className="flex items-center gap-3 text-gray-500">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {result.response_time_ms.toFixed(0)}ms
                      </span>
                      <span className="text-xs">
                        {new Date(result.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Agents Grid */}
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Available Agents</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {agents.map((agent) => {
          const colors = getColorClasses(agent.color);
          const AgentIcon = agent.icon;
          const result = agentTestResults[agent.id];
          const isTesting = testingAgent === agent.id;

          return (
            <div key={agent.id} className="card">
              <div className="flex items-start gap-4 mb-4">
                <div className={cn('p-3 rounded-xl', colors.bg)}>
                  <AgentIcon className={cn('w-6 h-6', colors.text)} />
                </div>
                <div className="flex-1">
                  <h4 className="font-semibold text-gray-900">{agent.name}</h4>
                  <p className="text-sm text-gray-600">{agent.description}</p>
                </div>
              </div>

              {/* Capabilities */}
              <div className="mb-4">
                <p className="text-xs font-medium text-gray-500 uppercase mb-2">Capabilities</p>
                <div className="flex flex-wrap gap-2">
                  {agent.capabilities.map((cap, idx) => (
                    <span
                      key={idx}
                      className={cn('px-2 py-1 rounded-full text-xs', colors.light, colors.text)}
                    >
                      {cap}
                    </span>
                  ))}
                </div>
              </div>

              {/* Test Result */}
              {result && (
                <div
                  className={cn(
                    'p-3 rounded-lg mb-4 text-sm',
                    result.success ? 'bg-success-50 text-success-700' : 'bg-danger-50 text-danger-700'
                  )}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2 font-medium">
                      {result.success ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          Test Successful
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4" />
                          Test Failed
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs opacity-80">
                      <span>{result.provider}</span>
                      {result.time > 0 && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {result.time.toFixed(0)}ms
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs opacity-80">{result.message}</p>
                </div>
              )}

              {/* Test Button */}
              <button
                onClick={() => testAgent(agent.id)}
                disabled={!aiStatus?.is_available || isTesting || !selectedProvider}
                className={cn(
                  'w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors',
                  aiStatus?.is_available && selectedProvider
                    ? 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                    : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                )}
              >
                {isTesting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Testing with {selectedProvider}...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    Test Agent
                    {selectedProvider && (
                      <span className="text-xs opacity-70">({selectedProvider})</span>
                    )}
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Configuration Info */}
      <div className="mt-8 p-6 bg-gray-50 rounded-xl border border-gray-200">
        <div className="flex items-start gap-3">
          <Settings className="w-5 h-5 text-gray-400 mt-0.5" />
          <div>
            <h4 className="font-medium text-gray-900 mb-1">Configuration</h4>
            <p className="text-sm text-gray-600 mb-3">
              AI agents require API keys to function. Configure them in your environment variables.
            </p>
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <code className="px-2 py-1 bg-gray-200 rounded text-xs font-mono">ANTHROPIC_API_KEY</code>
                <span className="text-gray-500">- For Claude models</span>
                {aiStatus?.anthropic_available ? (
                  <CheckCircle2 className="w-4 h-4 text-success-500" />
                ) : (
                  <XCircle className="w-4 h-4 text-gray-400" />
                )}
              </div>
              <div className="flex items-center gap-2">
                <code className="px-2 py-1 bg-gray-200 rounded text-xs font-mono">OPENAI_API_KEY</code>
                <span className="text-gray-500">- For GPT models</span>
                {aiStatus?.openai_available ? (
                  <CheckCircle2 className="w-4 h-4 text-success-500" />
                ) : (
                  <XCircle className="w-4 h-4 text-gray-400" />
                )}
              </div>
              <div className="flex items-center gap-2">
                <code className="px-2 py-1 bg-gray-200 rounded text-xs font-mono">GOOGLE_API_KEY</code>
                <span className="text-gray-500">- For Gemini models</span>
                {aiStatus?.gemini_available ? (
                  <CheckCircle2 className="w-4 h-4 text-success-500" />
                ) : (
                  <XCircle className="w-4 h-4 text-gray-400" />
                )}
              </div>
              <div className="flex items-center gap-2">
                <code className="px-2 py-1 bg-gray-200 rounded text-xs font-mono">DEFAULT_AI_PROVIDER</code>
                <span className="text-gray-500">
                  - Set to &quot;anthropic&quot;, &quot;openai&quot;, or &quot;gemini&quot;
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
