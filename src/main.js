import './ui/styles.css';
import { Game } from './core/Game.js';

const container = document.getElementById('game');
const uiRoot = document.getElementById('ui');
const loading = document.getElementById('loading');

const game = new Game(container, uiRoot);
window.__game = game;

const params = new URLSearchParams(window.location.search);
const lvlParam = params.get('level');
const buildParam = params.get('build');
if (lvlParam) {
  game.startLevel(lvlParam === 'endless' ? 'endless' : Number(lvlParam));
} else if (buildParam) {
  game.enterBuildMode(Number(buildParam));
}

if (loading) loading.remove();
