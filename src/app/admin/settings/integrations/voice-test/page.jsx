'use client';

import * as React from 'react';
import Link from 'next/link';
import { ConversationProvider, useConversation } from '@elevenlabs/react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Loader2,
  Mic,
  MicOff,
  Play,
  RotateCw,
  Send,
  Volume2,
  XCircle,
} from 'lucide-react';
import api from '../../../../../../lib/api';
import { describeVoiceDisconnect, describeVoiceError, nexusError, nexusPayload } from '../../../../../../lib/nexus-payload';

/*
 * QB Nexus / ElevenLabs test page.
 * Runs each step of the voice pipeline on its own so an admin can see which part works:
 * integration enabled → API key (voice list) → Speech Engine (session token) → speech output,
 * plus a text chat with QB Nexus and a live voice session.
 */

const CHECKS = [
  { id: 'settings', label: 'Integration enabled', hint: 'ElevenLabs is saved and switched on in Integrations, with an API key and Speech Engine ID.' },
  { id: 'voices', label: 'API key works', hint: 'The backend can list voices from ElevenLabs with the saved API key.' },
  { id: 'token', label: 'Speech Engine ID works', hint: 'ElevenLabs issues a voice session token for the saved Speech Engine ID. This also starts the callback server on the configured port.' },
  { id: 'speak', label: 'Speech output works', hint: 'ElevenLabs turns a sample sentence into audio with the selected voice.' },
];

function StatusIcon({ state }) {
  if (state === 'running') return <Loader2 className="size-5 animate-spin text-muted-foreground" />;
  if (state === 'ok') return <CheckCircle2 className="size-5 text-emerald-600" />;
  if (state === 'fail') return <XCircle className="size-5 text-red-600" />;
  return <Circle className="size-5 text-muted-foreground/50" />;
}

function playAudio(src) {
  return new Promise((resolve, reject) => {
    const audio = new Audio(src);
    audio.onended = resolve;
    audio.onerror = () => reject(new Error('The browser could not play the audio.'));
    audio.play().catch(reject);
  });
}

export default function VoiceTestPage() {
  return (
    <ConversationProvider>
      <VoiceTestInner />
    </ConversationProvider>
  );
}

