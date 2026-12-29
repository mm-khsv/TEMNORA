import { FormEvent, useEffect, useRef, useState } from 'react';
import { Activity, ArrowUpRight, Bot, Check, CircleHelp, Clock3, LoaderCircle, MessageCircle, Refrigerator, Send, Snowflake, Sparkles, Thermometer } from 'lucide-react';

type DeviceTemps = { fridge: number; freezer: number };
type ApiResponse = { answer: string; request_id?: string; before_temperature?: DeviceTemps; after_temperature?: DeviceTemps; success?: boolean; error?: string };
type Message = { id: string; role: 'user' | 'assistant'; text: string; time: string; status?: 'success' | 'error' };
const API_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const STORAGE_KEY = 'frostline-chat-v1';
const formatTime = () => new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(new Date());
const newThread = () => `frostline-${crypto.randomUUID()}`;

function DeviceCard({ kind, value }: { kind: 'fridge' | 'freezer'; value: number | null }) {
  const fridge = kind === 'fridge';
  const Icon = fridge ? Refrigerator : Snowflake;
  return <article className={`device-card ${fridge ? 'device-card--fridge' : 'device-card--freezer'}`}>
    <div className="device-card__top"><span className="device-icon"><Icon size={17} strokeWidth={1.8} /></span><div className="device-card__heading"><span className="device-card__label">{fridge ? 'Refrigerator' : 'Freezer'}</span><span className="device-state"><span className="state-dot" /> Agent state</span></div></div>
    <div className="device-card__value">{value === null ? '—' : `${value}°`}<span>C</span></div>
    <div className="device-card__bottom"><span>Allowed range</span><strong>{fridge ? '0° to 7°C' : '−24° to −20°C'}</strong></div>
  </article>;
}

