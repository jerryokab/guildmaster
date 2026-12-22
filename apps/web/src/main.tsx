import { createRoot } from 'react-dom/client';
import { Foundation } from './foundation.js';
import { Game } from './game.js';
import './style.css';

const container = document.getElementById('root');
if (!container) throw new Error('Missing root');
createRoot(container).render(location.pathname === '/foundation' ? <Foundation /> : <Game />);
