import './ui/styles.css';
import { Platform } from './core/Platform.js';
import { Game } from './core/Game.js';

const container = document.getElementById('game');
const uiRoot = document.getElementById('ui');
const loading = document.getElementById('loading');

const updateTouchClass = () => {
  const isTouchOnly = navigator.maxTouchPoints > 0 && !window.matchMedia('(pointer: fine)').matches;
  document.body.classList.toggle('touch-device', isTouchOnly);
};
updateTouchClass();
window.matchMedia('(pointer: fine)').addEventListener?.('change', updateTouchClass);

async function boot() {
  const platform = new Platform();
  platform.loadingStart();
  try {
    await platform.init();
  } catch {
    // Proceed in standalone fallback mode if SDK initialization fails
  }
  new Game(container, uiRoot, platform);
  platform.loadingStop();
  if (loading) loading.remove();
}

boot();
