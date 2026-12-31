import { useEffect, useState } from 'react';
import { z } from 'zod';
import type { Snapshot } from '../../../shared/types';
import { aiAction, type AIAction, type AIMessage, type AISource } from '../../../shared/ai';
import { send, useBrowser } from '../../store';
import './learning.css';

interface LocalSource {
  id: string;
  title: string;
  url: string;
  text: string;
}

export function LearningPage({ state }: { state: Snapshot }) {
  const ai = state.ai;
  const [config, setConfig] = useState(ai.config);
  const [key, setKey] = useState('');
  const [action, setAction] = useState<AIAction>('summary');
  const [prompt, setPrompt] = useState('');
  const [cache, setCache] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [minutes, setMinutes] = useState(25);
  const [blocked, setBlocked] = useState('');
  const [now, setNow] = useState(Date.now());
  const [revealed, setRevealed] = useState<string[]>([]);

  // Built-in assistant state (works with no setup required)
  const [pastedTitle, setPastedTitle] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [localSources, setLocalSources] = useState<LocalSource[]>([]);
  const [builtinBusy, setBuiltinBusy] = useState(false);
  const [builtinError, setBuiltinError] = useState('');
  const [builtinAnswer, setBuiltinAnswer] = useState('');
  const [builtinHistory, setBuiltinHistory] = useState<AIMessage[]>([]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const panel = (value: 'ai' | 'research' | 'study' | 'notes' | 'reading' | 'reader' | 'organize') =>
    void send({ type: 'panel', value });

  if (state.workspaces.find(w => w.id === state.activeWorkspaceId)?.temporary) {
    return (
      <>
        <h1>Learning tools</h1>
        <p>Switch to a regular workspace to use AI, research and study tools.</p>
      </>
    );
  }

  const allSources: LocalSource[] = [
    ...ai.sources.map((s: AISource) => ({ id: s.id, title: s.title, url: s.url, text: s.text })),
    ...localSources,
  ].slice(0, 5);

  const activeAnswer = builtinAnswer || ai.answer;

  const addPastedSource = () => {
    const text = pastedText.trim();
    if (!text) return;
    if (allSources.length >= 5) {
      setBuiltinError('Remove a source before adding another (up to 5 sources).');
      return;
    }
    setLocalSources(prev => [
      ...prev,
      {
        id: crypto.randomUUID(),
        title: pastedTitle.trim() || `Excerpt ${prev.length + 1}`,
        url: '',
        text: text.slice(0, 20000),
      },
    ]);
    setPastedTitle('');
    setPastedText('');
    setBuiltinError('');
  };

  const askBuiltin = async () => {
    if (!allSources.length) {
      setBuiltinError('Paste some text or capture a page first.');
      return;
    }
    setBuiltinBusy(true);
    setBuiltinError('');
    try {
      const response = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          prompt,
          sources: allSources.map(s => ({ title: s.title, url: s.url, text: s.text })),
          history: action === 'chat'
            ? builtinHistory.filter((m): m is { role: 'user' | 'assistant'; content: string } => m.role !== 'system').slice(-8)
            : [],
        }),
      });
      const payload = (await response.json()) as { answer?: string; error?: string };
      if (!response.ok || !payload.answer) {
        throw new Error(payload.error ?? 'Could not get a response from the assistant.');
      }
      setBuiltinAnswer(payload.answer);
      if (action === 'chat') {
        setBuiltinHistory(prev => [
          ...prev,
          { role: 'user' as const, content: prompt || 'Summarize the sources.' },
          { role: 'assistant' as const, content: payload.answer! },
        ].slice(-8));
      }
    } catch (err) {
      setBuiltinError(err instanceof Error ? err.message : 'Unable to reach the assistant.');
    } finally {
      setBuiltinBusy(false);
    }
  };

  const saveAnswerToNotes = async () => {
    if (!activeAnswer) return;
    if (builtinAnswer) {
      const ok = await send({ type: 'note-save', title: 'Reading assistant note', body: builtinAnswer.slice(0, 20000) });
      if (ok) panel('notes');
    } else {
      await send({ type: 'ai-save-note' });
    }
  };

  const importCards = async () => {
    try {
      const cleaned = activeAnswer.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
      const cards = z
        .array(z.object({ question: z.string().trim().min(1).max(1000), answer: z.string().trim().min(1).max(4000) }).strict())
        .min(1)
        .max(12)
        .parse(JSON.parse(cleaned));
      if (cards.length + ai.learning.cards.length > 200) throw Error();
      for (const card of cards) {
        if (!(await send({ type: 'study-card-save', card: { ...card, id: crypto.randomUUID(), reviews: 0 } }))) return;
      }
      panel('study');
    } catch {
      useBrowser
        .getState()
        .setError('Expected a JSON array of up to 12 question/answer cards, with room in the 200-card collection.');
    }
  };

  return (
    <div className="learning">
      <h1>
        {state.panel === 'ai'
          ? 'Your reading companion.'
          : state.panel === 'research'
          ? 'Keep evidence together.'
          : 'Make room to learn.'}
      </h1>
      <p className="page-subtitle">
        {state.panel === 'ai'
          ? 'Built-in reading assistant — ready to use with no setup required.'
          : 'Sources, notes and progress stay in this workspace on this device.'}
      </p>
      <nav className="learning-actions">
        <button onClick={() => panel('ai')}>AI assistant</button>
        <button onClick={() => panel('research')}>Research</button>
        <button onClick={() => panel('study')}>Study</button>
        <button onClick={() => panel('notes')}>Notes</button>
        <button onClick={() => panel('reading')}>Reading list</button>
        <button onClick={() => panel('reader')}>Reader</button>
        <button onClick={() => panel('organize')}>Split view &amp; workspaces</button>
      </nav>

      {state.panel === 'ai' && (
        <>
          <section className="learning-card">
            <h2>1. Add source text</h2>
            <p>Paste an article, notes, or excerpt below (up to 5 sources, 20,000 characters each), or capture the current tab reference.</p>
            <div className="ai-paste-box">
              <input
                aria-label="Source title"
                maxLength={300}
                placeholder="Source title (optional)"
                value={pastedTitle}
                onChange={e => setPastedTitle(e.target.value)}
              />
              <textarea
                aria-label="Paste source text"
                maxLength={20000}
                placeholder="Paste article text, study notes, or an excerpt to summarize, explain, or turn into flashcards..."
                value={pastedText}
                onChange={e => setPastedText(e.target.value)}
              />
              <div className="learning-actions">
                <button type="button" className="primary" disabled={!pastedText.trim()} onClick={addPastedSource}>
                  Add excerpt
                </button>
                <button disabled={ai.busy || builtinBusy} onClick={() => void send({ type: 'ai-capture', selection: false })}>
                  Capture current tab
                </button>
                <button
                  onClick={() => {
                    setLocalSources([]);
                    setBuiltinAnswer('');
                    setBuiltinHistory([]);
                    setBuiltinError('');
                    void send({ type: 'ai-clear' });
                  }}
                >
                  Clear context
                </button>
              </div>
            </div>

            {ai.sources.map((source, i) => (
              <article key={source.id}>
                <h3>
                  [S{i + 1}] {source.title}
                </h3>
                <small>{source.url}</small>
                <textarea
                  aria-label={`Source ${i + 1} text`}
                  key={source.id + source.text.length}
                  defaultValue={source.text}
                  maxLength={20000}
                  onBlur={e => {
                    if (e.target.value.trim() && e.target.value !== source.text) {
                      void send({ type: 'ai-source-edit', id: source.id, text: e.target.value });
                    }
                  }}
                />
                <div className="learning-actions">
                  <button onClick={() => void send({ type: 'research-source', action: 'save', id: source.id })}>
                    Save research source
                  </button>
                  <button onClick={() => void send({ type: 'ai-source-remove', id: source.id })}>Remove source</button>
                </div>
              </article>
            ))}

            {localSources.map((source, i) => (
              <article key={source.id}>
                <h3>
                  [S{ai.sources.length + i + 1}] {source.title}
                </h3>
                <textarea
                  aria-label={`Pasted source ${i + 1} text`}
                  value={source.text}
                  maxLength={20000}
                  onChange={e =>
                    setLocalSources(prev => prev.map(item => (item.id === source.id ? { ...item, text: e.target.value } : item)))
                  }
                />
                <div className="learning-actions">
                  <button onClick={() => setLocalSources(prev => prev.filter(item => item.id !== source.id))}>
                    Remove source
                  </button>
                </div>
              </article>
            ))}
          </section>

          <section className="learning-card">
            <h2>2. Ask the reading assistant</h2>
            <label>
              Action
              <select
                aria-label="Action"
                value={action}
                onChange={e => {
                  setAction(e.target.value as AIAction);
                  void send({ type: 'ai-cancel' });
                }}
              >
                {aiAction.options.map(v => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Question or instructions
              <textarea
                maxLength={4000}
                value={prompt}
                onChange={e => {
                  setPrompt(e.target.value);
                  if (ai.preview) void send({ type: 'ai-cancel' });
                }}
                placeholder="Ask a question about your sources, or specify a translation language"
              />
            </label>
            <div className="learning-actions">
              <button className="primary" disabled={!allSources.length || builtinBusy} onClick={() => void askBuiltin()}>
                {builtinBusy ? 'Thinking…' : 'Ask built-in assistant'}
              </button>
              {ai.config.provider !== 'disabled' && (
                <button
                  disabled={!ai.sources.length || ai.busy}
                  onClick={() => void send({ type: 'ai-preview', action, prompt, sources: ai.sources.map(s => s.id) })}
                >
                  Preview custom provider request
                </button>
              )}
            </div>

            {builtinError && <p role="alert">{builtinError}</p>}
            {ai.busy && (
              <p role="status">
                Waiting for provider... <button onClick={() => void send({ type: 'ai-cancel' })}>Cancel request</button>
              </p>
            )}
            {ai.error && <p role="alert">{ai.error}</p>}

            {ai.preview && (
              <div className="request-review">
                <h3>3. Confirm transmission</h3>
                <p>
                  Destination: <strong>{ai.preview.destination}</strong>
                  <br />
                  Model: {ai.preview.model} / {ai.preview.characters.toLocaleString()} characters
                </p>
                <pre>{JSON.stringify(ai.preview.messages, null, 2)}</pre>
                <label className="learning-check">
                  <input type="checkbox" checked={cache} onChange={e => setCache(e.target.checked)} />
                  Keep/reuse this exact response in the local workspace cache
                </label>
                <button className="primary" onClick={() => void send({ type: 'ai-send', id: ai.preview!.id, cache })}>
                  Send reviewed request
                </button>
              </div>
            )}

            {activeAnswer && (
              <article>
                <h2>Response {ai.cached && !builtinAnswer ? '/ local cache' : ''}</h2>
                <pre className="ai-answer">{activeAnswer}</pre>
                {!builtinAnswer &&
                  ai.answerSources.map((s, i) => (
                    <p key={s.id}>
                      [S{i + 1}] <button onClick={() => void send({ type: 'navigate', input: s.url })}>{s.title}</button>
                    </p>
                  ))}
                <div className="learning-actions">
                  <button onClick={() => void saveAnswerToNotes()}>Save response to notes</button>
                  <button onClick={() => void importCards()}>Import response as flashcards</button>
                </div>
              </article>
            )}
          </section>

          <details className="learning-card">
            <summary>Optional custom provider / {ai.config.provider} {ai.keySet ? '/ session key set' : ''}</summary>
            <p>The built-in assistant requires no setup. Optionally connect your own Ollama or OpenAI-compatible chat endpoint here.</p>
            <label>
              Provider
              <select
                aria-label="Provider"
                value={config.provider}
                onChange={e => setConfig({ ...config, provider: e.target.value as typeof config.provider })}
              >
                <option value="disabled">Disabled</option>
                <option value="compatible">Compatible chat API</option>
                <option value="ollama">Ollama</option>
              </select>
            </label>
            <label>
              Chat endpoint
              <input
                value={config.endpoint}
                placeholder="http://127.0.0.1:11434/api/chat"
                onChange={e => setConfig({ ...config, endpoint: e.target.value })}
              />
            </label>
            <label>
              Model
              <input value={config.model} onChange={e => setConfig({ ...config, model: e.target.value })} />
            </label>
            <label>
              Maximum output tokens
              <input
                type="number"
                min="128"
                max="4096"
                value={config.maxTokens}
                onChange={e => setConfig({ ...config, maxTokens: Number(e.target.value) })}
              />
            </label>
            <label>
              Session API key
              <input
                type="password"
                autoComplete="off"
                value={key}
                onChange={e => setKey(e.target.value)}
                placeholder="Leave blank to retain current key"
              />
            </label>
            <div className="learning-actions">
              <button
                onClick={() => {
                  void send({ type: 'ai-configure', value: config, ...(key ? { key } : {}) });
                  setKey('');
                }}
              >
                Save provider
              </button>
              <button onClick={() => void send({ type: 'ai-configure', value: ai.config, key: '' })}>Forget key</button>
            </div>
            <p>
              {ai.cacheCount} cached responses <button onClick={() => void send({ type: 'ai-cache-clear' })}>Clear AI cache</button>
            </p>
          </details>
        </>
      )}

      {state.panel === 'research' && (
        <>
          <div className="learning-actions">
            <button onClick={() => void send({ type: 'learning-workspace', kind: 'research' })}>New research workspace</button>
            <button onClick={() => void send({ type: 'ai-capture', selection: false })}>Capture current page</button>
            <button onClick={() => void send({ type: 'research-export' })}>Export research Markdown</button>
          </div>
          <p>Capture a page, review its excerpt in AI, then save it here. Load up to five sources into AI and choose Compare. Export includes source excerpts, annotations and workspace notes.</p>
          {!ai.learning.sources.length && <p>No saved sources yet.</p>}
          {ai.learning.sources.map(s => (
            <article className="learning-card" key={s.id}>
              <h2>{s.title}</h2>
              <button onClick={() => void send({ type: 'navigate', input: s.url })}>{s.url}</button>
              <details>
                <summary>Saved excerpt / {new Date(s.captured).toLocaleString()}</summary>
                <pre>{s.text}</pre>
              </details>
              <label>
                Annotation
                <textarea
                  defaultValue={s.annotation}
                  maxLength={4000}
                  onBlur={e => void send({ type: 'research-annotate', id: s.id, text: e.target.value })}
                />
              </label>
              <div className="learning-actions">
                <button onClick={() => void send({ type: 'research-source', action: 'load', id: s.id })}>Load into AI context</button>
                <button onClick={() => void send({ type: 'research-source', action: 'delete', id: s.id })}>Delete source</button>
              </div>
            </article>
          ))}
        </>
      )}

      {state.panel === 'study' && (
        <>
          <button onClick={() => void send({ type: 'learning-workspace', kind: 'study' })}>New study workspace</button>
          <section className="learning-card">
            <h2>Focus session</h2>
            <label>
              Minutes
              <input type="number" min="1" max="180" value={minutes} onChange={e => setMinutes(Number(e.target.value))} />
            </label>
            <label>
              Block website origins during this timer (one per line)
              <textarea
                value={blocked}
                onChange={e => setBlocked(e.target.value)}
                placeholder="https://www.youtube.com"
              />
            </label>
            {ai.focus ? (
              <p role="status">
                {Math.max(0, Math.ceil((ai.focus.ends - now) / 1000))} seconds remaining{' '}
                <button onClick={() => void send({ type: 'study-focus', minutes: 0, blocked: [] })}>Stop focus</button>
              </p>
            ) : (
              <button
                onClick={() =>
                  void send({
                    type: 'study-focus',
                    minutes,
                    blocked: blocked
                      .split(/\n/)
                      .map(s => s.trim())
                      .filter(Boolean),
                  })
                }
              >
                Start focus
              </button>
            )}
            <p>
              {ai.learning.sessions.length} recorded sessions /{' '}
              {Math.round(ai.learning.sessions.reduce((n, s) => n + s.seconds, 0) / 60)} minutes studied
            </p>
          </section>
          <section className="learning-card">
            <h2>Flashcards</h2>
            <p>Create cards here or generate them from reviewed source text using the AI flashcards action.</p>
            <label>
              Question
              <textarea maxLength={1000} value={question} onChange={e => setQuestion(e.target.value)} />
            </label>
            <label>
              Answer
              <textarea maxLength={4000} value={answer} onChange={e => setAnswer(e.target.value)} />
            </label>
            <button
              disabled={!question.trim() || !answer.trim()}
              onClick={() => {
                void send({
                  type: 'study-card-save',
                  card: {
                    id: editing ?? crypto.randomUUID(),
                    question,
                    answer,
                    reviews: ai.learning.cards.find(c => c.id === editing)?.reviews ?? 0,
                  },
                }).then(ok => {
                  if (ok) {
                    setEditing(null);
                    setQuestion('');
                    setAnswer('');
                  }
                });
              }}
            >
              {editing ? 'Save flashcard' : 'Add flashcard'}
            </button>
            {editing && (
              <button
                onClick={() => {
                  setEditing(null);
                  setQuestion('');
                  setAnswer('');
                }}
              >
                Cancel edit
              </button>
            )}
            {ai.learning.cards.map(card => (
              <article key={card.id}>
                <h3>{card.question}</h3>
                {revealed.includes(card.id) && <pre>{card.answer}</pre>}
                <div className="learning-actions">
                  <button
                    onClick={() =>
                      setRevealed(
                        revealed.includes(card.id) ? revealed.filter(id => id !== card.id) : [...revealed, card.id]
                      )
                    }
                  >
                    Flip card
                  </button>
                  <button onClick={() => void send({ type: 'study-card', id: card.id, action: 'review' })}>
                    Reviewed ({card.reviews})
                  </button>
                  <button
                    onClick={() => {
                      setEditing(card.id);
                      setQuestion(card.question);
                      setAnswer(card.answer);
                    }}
                  >
                    Edit card
                  </button>
                  <button onClick={() => void send({ type: 'study-card', id: card.id, action: 'delete' })}>
                    Delete card
                  </button>
                </div>
              </article>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
