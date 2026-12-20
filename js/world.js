// The living world: the sky follows the real clock (dawn, day, dusk, night) and every city has the weather
// that is typical for that day of the year. Everything is computed on the phone, so it also works offline.
import { h, hash, dayKey } from './util.js';

// Sunrise and sunset in mainland Spain per month (local time, rounded).
const RISE = [8.6, 8.2, 7.6, 7.9, 7.3, 6.9, 7.1, 7.5, 8.0, 8.4, 7.9, 8.4];
const SET = [18.1, 18.7, 19.3, 20.9, 21.4, 21.8, 21.8, 21.3, 20.5, 19.6, 18.0, 17.9];
export function skyPhase(d = new Date()) {
  const t = d.getHours() + d.getMinutes() / 60, m = d.getMonth();
  if (t >= RISE[m] - 0.6 && t < RISE[m] + 0.9) return 'dawn';
  if (t >= RISE[m] + 0.9 && t < SET[m] - 0.9) return 'day';
  if (t >= SET[m] - 0.9 && t < SET[m] + 0.7) return 'dusk';
  return 'night';
}

// Typical climate: average daytime high (°C) and days with rain, per month.
const CLIMATE = {
  Madrid: { hi: [10, 12, 16, 18, 22, 28, 32, 31, 26, 19, 13, 10], rain: [6, 6, 5, 7, 6, 3, 1, 1, 3, 6, 7, 7], wind: 3 },
  Sevilla: { hi: [16, 18, 22, 23, 27, 32, 36, 36, 32, 26, 20, 17], rain: [6, 6, 5, 6, 4, 1, 0, 0, 2, 5, 6, 7], wind: 2 },
  Barcelona: { hi: [14, 15, 17, 19, 22, 26, 29, 29, 26, 22, 17, 14], rain: [5, 5, 5, 7, 7, 4, 3, 4, 6, 7, 6, 6], wind: 5 },
  Valencia: { hi: [17, 18, 20, 22, 25, 28, 31, 31, 29, 25, 20, 17], rain: [4, 4, 4, 5, 5, 3, 1, 2, 5, 5, 5, 5], wind: 4 },
  Granada: { hi: [12, 14, 18, 19, 24, 30, 34, 34, 29, 22, 16, 13], rain: [6, 6, 6, 7, 5, 2, 0, 1, 3, 5, 6, 7], wind: 2, snow: true },
};
// What the weather is like today in a city: the same all day, different tomorrow.
export function weather(city, d = new Date()) {
  const c = CLIMATE[city] || CLIMATE.Madrid, m = d.getMonth();
  const r = (salt) => (hash(dayKey(d) + city + salt) % 1000) / 1000;
  const hi = Math.round(c.hi[m] + (r('t') - 0.5) * 6);
  // the temperature right now: coolest just before sunrise, warmest around five
  const t = d.getHours() + d.getMinutes() / 60, lo = hi - (m >= 5 && m <= 8 ? 14 : 9);
  const now = Math.round(lo + (hi - lo) * Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 6) / 15)))));
  let type;
  if (r('rain') < c.rain[m] / 30) type = c.snow && m <= 1 && hi < 12 && r('s') < .35 ? 'snow' : r('storm') < .15 && m >= 4 && m <= 9 ? 'storm' : 'rain';
  else if (r('cloud') < 0.22 + c.rain[m] / 40) type = 'cloudy';
  else if (r('wind') < c.wind / 30) type = 'wind';
  else type = hi >= 33 ? 'hot' : 'sun';
  if (type === 'sun' && hi <= 11) type = 'cold';
  return { type, hi, now };
}
// Picture, Spanish sentence and what your neighbour says, per kind of weather.
export const WX = {
  sun: { pic: 'zon', es: 'Hoy hace sol.', nl: 'Vandaag schijnt de zon.', say: '¡Qué día más bonito! Vamos a tomar algo en una terraza.', sayNl: 'Wat een mooie dag! Laten we iets drinken op een terras.' },
  hot: { pic: 'w-heet', es: 'Hace mucho calor.', nl: 'Het is erg heet.', say: 'Con este calor, no salgo de casa hasta las ocho.', sayNl: 'Met deze hitte ga ik pas om acht uur de deur uit.' },
  cold: { pic: 'w-koud', es: 'Hace frío.', nl: 'Het is koud.', say: 'Hace un frío que pela. ¡Abrígate bien!', sayNl: 'Het is ijskoud. Kleed je goed aan!' },
  cloudy: { pic: 'w-bewolkt', es: 'Está nublado.', nl: 'Het is bewolkt.', say: 'Está un poco gris, pero no creo que llueva.', sayNl: 'Het is een beetje grijs, maar ik denk niet dat het gaat regenen.' },
  rain: { pic: 'regen', es: 'Está lloviendo.', nl: 'Het regent.', say: '¡Qué día más feo! No te olvides el paraguas.', sayNl: 'Wat een rotdag! Vergeet je paraplu niet.' },
  storm: { pic: 'onweer', es: 'Hay tormenta.', nl: 'Het onweert.', say: '¡Menuda tormenta! Mejor nos quedamos en casa.', sayNl: 'Wat een onweer! We kunnen beter thuisblijven.' },
  wind: { pic: 'wind', es: 'Hace viento.', nl: 'Het waait.', say: 'Hace tanto viento que se me ha volado la ropa del balcón.', sayNl: 'Het waait zo hard dat mijn was van het balkon is gewaaid.' },
  night: { pic: 'maan', es: 'Hace una noche despejada.', nl: 'Het is een heldere nacht.', say: '¡Qué noche más buena! ¿Damos un paseo?', sayNl: 'Wat een mooie avond! Zullen we een wandelingetje maken?' },
  snow: { pic: 'sneeuw', es: 'Está nevando.', nl: 'Het sneeuwt.', say: '¡Está nevando en la Sierra! Mañana subimos a esquiar.', sayNl: 'Het sneeuwt in de Sierra! Morgen gaan we skiën.' },
};

