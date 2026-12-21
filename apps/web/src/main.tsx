import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { HealthResponse } from '../../../packages/contracts/src/health.js';
import './style.css';

function Foundation() {
  const [message, setMessage] = useState('API not checked.');
  const [loading, setLoading] = useState(false);
  async function check() {
    setLoading(true);
    try {
      const response = await fetch('/api/health');
      if (!response.ok) throw new Error('Unhealthy response');
      const body: HealthResponse = await response.json();
      setMessage(body.status === 'ok' ? 'API connected.' : 'API unavailable.');
    } catch {
      setMessage('API unavailable. Start the local API and retry.');
    } finally { setLoading(false); }
  }
  return <main>
    <h1>Guildmaster</h1>
    <p>Foundation environment. No gameplay is enabled.</p>
    <button disabled={loading} onClick={() => void check()}>{loading ? 'Checking…' : 'Check API'}</button>
    <p role="status">{message}</p>
  </main>;
}
const container = document.getElementById('root');
if (!container) throw new Error('Missing root');
createRoot(container).render(<Foundation />);
