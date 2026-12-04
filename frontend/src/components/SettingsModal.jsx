import { CheckCircle2, AlertTriangle, Moon, Sun, X } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'

const PROVIDER_MODELS = {
  gemini: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
  openai: ['openai/gpt-oss-20b', 'openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'gpt-4o-mini', 'gpt-4o'],
}

export default function SettingsModal({
  isOpen,
  onClose,
  health,
  provider,
  model,
  onUpdateProvider,
  onRefreshHealth,
}) {
  const { theme, toggleTheme } = useTheme()

  if (!isOpen) return null

  const activeProvider = provider || health?.llm?.default_provider || 'gemini'
  const providerInfo = health?.llm?.providers?.[activeProvider]
  const isConfigured = Boolean(providerInfo?.configured)

  const handleProviderChange = (nextProvider) => {
    const defaultModel = PROVIDER_MODELS[nextProvider]?.[0] || ''
    onUpdateProvider(nextProvider, defaultModel)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-zinc-200 pb-4 dark:border-zinc-800">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Settings
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Theme Toggle */}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Appearance
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Switch between dark and light mode
              </p>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              {theme === 'dark' ? (
                <>
                  <Moon className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Dark</span>
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-500" />
                  <span>Light</span>
                </>
              )}
            </button>
          </div>

          {/* LLM Provider */}
          <div>
            <label className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
              LLM Provider
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {['gemini', 'openai'].map((p) => {
                const selected = activeProvider === p
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => handleProviderChange(p)}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium capitalize transition-colors ${
                      selected
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {p === 'gemini' ? 'Google Gemini' : 'OpenAI'}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Model Selection */}
          <div>
            <label className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Model
            </label>
            <select
              value={model || PROVIDER_MODELS[activeProvider]?.[0] || ''}
              onChange={(e) => onUpdateProvider(activeProvider, e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-800 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              {(PROVIDER_MODELS[activeProvider] || []).map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {/* API Key Status */}
          <div
            className={`rounded-xl border p-3 text-xs ${
              isConfigured
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-medium">
                {isConfigured ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    <span>API key configured in backend</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                    <span>API key missing in backend/.env</span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={onRefreshHealth}
                className="underline underline-offset-2 hover:opacity-80"
              >
                Refresh
              </button>
            </div>
            {!isConfigured && (
              <p className="mt-1.5 leading-relaxed opacity-90">
                Copy <code className="font-mono">backend/.env.example</code> to{' '}
                <code className="font-mono">backend/.env</code> and set{' '}
                <code className="font-mono">
                  {activeProvider === 'gemini' ? 'GOOGLE_API_KEY' : 'OPENAI_API_KEY'}
                </code>
                , then restart the backend server.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
