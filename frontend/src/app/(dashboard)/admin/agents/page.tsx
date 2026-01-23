'use client';

import { useState, useEffect } from 'react';
import {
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
  X,
  RotateCcw,
  Save,
} from 'lucide-react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import type { AgentConfigResponse, AgentConfigUpdate } from '@/types';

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

const MODEL_OPTIONS: Record<string, string[]> = {
  anthropic: ['claude-3-5-sonnet-20241022', 'claude-3-opus-20240229', 'claude-3-haiku-20240307'],
  openai: ['gpt-4-turbo-preview', 'gpt-4o', 'gpt-4o-mini', 'gpt-3.5-turbo'],
  gemini: ['gemini-1.5-pro', 'gemini-1.5-flash', 'gemini-pro'],
};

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
    id: 'followup',
    name: 'Follow-up Agent',
    description: 'Handles follow-ups, reminders, and priority suggestions.',
    icon: Lightbulb,
    color: 'orange',
    capabilities: [
      'To-do reminders',
      'Rock status alerts',
      'Meeting preparation',
      'Weekly digest generation',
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
  const [agentConfigs, setAgentConfigs] = useState<Record<string, AgentConfigResponse>>({});
  const [configModalAgent, setConfigModalAgent] = useState<string | null>(null);
  const [configForm, setConfigForm] = useState<AgentConfigUpdate>({});
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      // Critical data first
      const statusData = await api.getAIStatus();
      setAiStatus(statusData);

      // Non-critical data with Promise.allSettled
      const [providersResult, resultsResult, statsResult, configsResult] = await Promise.allSettled([
        api.getAIProviders(),
        api.getAgentObservabilityResults(20),
        api.getAgentObservabilityStats(),
        api.getAgentConfigs(),
      ]);

      if (providersResult.status === 'fulfilled') {
        setProviders(providersResult.value);
        if (!selectedProvider && providersResult.value.default_provider) {
          setSelectedProvider(providersResult.value.default_provider);
        }
      }

      if (resultsResult.status === 'fulfilled') {
        setTestResults(resultsResult.value.results);
      }

      if (statsResult.status === 'fulfilled') {
        setObservabilityStats(statsResult.value);
      }

      if (configsResult.status === 'fulfilled') {
        const configMap: Record<string, AgentConfigResponse> = {};
        configsResult.value.forEach((c) => {
          configMap[c.agent_type] = c;
        });
        setAgentConfigs(configMap);
      }

      // Notify user of partial failures
      const failures = [providersResult, resultsResult, statsResult, configsResult].filter(
        (r) => r.status === 'rejected'
      );
      if (failures.length > 0) {
        console.error('Some data failed to load:', failures);
        toast.error('Some data could not be loaded');
      }
    } catch (err) {
      console.error('Failed to fetch AI status:', err);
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

  const openConfigModal = (agentId: string) => {
    const config = agentConfigs[agentId];
    if (config) {
      setConfigForm({
        system_prompt: config.system_prompt,
        provider: config.provider,
        model: config.model,
        temperature: config.temperature,
        max_tokens: config.max_tokens,
        is_active: config.is_active,
      });
    }
    setConfigModalAgent(agentId);
  };

  const closeConfigModal = () => {
    setConfigModalAgent(null);
    setConfigForm({});
  };

  const saveConfig = async () => {
    if (!configModalAgent) return;
    setIsSavingConfig(true);
    try {
      const updated = await api.updateAgentConfig(configModalAgent, configForm);
      setAgentConfigs((prev) => ({ ...prev, [configModalAgent]: updated }));
      toast.success('Agent configuration saved');
      closeConfigModal();
    } catch (err) {
      console.error('Failed to save config:', err);
      toast.error('Failed to save configuration');
    } finally {
      setIsSavingConfig(false);
    }
  };

  const resetConfig = async () => {
    if (!configModalAgent) return;
    setIsResetting(true);
    try {
      const reset = await api.resetAgentConfig(configModalAgent);
      setAgentConfigs((prev) => ({ ...prev, [configModalAgent]: reset }));
      setConfigForm({
        system_prompt: reset.system_prompt,
        provider: reset.provider,
        model: reset.model,
        temperature: reset.temperature,
        max_tokens: reset.max_tokens,
        is_active: reset.is_active,
      });
      toast.success('Agent configuration reset to defaults');
    } catch (err) {
      console.error('Failed to reset config:', err);
      toast.error('Failed to reset configuration');
    } finally {
      setIsResetting(false);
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
          const config = agentConfigs[agent.id];

          return (
            <div key={agent.id} className="card">
              <div className="flex items-start gap-4 mb-4">
                <div className={cn('p-3 rounded-xl', colors.bg)}>
                  <AgentIcon className={cn('w-6 h-6', colors.text)} />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-gray-900">{agent.name}</h4>
                    {config && (
                      <div className="flex items-center gap-2">
                        {!config.is_active && (
                          <span className="px-2 py-0.5 bg-gray-100 text-gray-500 rounded-full text-xs">
                            Inactive
                          </span>
                        )}
                        <button
                          onClick={() => openConfigModal(agent.id)}
                          className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
                          title="Configure agent"
                        >
                          <Settings className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                  <p className="text-sm text-gray-600">{agent.description}</p>
                  {config && (
                    <div className="mt-1 flex items-center gap-2 text-xs text-gray-400">
                      <span className="capitalize">{config.provider}</span>
                      <span>-</span>
                      <span>{config.model}</span>
                    </div>
                  )}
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

      {/* Configuration Modal */}
      {configModalAgent && agentConfigs[configModalAgent] && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="fixed inset-0 bg-black/50" onClick={closeConfigModal} />
          <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto mx-4">
            <div className="sticky top-0 bg-white border-b px-6 py-4 rounded-t-2xl flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  Configure {agentConfigs[configModalAgent].display_name}
                </h3>
                <p className="text-sm text-gray-500">
                  Customize the agent&apos;s behavior, model, and parameters
                </p>
              </div>
              <button
                onClick={closeConfigModal}
                className="p-2 rounded-lg hover:bg-gray-100 text-gray-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Active Toggle */}
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-sm font-medium text-gray-700">Active</label>
                  <p className="text-xs text-gray-500">Enable or disable this agent</p>
                </div>
                <button
                  onClick={() =>
                    setConfigForm((prev) => ({ ...prev, is_active: !prev.is_active }))
                  }
                  className={cn(
                    'relative inline-flex h-6 w-11 items-center rounded-full transition-colors',
                    configForm.is_active ? 'bg-primary-600' : 'bg-gray-300'
                  )}
                >
                  <span
                    className={cn(
                      'inline-block h-4 w-4 transform rounded-full bg-white transition-transform',
                      configForm.is_active ? 'translate-x-6' : 'translate-x-1'
                    )}
                  />
                </button>
              </div>

              {/* Provider */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Provider</label>
                <select
                  value={configForm.provider || ''}
                  onChange={(e) =>
                    setConfigForm((prev) => ({
                      ...prev,
                      provider: e.target.value,
                      model: MODEL_OPTIONS[e.target.value]?.[0] || prev.model,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                >
                  <option value="anthropic">Anthropic (Claude)</option>
                  <option value="openai">OpenAI (GPT)</option>
                  <option value="gemini">Google (Gemini)</option>
                </select>
              </div>

              {/* Model */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Model</label>
                <select
                  value={configForm.model || ''}
                  onChange={(e) => setConfigForm((prev) => ({ ...prev, model: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                >
                  {(MODEL_OPTIONS[configForm.provider || 'anthropic'] || []).map((model) => (
                    <option key={model} value={model}>
                      {model}
                    </option>
                  ))}
                </select>
              </div>

              {/* Temperature */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-sm font-medium text-gray-700">Temperature</label>
                  <span className="text-sm text-gray-500">{(configForm.temperature ?? 0.7).toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="2"
                  step="0.1"
                  value={configForm.temperature ?? 0.7}
                  onChange={(e) =>
                    setConfigForm((prev) => ({ ...prev, temperature: parseFloat(e.target.value) }))
                  }
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-primary-600"
                />
                <div className="flex justify-between text-xs text-gray-400 mt-1">
                  <span>Precise (0.0)</span>
                  <span>Creative (2.0)</span>
                </div>
              </div>

              {/* Max Tokens */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Max Tokens</label>
                <input
                  type="number"
                  min={100}
                  max={16000}
                  value={configForm.max_tokens ?? 1024}
                  onChange={(e) =>
                    setConfigForm((prev) => ({
                      ...prev,
                      max_tokens: Math.min(16000, Math.max(100, parseInt(e.target.value) || 100)),
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                />
                <p className="text-xs text-gray-400 mt-1">Range: 100 - 16,000</p>
              </div>

              {/* System Prompt */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">System Prompt</label>
                <textarea
                  value={configForm.system_prompt || ''}
                  onChange={(e) =>
                    setConfigForm((prev) => ({ ...prev, system_prompt: e.target.value }))
                  }
                  rows={10}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono focus:ring-2 focus:ring-primary-500 focus:border-primary-500 resize-y"
                  placeholder="Enter the system prompt for this agent..."
                />
              </div>
            </div>

            {/* Footer */}
            <div className="sticky bottom-0 bg-white border-t px-6 py-4 rounded-b-2xl flex items-center justify-between">
              <button
                onClick={resetConfig}
                disabled={isResetting}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
              >
                {isResetting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RotateCcw className="w-4 h-4" />
                )}
                Reset to Default
              </button>
              <div className="flex items-center gap-3">
                <button
                  onClick={closeConfigModal}
                  className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={saveConfig}
                  disabled={isSavingConfig}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 rounded-lg transition-colors disabled:opacity-50"
                >
                  {isSavingConfig ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
