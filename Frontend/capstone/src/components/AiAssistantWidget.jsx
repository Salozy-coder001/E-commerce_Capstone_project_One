import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { formatCurrency, resolveImageUrl } from '../services/api';

const SAMPLE_PROMPTS = [
  "I'm looking for a laptop under ₦400,000 for programming",
  'Headphones under ₦80,000',
  'Skincare under ₦20,000',
];

export default function AiAssistantWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      sender: 'bot',
      text: 'Hi! Tell me what you need and your budget (e.g. "laptop under ₦400,000 for programming") and I will recommend the best Nigerian SME products.',
      products: [],
    },
  ]);

  async function sendQuery(text) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { sender: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);

    try {
      const { data } = await api.post('/assistant/recommend', { message: trimmed });
      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text: data.reply,
          products: data.products || [],
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text: 'Sorry, I could not reach the product catalog right now. Please try again shortly.',
          products: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    sendQuery(input);
  }

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open ? (
        <div className="flex h-[480px] w-[350px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-emerald-700 px-4 py-3.5 text-white">
            <div>
              <p className="text-sm font-bold">AI Shopping Assistant</p>
              <p className="text-[11px] text-emerald-100">Smart Naira budget &amp; product finder</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-emerald-100 hover:bg-emerald-600 hover:text-white"
              aria-label="Close assistant"
            >
              &times;
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3.5">
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-emerald-700 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 shadow-sm'
                  }`}
                >
                  {msg.text}
                </div>

                {msg.products && msg.products.length > 0 && (
                  <div className="mt-2 w-full space-y-2">
                    {msg.products.map((p) => (
                      <Link
                        key={p.id}
                        to={`/products/${p.id}`}
                        onClick={() => setOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2 shadow-sm transition hover:border-emerald-400"
                      >
                        <img
                          src={resolveImageUrl(p.image)}
                          alt={p.product_name}
                          className="h-11 w-11 rounded-lg bg-slate-100 object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-slate-900">{p.product_name}</p>
                          <p className="text-[11px] text-slate-500">
                            {p.vendor_store} &bull;{' '}
                            <span className="font-bold text-emerald-700">{formatCurrency(p.price)}</span>
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="inline-block rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-500">
                Finding best matches...
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 bg-white px-3 py-2">
            <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
              {SAMPLE_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendQuery(prompt)}
                  className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 hover:border-emerald-300 hover:text-emerald-700"
                >
                  {prompt}
                </button>
              ))}
            </div>
            <form onSubmit={handleSubmit} className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask e.g. backpack under ₦50k..."
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40"
              >
                Ask
              </button>
            </form>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-full bg-emerald-700 px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:scale-105 hover:bg-emerald-800"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-xs font-bold text-slate-900">
            AI
          </span>
          <span>Shopping Assistant</span>
        </button>
      )}
    </div>
  );
}