// Effects layer for a tiled band: stars at night, a sun glow, drifting clouds or rain.
export function skyFx(city, d = new Date()) {
  const ph = skyPhase(d), w = weather(city, d);
  const fx = h('div', { class: `sky-fx` });
  if (ph === 'night' && !['rain', 'storm', 'cloudy', 'snow'].includes(w.type)) {
    for (let i = 0; i < 26; i++) { const r = hash('star' + i) % 1000 / 1000, r2 = hash('sy' + i) % 1000 / 1000;
      fx.append(h('i', { class: 'star', style: { left: (r * 100).toFixed(1) + '%', top: (r2 * 55).toFixed(1) + '%', animationDelay: (i % 7) * .6 + 's' } })); }
    fx.append(h('i', { class: 'moon' }));
  }
  if ((ph === 'day' || ph === 'dawn') && (w.type === 'sun' || w.type === 'hot')) fx.append(h('i', { class: 'sunglow' }));
  if (['cloudy', 'rain', 'storm', 'wind', 'snow'].includes(w.type)) for (let i = 0; i < 3; i++) fx.append(h('i', { class: 'cloud c' + i }));
  if (w.type === 'rain' || w.type === 'storm') for (let i = 0; i < 40; i++) fx.append(h('i', { class: 'drop', style: { left: (hash('d' + i) % 100) + '%', animationDelay: (hash('dd' + i) % 100) / 100 + 's', animationDuration: .55 + (i % 5) * .08 + 's' } }));
  if (w.type === 'snow') for (let i = 0; i < 30; i++) fx.append(h('i', { class: 'flake', style: { left: (hash('f' + i) % 100) + '%', animationDelay: (hash('ff' + i) % 400) / 100 + 's' } }));
  if (w.type === 'storm') fx.append(h('i', { class: 'flash' }));
  return fx;
}
// Classes for a band: sky colour by time of day, greyer when the weather is bad.
export function skyClass(city, d = new Date()) {
  const ph = skyPhase(d), w = weather(city, d);
  return `sky sky-${ph}` + (['rain', 'storm', 'cloudy', 'snow'].includes(w.type) ? ' sky-grey' : '');
}
// The weather entry to show right now (a clear night is not 'sunny').
export const wxNow = (city, d = new Date()) => { const w = weather(city, d); return skyPhase(d) === 'night' && ['sun', 'hot', 'cold'].includes(w.type) ? 'night' : w.type; };