function VoiceTestInner() {
  const [results, setResults] = React.useState({});
  const [running, setRunning] = React.useState(false);
  const [voices, setVoices] = React.useState([]);
  const [voiceId, setVoiceId] = React.useState('');

  const setResult = (id, value) => setResults((prev) => ({ ...prev, [id]: value }));

  async function runChecks() {
    if (running) return;
    setRunning(true);
    setResults({});
    let selectedVoice = voiceId;
    try {
      // 1. Settings
      setResult('settings', { state: 'running' });
      let enabled = false;
      try {
        const settings = nexusPayload(await api.get('/admin/ai/nexus/voice/settings'));
        enabled = Boolean(settings.enabled);
        if (!selectedVoice && settings.voiceId) selectedVoice = settings.voiceId;
        setResult('settings', enabled
          ? { state: 'ok', message: 'ElevenLabs is configured and enabled.' }
          : { state: 'fail', message: 'Not configured or not enabled. In Integrations → ElevenLabs, save the API key and Speech Engine ID, then switch it on.' });
      } catch (error) {
        setResult('settings', { state: 'fail', message: nexusError(error) });
      }

      // 2. Voices (API key)
      setResult('voices', { state: 'running' });
      try {
        const data = nexusPayload(await api.get('/admin/ai/nexus/voice/voices'));
        const list = Array.isArray(data.voices) ? data.voices : [];
        setVoices(list);
        if (!selectedVoice && data.voiceId) selectedVoice = data.voiceId;
        if (!selectedVoice && list[0]) selectedVoice = list[0].id;
        if (selectedVoice) setVoiceId(selectedVoice);
        setResult('voices', list.length
          ? { state: 'ok', message: `${list.length} voice${list.length === 1 ? '' : 's'} available.` }
          : { state: 'fail', message: enabled ? 'ElevenLabs returned no voices for this API key.' : 'Skipped: the integration is not enabled.' });
      } catch (error) {
        setResult('voices', { state: 'fail', message: nexusError(error) });
      }

      // 3. Session token (Speech Engine ID)
      setResult('token', { state: 'running' });
      try {
        const data = nexusPayload(await api.post('/admin/ai/nexus/voice/token', {}));
        setResult('token', data.token
          ? { state: 'ok', message: 'Voice session token received.' }
          : { state: 'fail', message: 'No token was returned.' });
      } catch (error) {
        setResult('token', { state: 'fail', message: nexusError(error) });
      }

      // 4. Speech output
      setResult('speak', { state: 'running' });
      if (!selectedVoice) {
        setResult('speak', { state: 'fail', message: 'No voice to test. Set ELEVENLABS_VOICE_ID or fix the voice list first.' });
      } else {
        try {
          const data = nexusPayload(await api.post('/admin/ai/nexus/voice/test', { voiceId: selectedVoice, text: 'Hello, this is the QB Nexus voice test.' }));
          if (!data.audio) throw new Error('ElevenLabs did not return audio.');
          setResult('speak', { state: 'ok', message: 'Audio generated. Playing it now.' });
          playAudio(data.audio).catch((error) => setResult('speak', { state: 'ok', message: `Audio generated, but ${error.message}` }));
        } catch (error) {
          setResult('speak', { state: 'fail', message: nexusError(error) });
        }
      }
    } finally {
      setRunning(false);
    }
  }

  React.useEffect(() => {
    runChecks();
    // Run once on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="QB Nexus voice test"
        description="Check each part of the ElevenLabs voice setup and try QB Nexus chat and voice from here."
        actions={
          <Link href="/admin/settings/integrations">
            <Button variant="outline" size="sm"><ArrowLeft /> Integrations</Button>
          </Link>
        }
      />

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle>Setup checks</CardTitle>
            <CardDescription>Each step must pass, top to bottom, for voice to work.</CardDescription>
          </div>
          <Button size="sm" onClick={runChecks} disabled={running}>
            {running ? <Loader2 className="animate-spin" /> : <RotateCw />} Run checks again
          </Button>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {CHECKS.map((check) => {
              const result = results[check.id] || {};
              return (
                <li key={check.id} className="flex gap-3 py-3">
                  <StatusIcon state={result.state} />
                  <div className="min-w-0">
                    <p className="font-medium">{check.label}</p>
                    <p className="text-sm text-muted-foreground">{check.hint}</p>
                    {result.message && (
                      <p className={`mt-1 text-sm ${result.state === 'fail' ? 'text-red-600' : 'text-emerald-700'}`}>{result.message}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {voices.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <label htmlFor="voice-select" className="text-sm font-medium">Voice for tests</label>
              <select
                id="voice-select"
                className="h-8 rounded-lg border border-border bg-background px-2 text-sm"
                value={voiceId}
                onChange={(e) => setVoiceId(e.target.value)}
              >
                {voices.map((voice) => <option key={voice.id} value={voice.id}>{voice.name}</option>)}
              </select>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChatTest voiceId={voiceId} />
        <LiveVoiceTest />
      </div>
    </div>
  );
}

function ChatTest({ voiceId }) {
  const [messages, setMessages] = React.useState([]);
  const [text, setText] = React.useState('');
  const [sending, setSending] = React.useState(false);
  const [speak, setSpeak] = React.useState(true);
  const [voiceNote, setVoiceNote] = React.useState('');
  const listRef = React.useRef(null);

  React.useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages]);

  async function send(event) {
    event?.preventDefault();
    const message = text.trim();
    if (!message || sending) return;
    setText('');
    setVoiceNote('');
    const history = messages.slice(-12).map((m) => ({ role: m.role, content: m.text.slice(0, 1600) }));
    setMessages((prev) => [...prev, { role: 'user', text: message }]);
    setSending(true);
    try {
      const data = nexusPayload(await api.post('/admin/ai/nexus/chat', { message, history }));
      const answer = data.answer || 'No answer was returned.';
      setMessages((prev) => [...prev, { role: 'assistant', text: answer, provider: data.provider }]);
      if (speak) {
        try {
          const audio = nexusPayload(await api.post('/admin/ai/nexus/voice/speak', { text: answer, voiceId: voiceId || undefined }));
          if (audio.success && audio.audio) await playAudio(audio.audio);
          else setVoiceNote(audio.message || 'ElevenLabs did not return audio.');
        } catch (error) {
          setVoiceNote(nexusError(error, 'ElevenLabs could not speak the reply.'));
        }
      }
    } catch (error) {
      setMessages((prev) => [...prev, { role: 'assistant', text: nexusError(error, 'QB Nexus could not answer.'), error: true }]);
    } finally {
      setSending(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Text chat</CardTitle>
        <CardDescription>Ask QB Nexus a question. Replies can be read aloud with ElevenLabs.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div ref={listRef} className="h-72 space-y-2 overflow-y-auto rounded-lg border bg-muted/30 p-3">
          {messages.length === 0 && <p className="text-sm text-muted-foreground">Try “Today’s attendance summary”.</p>}
          {messages.map((m, i) => (
            <div key={i} className={m.role === 'user' ? 'text-right' : ''}>
              <span
                className={`inline-block max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-left text-sm ${
                  m.role === 'user' ? 'bg-primary text-primary-foreground' : m.error ? 'bg-red-50 text-red-700' : 'bg-background border'
                }`}
              >
                {m.text}
              </span>
              {m.provider && <p className="mt-0.5 text-xs text-muted-foreground">via {m.provider}</p>}
            </div>
          ))}
          {sending && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
        </div>
        {voiceNote && <p className="text-sm text-red-600">Voice: {voiceNote}</p>}
        <form onSubmit={send} className="flex gap-2">
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask QB Nexus…" disabled={sending} />
          <Button type="submit" disabled={sending || !text.trim()}><Send /> Send</Button>
        </form>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={speak} onChange={(e) => setSpeak(e.target.checked)} />
          <Volume2 className="size-4" /> Read replies aloud
        </label>
      </CardContent>
    </Card>
  );
}

function LiveVoiceTest() {
  const [state, setState] = React.useState('idle'); // idle | starting | live | error
  const [error, setError] = React.useState('');
  const [log, setLog] = React.useState([]);
  const bindingRef = React.useRef('');
  const addLog = (who, text) => setLog((prev) => [...prev.slice(-30), { who, text }]);

  const conversation = useConversation({
    onConnect: async (conversationId) => {
      try {
        await api.post('/admin/ai/nexus/voice/bind', { conversationId, bindingId: bindingRef.current });
        bindingRef.current = '';
        setState('live');
        setError('');
      } catch (err) {
        bindingRef.current = '';
        setState('error');
        setError(nexusError(err, 'Could not link the voice session to your account.'));
        conversation.endSession();
      }
    },
    onExternalAgentConnected: () => addLog('System', 'QB Suite voice server connected to ElevenLabs.'),
    onExternalAgentDisconnected: () => addLog('System', 'QB Suite voice server disconnected from ElevenLabs.'),
    onDisconnect: (details) => {
      const reason = describeVoiceDisconnect(details);
      if (reason) addLog('System', reason);
      setState((prev) => (prev === 'error' || details?.reason === 'error' ? 'error' : 'idle'));
    },
    onError: (err, context) => {
      setState('error');
      const text = describeVoiceError(err, context, 'The voice session failed.');
      setError(text);
      addLog('Error', text);
      console.warn('[QB_NEXUS_VOICE_ERROR]', err, context);
    },
    onMessage: (event) => {
      const source = event?.source || event?.role;
      const content = String(event?.message || event?.text || event?.content || '').trim();
      if (!content) return;
      addLog(source === 'user' ? 'You' : 'QB Nexus', content);
    },
  });

  async function start() {
    if (state === 'starting' || state === 'live') return;
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
      setState('error');
      setError('This browser does not support live voice. Use a current Chrome, Edge or Safari over HTTPS.');
      return;
    }
    setState('starting');
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      const data = nexusPayload(await api.post('/admin/ai/nexus/voice/token', {}));
      if (!data.token || !data.bindingId) throw new Error('No voice session token was returned.');
      bindingRef.current = data.bindingId;
      setLog([]);
      addLog('System', 'Token received. Connecting to ElevenLabs…');
      // No overrides: a Speech Engine ends the call with a server error for overrides it has not enabled.
      await conversation.startSession({
        conversationToken: data.token,
        connectionType: 'webrtc',
      });
    } catch (err) {
      bindingRef.current = '';
      setState('error');
      setError(err?.name === 'NotAllowedError' ? 'Microphone permission was denied.' : nexusError(err, 'Could not start the voice session.'));
    }
  }

  function stop() {
    conversation.endSession();
    setState('idle');
  }

  const live = state === 'live';
  return (
    <Card>
      <CardHeader>
        <CardTitle>Live voice</CardTitle>
        <CardDescription>
          Talk to QB Nexus through ElevenLabs. This tests the full path, including the callback server on the backend.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-3">
          {live ? (
            <Button variant="outline" onClick={stop}><MicOff /> End voice</Button>
          ) : (
            <Button onClick={start} disabled={state === 'starting'}>
              {state === 'starting' ? <Loader2 className="animate-spin" /> : <Mic />} Start voice
            </Button>
          )}
          <span className="text-sm text-muted-foreground">
            {state === 'idle' && 'Not connected'}
            {state === 'starting' && 'Connecting…'}
            {live && (conversation.isSpeaking ? 'QB Nexus is speaking' : 'Listening, say something')}
            {state === 'error' && 'Failed'}
          </span>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="h-56 space-y-1 overflow-y-auto rounded-lg border bg-muted/30 p-3 text-sm">
          {log.length === 0 && (
            <p className="text-muted-foreground">
              Connection steps, what you say and QB Nexus’s replies appear here. If you never see “QB Suite voice server connected”, ElevenLabs can’t reach the backend’s wss:// callback URL on port 3101.
            </p>
          )}
          {log.map((line, i) => (
            <p key={i}><span className="font-medium">{line.who}:</span> {line.text}</p>
          ))}
        </div>
        <p className="flex items-center gap-1 text-xs text-muted-foreground"><Play className="size-3" /> Needs HTTPS and microphone permission.</p>
      </CardContent>
    </Card>
  );
}
