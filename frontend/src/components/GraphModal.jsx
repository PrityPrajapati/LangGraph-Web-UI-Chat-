import { useEffect, useState } from 'react'
import { ArrowDown, ArrowRight, GitBranch, Wrench, X } from 'lucide-react'
import { fetchGraphTopology } from '../services/api'

export default function GraphModal({ isOpen, onClose }) {
  const [topology, setTopology] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setLoading(true)
    fetchGraphTopology()
      .then((data) => setTopology(data))
      .catch(() => setTopology(null))
      .finally(() => setLoading(false))
  }, [isOpen])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-zinc-200 pb-4 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <GitBranch className="h-5 w-5 text-emerald-500" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              LangGraph Workflow Architecture
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5">
          {loading ? (
            <p className="py-8 text-center text-sm text-zinc-500">Loading graph topology...</p>
          ) : !topology ? (
            <p className="py-8 text-center text-sm text-red-500">
              Unable to load workflow topology from backend.
            </p>
          ) : (
            <div className="space-y-6">
              {/* Visual Graph Diagram */}
              <div className="flex flex-col items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-5 dark:border-zinc-800 dark:bg-zinc-950/60">
                <div className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-4 py-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  START
                </div>
                <ArrowDown className="h-4 w-4 text-zinc-400" />

                <div className="w-full max-w-xs rounded-xl border border-zinc-300 bg-white p-3 text-center shadow-xs dark:border-zinc-700 dark:bg-zinc-900">
                  <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Chatbot Node
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                    Invokes LLM with MemorySaver state &amp; bound tools
                  </div>
                </div>

                <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  Conditional Routing (should_continue)
                </div>

                <div className="grid w-full max-w-md grid-cols-2 gap-4 pt-1">
                  <div className="flex flex-col items-center gap-2">
                    <span className="rounded bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                      if tool_calls
                    </span>
                    <div className="w-full rounded-xl border border-amber-500/30 bg-white p-3 text-center dark:bg-zinc-900">
                      <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        <Wrench className="h-3.5 w-3.5 text-amber-500" />
                        <span>Tool Node</span>
                      </div>
                      <div className="mt-1 flex items-center justify-center gap-1 text-[10px] text-zinc-500">
                        <span>Loops back</span>
                        <ArrowRight className="h-3 w-3" />
                        <span>Chatbot</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-center gap-2">
                    <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                      if final_answer
                    </span>
                    <div className="rounded-full border border-zinc-300 bg-zinc-200/70 px-5 py-2 text-xs font-semibold text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                      END
                    </div>
                  </div>
                </div>
              </div>

              {/* Registered Tools */}
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Registered LangChain Tools ({topology.tools?.length || 0})
                </h3>
                <div className="space-y-2">
                  {topology.tools?.map((tool) => (
                    <div
                      key={tool.name}
                      className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950/40"
                    >
                      <div className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        {tool.name}
                      </div>
                      <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                        {tool.description}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
