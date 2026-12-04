import { ArrowUpRight, Calculator, Code2, Compass, Sparkles } from 'lucide-react'

const SUGGESTED_PROMPTS = [
  {
    icon: Code2,
    title: 'Write clean Python code',
    description: 'Build an async FastAPI endpoint with Pydantic validation',
    prompt:
      'Write a clean, production-ready FastAPI POST endpoint with Pydantic v2 validation and proper error handling.',
  },
  {
    icon: Compass,
    title: 'Explain LangGraph routing',
    description: 'How conditional edges and checkpointers work together',
    prompt:
      'Explain how LangGraph StateGraph, conditional edges, and MemorySaver checkpointers work together in a conversational agent.',
  },
  {
    icon: Calculator,
    title: 'Use built-in tools',
    description: 'Check current time or compute a math expression',
    prompt:
      'What is the current date and time, and what is (128 * 45) / 12 + 37?',
  },
  {
    icon: Sparkles,
    title: 'Design system architecture',
    description: 'Practical tips for scalable React + FastAPI AI apps',
    prompt:
      'Give me 5 practical tips for structuring a scalable React + FastAPI AI web application.',
  },
]

export default function WelcomeScreen({ onSelectPrompt }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-5 py-12">
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-500 shadow-sm">
        <Sparkles className="h-6 w-6" />
      </div>

      <h1 className="text-center text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-4xl">
        How can I help you today?
      </h1>

      <p className="mt-3 max-w-md text-center text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
        Ask anything, write code, or run tools — powered by LangGraph stateful
        orchestration and real-time streaming.
      </p>

      <div className="mt-9 grid w-full grid-cols-1 gap-3.5 sm:grid-cols-2">
        {SUGGESTED_PROMPTS.map((card) => {
          const Icon = card.icon
          return (
            <button
              key={card.title}
              onClick={() => onSelectPrompt(card.prompt)}
              className="group relative flex flex-col items-start rounded-2xl border border-zinc-200/90 bg-white p-4 text-left shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-emerald-500/40 hover:shadow-md dark:border-zinc-800/90 dark:bg-zinc-900/70 dark:hover:border-emerald-500/40 dark:hover:bg-zinc-900"
            >
              <div className="flex w-full items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100 text-emerald-600 transition-colors group-hover:bg-emerald-500/10 dark:bg-zinc-800 dark:text-emerald-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    {card.title}
                  </span>
                </div>
                <ArrowUpRight className="h-4 w-4 text-zinc-400 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-emerald-500 group-hover:opacity-100" />
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                {card.description}
              </p>
            </button>
          )
        })}
      </div>
    </div>
  )
}
