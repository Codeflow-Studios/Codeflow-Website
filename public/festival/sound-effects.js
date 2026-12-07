const tau = 2 * Math.PI;
const rate = 24000;
const decay = (time, duration) => Math.exp(-Math.max(0, time) / duration);
const pulse = (time, duration) => time < 0 ? 0 : decay(time, duration) * Math.min(1, time * 480);
const bell = (time, center, width) => Math.exp(-(((time - center) / width) ** 2));

function effect(context, duration, seed, sample) {
  const buffer = context.createBuffer(1, Math.ceil(duration * rate), rate);
  const channel = buffer.getChannelData(0);
  let low = 0, middle = 0;
  for (let i = 0; i < channel.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    low += .027 * (noise - low);
    middle += .24 * (noise - middle);
    const time = i / rate;
    const tail = Math.min(1, (duration - time) * 80);
    channel[i] = Math.max(-1, Math.min(1, tail * sample(time, low, middle - low, noise - middle)));
  }
  return buffer;
}

export function prepareSoundEffects(context) {
  const make = (duration, seed, shape) => effect(context, duration, seed, shape);
  const footsteps = (wood, style) => Array.from({ length: 3 }, (_, variant) =>
    make(.235, 27 + variant + 13 * style, (t, low, grit, air) => {
      const heel = pulse(t, .027);
      const toe = pulse(t - .042 + .005 * variant, .047);
      const weight = .62 + style * .14;
      const body = Math.sin(tau * (wood ? 134 : 76) * t + .18 * variant) * heel;
      return weight * (body * (wood ? .23 : .12) + low * .94 * heel +
        grit * (.33 * heel + .31 * toe) + air * (wood ? .075 : .22) * toe);
    }));

  return {
    grass: Array.from({ length: 4 }, (_, style) => footsteps(false, style)),
    wood: Array.from({ length: 4 }, (_, style) => footsteps(true, style)),
    pour: make(1.43, 62, (t, low, grit, air) => {
      const flow = bell(t, .61, .46) * Math.min(1, t * 32);
      const bubbles = Math.sin(tau * (124 * t + 38 * t * t)) * (.3 + .7 * Math.sin(tau * 28 * t) ** 4);
      const glass = Math.sin(tau * 1720 * t) * pulse(t - .018, .055);
      return flow * (.60 * grit + .24 * air + .22 * low + .041 * bubbles) + .11 * glass;
    }),
    sip: make(.83, 87, (t, low, grit, air) => {
      const sip = bell(t, .27, .14) + .65 * bell(t, .59, .10);
      return sip * (.83 * low + .42 * grit + .09 * air) * (.55 + .45 * Math.sin(tau * 24 * t) ** 2);
    }),
    shot: make(.145, 128, (t, low, grit, air) =>
      pulse(t, .009) * (.70 * grit + .38 * air + .38 * Math.sin(tau * (157 * t - 360 * t * t))) +
      .26 * (grit + .25 * air) * pulse(t - .009, .030) + .22 * grit * pulse(t - .052, .010)),
    splat: make(.24, 619, (t, low, grit, air) =>
      pulse(t, .023) * (.69 * grit + .23 * air + .57 * low) +
      pulse(t - .027, .043) * (.66 * low + .27 * grit + .14 * Math.sin(tau * (242 * t - 323 * t * t)))),
    fall: make(.39, 231, (t, low, grit) =>
      pulse(t, .047) * (.38 * Math.sin(tau * (76 * t - 48 * t * t)) + 1.07 * low + .35 * grit) +
      pulse(t - .071, .065) * (.50 * low + .26 * grit)),
    retch: make(2, 34, (t, low, grit, air) => {
      const wave = bell(t, .34, .18) + .82 * bell(t, .94, .19) + .59 * bell(t, 1.46, .22);
      return wave * (.86 * low + .30 * grit + .11 * air + .063 * Math.sin(tau * (66 * t + 1.8 * Math.sin(6 * t))));
    }),
    cabin: make(.23, 452, (t, low, grit, air) =>
      pulse(t, .036) * (.36 * Math.sin(tau * (126 * t - 120 * t * t)) + low + .69 * grit + .16 * air)),
    horn: make(.45, 99, t => {
      const tail = Math.max(0, t - .23);
      const rise = Math.min(t, .08);
      const phase = tau * (385 * t + 3250 * rise * (t - rise / 2) - 515 * tail * tail);
      return bell(t, .19, .145) * (.18 * Math.sin(phase) + .07 * Math.sin(2 * phase));
    }),
  };
}
