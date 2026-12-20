import '@fontsource/orbitron/500.css';
import '@fontsource/orbitron/700.css';
import '@fontsource/orbitron/900.css';
import '@fontsource-variable/outfit';
import './styles/base.css';
import './styles/start.css';
import './styles/hud.css';
import './styles/overlays.css';
import './styles/menus.css';
import './styles/builder.css';
import { Game } from './game/game.js';

function showFatal(message) {
  const el = document.getElementById('fatal-error');
  if (el) {
    el.textContent = message;
    el.classList.remove('hidden');
    return;
  }
  const div = document.createElement('div');
  div.className = 'fatal-error';
  div.textContent = message;
  document.body.appendChild(div);
}

function startGame() {
  try {
    const game = new Game();
    window.kosmoGame = game;
    game.boot();
  } catch (err) {
    console.error('[KOSMO KRACH] Start fehlgeschlagen:', err);
    showFatal('KOSMO KRACH konnte nicht gestartet werden. Dein Browser braucht WebGL 2 – bitte aktualisiere den Browser oder aktiviere die Hardwarebeschleunigung. Fehler: ' + (err?.message || err));
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startGame);
else startGame();
