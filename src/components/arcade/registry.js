// Every arcade game, loaded only when its cartridge is opened.
// Each game file: export default function Game({ active, onScore, onOver, onEgg, festive }) { ... }
//  - active: false when the arcade is off screen, the scores card is open or
//    a dialog covers it (pause!)
//  - onScore(n): the running score (the console shows the best so far)
//  - onOver(n): the final score of a finished run (goes on the high-score board)
//  - onEgg(id): passport stamps through the arcade
//  - festive: the festival id when this cartridge is in season (Dashain for the kites)
// fit: 'fill' games stretch to the console screen's height; 'content' games
// size their own canvas and the screen hugs them.
export const GAMES = [
  { id: 'memory-keeper', project: 'bio-memory', fit: 'fill', load: () => import('./games/MemoryKeeper.jsx') },
  { id: 'atc-tower', project: 'evtol-atc', fit: 'fill', load: () => import('./games/AtcTower.jsx') },
  { id: 'token-tetris', project: 'segmented-generation', fit: 'fill', load: () => import('./games/TokenTetris.jsx') },
  { id: 'hallucination-hunter', project: 'hallucination-mitigation', fit: 'fill', load: () => import('./games/HallucinationHunter.jsx') },
  { id: 'rover-run', project: 'autonomous-delivery', fit: 'content', load: () => import('./games/RoverRun.jsx') },
  { id: 'kite-fight', project: null, fit: 'content', load: () => import('./games/KiteFight.jsx') },
  { id: 'momo-catcher', project: null, fit: 'content', load: () => import('./games/MomoCatcher.jsx') },
  { id: 'bus-dash', project: 'smart-bus', fit: 'content', load: () => import('./games/BusDash.jsx') },
];
