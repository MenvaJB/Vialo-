// Checks every recorded clip: transcribes it with Whisper (runs locally) and compares with the text it should say.
//   node qc.mjs LIST.json AUDIODIR OUT.jsonl [part parts]
// Lines: [key, text, heard, score 0..1]. Low scores are listened to and re-recorded.
// Needs: npm i @huggingface/transformers sts-whisper-tiny   (weights ship inside the npm package)
globalThis.window = {}; globalThis.localStorage = { getItem() { return null; } };
const fs = (await import('fs')).default, { execFileSync } = await import('child_process');
const { env, pipeline } = await import('@huggingface/transformers');
const { judge } = await import('../../js/asr.js');
env.localModelPath = new URL('./node_modules/sts-whisper-tiny/models/', import.meta.url).pathname; env.allowRemoteModels = false;
const asr = await pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', { dtype: 'q8' });
const [list, dir, out, part = 0, parts = 1] = process.argv.slice(2);
const L = JSON.parse(fs.readFileSync(list)).filter((_, i) => i % +parts === +part);
const done = new Set(fs.existsSync(out) ? fs.readFileSync(out, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)[0]) : []);
for (const [k, t] of L) {
  if (done.has(k)) continue;
  const p = `${dir}/${k.slice(0, 2)}/${k}.m4a`;
  let text = '', ratio = 0;
  try {
    // 0.4 s of silence around the clip helps Whisper with very short words
    const b = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', p, '-af', 'adelay=400,apad=pad_dur=0.4', '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'], { maxBuffer: 1 << 26 });
    const pcm = new Float32Array(b.buffer, b.byteOffset, b.length >> 2).slice();
    const r = await asr(pcm, { language: 'spanish', task: 'transcribe' });
    text = r.text.trim(); ratio = judge([t], [text]).ratio;
  } catch (e) { text = 'ERR ' + e.message.slice(0, 60); }
  fs.appendFileSync(out, JSON.stringify([k, t, text, Math.round(ratio * 100) / 100]) + '\n');
}
console.log('DONE', part);
