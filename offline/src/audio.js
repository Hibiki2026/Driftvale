let audio = null;
export function sound(type) { try {
    if (!audio)
        audio = new AudioContext();
    if (audio.state === 'suspended')
        void audio.resume();
    let t = audio.currentTime, osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = type === 'craft' ? 'sine' : type === 'eat' ? 'triangle' : 'square';
    let f = { dig: 105, place: 175, hurt: 73, craft: 480, step: 85, eat: 230 }[type];
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.exponentialRampToValueAtTime(type === 'craft' ? 760 : f * .55, t + .09);
    gain.gain.setValueAtTime(.035, t);
    gain.gain.exponentialRampToValueAtTime(.001, t + .10);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + .11);
}
catch { } }
