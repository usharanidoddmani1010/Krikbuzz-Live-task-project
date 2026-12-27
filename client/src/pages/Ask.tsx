import { type FormEvent, useRef, useState } from 'react';
import { Mic, MicOff, Sparkles } from 'lucide-react';
import { api, useLive } from '../live';

export default function Ask() {
  const { match, setError } = useLive();
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [voiceOn, setVoiceOn] = useState(false);
  const recognitionRef = useRef<any>(undefined);

  function toggleVoice() {
    const Speech = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Speech) { setError('Voice input is not supported in this browser. Text input remains available.'); return; }
    if (voiceOn) { recognitionRef.current?.stop(); setVoiceOn(false); return; }
    const recognition = new Speech();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.onresult = (event: any) => setQuestion(event.results[0][0].transcript);
    recognition.onerror = () => setError('Microphone permission or speech recognition is unavailable.');
    recognition.onend = () => setVoiceOn(false);
    recognitionRef.current = recognition;
    setVoiceOn(true);
    recognition.start();
  }

  async function ask(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setAnswer('');
    try {
      const response = await fetch(`${api}/api/matches/${match?._id || 'demo'}/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });
      const data = await response.json();
      const result = data.answer || data.error || 'No answer available.';
      setAnswer(result);
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(result));
      }
    } catch {
      setAnswer('Could not reach the match assistant.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="ask-panel">
      <div>
        <span className="feature-icon"><Sparkles size={17} /></span>
        <div className="eyebrow">MATCH KNOWLEDGE, ON DEMAND</div>
        <h3>Ask the match</h3>
        <p>Answers are grounded in persisted match data. Unsupported questions are refused. Voice input uses the browser SpeechRecognition API.</p>
      </div>
      <div className="ask-right">
        <form onSubmit={ask}>
          <input aria-label="Ask about the match" value={question} onChange={e => setQuestion(e.target.value)} placeholder="Try “Who is the top scorer?”" />
          <button type="button" className={`mic-button ${voiceOn ? 'active' : ''}`} onClick={toggleVoice} aria-label={voiceOn ? 'Stop voice input' : 'Start voice input'}>{voiceOn ? <MicOff size={16} /> : <Mic size={16} />}</button>
          <button className="primary-button" disabled={loading || !question.trim()}>{loading ? 'Thinking…' : 'Ask'}</button>
        </form>
        {answer && <div className="answer-box">{answer}</div>}
      </div>
    </section>
  );
}
