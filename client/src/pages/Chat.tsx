import { type FormEvent, useState } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { api, useLive } from '../live';

export default function Chat() {
  const { match, messages, user, token, offline } = useLive();
  const [chatText, setChatText] = useState('');
  const [chatError, setChatError] = useState('');
  const [local, setLocal] = useState(messages);

  async function sendChat(event: FormEvent) {
    event.preventDefault();
    setChatError('');
    if (!token || !match || !chatText.trim()) return;
    try {
      const response = await fetch(`${api}/api/matches/${match._id}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ text: chatText }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Message failed');
      setLocal(prev => prev.some(m => m.id === data.id) ? prev : [...prev.slice(-49), data]);
      setChatText('');
    } catch (e) {
      setChatError(e instanceof Error ? e.message : 'Message failed');
    }
  }

  const feed = [...messages, ...local.filter(item => !messages.some(m => m.id === item.id))];

  return (
    <section className="panel chat-full">
      <div className="panel-title"><div><span className="eyebrow">FAN ZONE</span><h3>Live chat</h3></div><MessageCircle size={17} color="#b8f35c" /></div>
      <p className="muted-text">5 messages per 10 seconds. Abuse is blocked (HTTP 422). Chat is independent of the simulator.</p>
      <div className="chat-list tall">{feed.length ? feed.map(message => (
        <div className="chat-message" key={message.id}><b>{message.name}</b><span>{message.text}</span><small>{message.createdAt ? new Date(message.createdAt).toLocaleTimeString() : ''}</small></div>
      )) : <p className="muted-text">No messages yet. Start the conversation.</p>}</div>
      <form className="chat-form" onSubmit={sendChat}>
        <input aria-label="Chat message" maxLength={500} value={chatText} onChange={e => setChatText(e.target.value)} placeholder={user ? 'Say something about the match…' : 'Log in to chat'} disabled={!user || offline} />
        <button className="secondary-button" aria-label="Send chat message" disabled={!user || !chatText.trim() || offline}><Send size={14} /></button>
      </form>
      {chatError && <div className="inline-message error-message">{chatError}</div>}
    </section>
  );
}