function App() {
  const [threadId, setThreadId] = useState(() => {
    const existing = localStorage.getItem('frostline-thread');
    if (existing) return existing;
    const created = newThread(); localStorage.setItem('frostline-thread', created); return created;
  });
  const [messages, setMessages] = useState<Message[]>(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as Message[]; } catch { return []; }
  });
  const [temps, setTemps] = useState<DeviceTemps | null>(() => {
    try { return JSON.parse(localStorage.getItem('frostline-temperatures') || 'null') as DeviceTemps | null; } catch { return null; }
  });
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [notice, setNotice] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-60))); }, [messages]);
  useEffect(() => {
    if (temps) localStorage.setItem('frostline-temperatures', JSON.stringify(temps));
    else localStorage.removeItem('frostline-temperatures');
  }, [temps]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, loading]);

  async function sendMessage(text: string) {
    const content = text.trim();
    if (!content || loading) return;
    const userMessage: Message = { id: crypto.randomUUID(), role: 'user', text: content, time: formatTime() };
    setMessages((old) => [...old, userMessage]); setDraft(''); setLoading(true); setNotice('');
    try {
      const response = await fetch(`${API_URL}/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: content, thread_id: threadId }) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.detail || `Request failed (${response.status})`);
      const data = payload as ApiResponse;
      setApiOnline(true);
      if (data.after_temperature) setTemps(data.after_temperature);
      setMessages((old) => [...old, { id: crypto.randomUUID(), role: 'assistant', text: data.answer || 'The agent returned an empty response.', time: formatTime(), status: data.success === false ? 'error' : 'success' }]);
      if (data.success === false && data.error) setNotice(data.error);
    } catch (error) {
      setApiOnline(false);
      const message = error instanceof Error ? error.message : 'Unable to reach the agent.';
      setMessages((old) => [...old, { id: crypto.randomUUID(), role: 'assistant', text: `I couldn't complete that request. ${message}`, time: formatTime(), status: 'error' }]);
    } finally { setLoading(false); inputRef.current?.focus(); }
  }

  function onSubmit(event: FormEvent) { event.preventDefault(); void sendMessage(draft); }
  function resetConversation() {
    if (loading) return;
    setMessages([]); localStorage.removeItem(STORAGE_KEY); localStorage.removeItem('frostline-temperatures'); setTemps(null); setNotice('');
    const id = newThread(); setThreadId(id); localStorage.setItem('frostline-thread', id);
  }

  return <main className="app-shell" id="home">
    <header className="topbar">
      <a className="brand" href="#home" aria-label="TEMNORA home"><img className="brand-logo" src="/images/temnora-logo-transparent.png" alt="TEMNORA" /></a>
      <div className="topbar-center"><span className="brand-divider"/><span>Intelligent Temperature Management</span></div>
      <div className="topbar-actions"><div className={`connection-pill ${apiOnline === true ? 'is-online' : apiOnline === false ? 'is-offline' : ''}`}><span className="state-dot"/>{apiOnline === true ? 'Connected' : apiOnline === false ? 'Offline' : 'Agent status'}</div><button className="icon-button" title="About TEMNORA" aria-label="About TEMNORA" onClick={() => setNotice('TEMNORA is an intelligent temperature management assistant for your simulated appliance state.') }><CircleHelp size={18}/></button></div>
    </header>

    <div className="workspace">
      <aside className="status-column" aria-label="Appliance overview">
        <div className="overview-heading"><div><span className="section-overline">YOUR SPACE</span><h1>Appliances</h1></div><span className="simulation-tag"><span className="state-dot"/> SIMULATED</span></div>
        <div className="device-stack"><DeviceCard kind="fridge" value={temps?.fridge ?? null}/><DeviceCard kind="freezer" value={temps?.freezer ?? null}/></div>
        <div className="range-note"><Thermometer size={16}/><p>Values show the agent’s saved state, not a live sensor reading. They appear after your first request.</p></div>
        <div className="capability-card"><div className="capability-title"><Sparkles size={16}/> ASK TEMNORA</div><div className="capability-row"><span className="capability-icon"><MessageCircle size={16}/></span><span><strong>Talk naturally</strong><small>Ask about appliance settings</small></span><ArrowUpRight size={15}/></div><div className="capability-row"><span className="capability-icon"><Thermometer size={16}/></span><span><strong>Change a temperature</strong><small>Stay within supported ranges</small></span><ArrowUpRight size={15}/></div><div className="capability-row"><span className="capability-icon"><Activity size={16}/></span><span><strong>Check the current state</strong><small>Review both saved values</small></span><ArrowUpRight size={15}/></div></div>
        <div className="overview-foot"><span className="overview-foot__icon"><Check size={14}/></span><span><strong>Simple, supported control</strong><small>Fridge 0–7°C · Freezer −24–−20°C</small></span></div>
      </aside>

      <section className="chat-panel" aria-label="Conversation with TEMNORA">
        <div className="chat-header"><div className="agent-identity"><div className="agent-avatar"><Bot size={19}/><span/></div><div><h2>TEMNORA assistant</h2><p><span className="state-dot"/> {loading ? 'Thinking through your request' : 'Ready when you are'}</p></div></div><div className="chat-header-actions"><span className="session-label"><span className="session-mark"/> PRIVATE SESSION</span><button className="text-button" onClick={resetConversation} disabled={loading}>New chat <ArrowUpRight size={14}/></button></div></div>
        <div className="chat-body" aria-live="polite" aria-relevant="additions text">
          {messages.length === 0 ? <div className="welcome-state"><div className="welcome-kicker"><span className="welcome-icon"><Snowflake size={23}/></span><span>YOUR TEMPERATURE ASSISTANT</span></div><h3>How can I help<br/>your home <em>feel right?</em></h3><p>Ask a question or make a change. Everyday language works.</p><div className="suggestion-heading">GET STARTED <span/></div><div className="suggestion-grid"><button onClick={() => void sendMessage('What are the current temperatures?')}><span className="suggestion-icon"><Thermometer size={17}/></span><span className="suggestion-copy"><strong>Check temperatures</strong><small>See both saved settings</small></span><ArrowUpRight size={15}/></button><button onClick={() => void sendMessage('Set fridge temperature to 3 degrees')}><span className="suggestion-icon"><Refrigerator size={17}/></span><span className="suggestion-copy"><strong>Cool the fridge</strong><small>Set it to 3°C</small></span><ArrowUpRight size={15}/></button><button onClick={() => void sendMessage('Set freezer temperature to -21 degrees')}><span className="suggestion-icon"><Snowflake size={17}/></span><span className="suggestion-copy"><strong>Adjust the freezer</strong><small>Set it to −21°C</small></span><ArrowUpRight size={15}/></button></div></div> : <div className="message-list">{messages.map((message) => <div className={`message-row message-row--${message.role}`} key={message.id}>{message.role === 'assistant' && <div className="message-avatar"><Bot size={15}/></div>}<div className="message-content"><div className={`message-bubble ${message.status === 'error' ? 'message-bubble--error' : ''}`}>{message.text}</div><div className="message-meta">{message.role === 'assistant' ? 'TEMNORA' : 'You'} · {message.time}{message.status === 'success' && message.role === 'assistant' ? <Check size={12}/> : null}</div></div></div>)}{loading && <div className="message-row message-row--assistant"><div className="message-avatar"><Bot size={15}/></div><div className="typing-bubble"><span/><span/><span/> <small>Working on your request</small></div></div>}<div ref={endRef}/></div>}
        </div>
        {notice && <div className="inline-notice" role="status"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss">×</button></div>}
        <div className="composer-wrap"><form className="composer" onSubmit={onSubmit}><input ref={inputRef} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Ask about a temperature…" aria-label="Message TEMNORA" disabled={loading}/><button type="submit" disabled={!draft.trim() || loading} aria-label="Send message">{loading ? <LoaderCircle className="spin" size={18}/> : <Send size={17}/>}</button></form><div className="composer-foot"><span><span className="composer-key">↵</span> to send</span><span>Responses can take a few seconds <Clock3 size={12}/></span></div></div>
      </section>
    </div>
    <footer className="footer"><span>TEMNORA <span>·</span> INTELLIGENT TEMPERATURE MANAGEMENT</span><span>Your temperature. Your comfort.</span></footer>
  </main>;
}

export default App;
