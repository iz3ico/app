// 曲の合成は時間がかかるので、画面を止めないように別の処理で行う。
import { SONGS } from './songs.js';
import { renderSong } from './synth.js';

self.onmessage = e => {
  const { id, sr } = e.data;
  const r = renderSong(SONGS.find(s => s.id === id), sr);
  self.postMessage({ id, sr, L: r.L, R: r.R, env: r.env, duration: r.duration }, [r.L.buffer, r.R.buffer, r.env.low.buffer, r.env.mid.buffer, r.env.high.buffer]);
};
