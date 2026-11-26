// Web Audio Procedural Lo-Fi Ambient Engine for Nishank Gupta Portfolio
export class AudioEngine {
  constructor({ onStateChange } = {}) {
    this.onStateChange = onStateChange;
    this.isEnabled = false;
    this.context = null;
    this.bpm = 84;
    this.stepInterval = (60 / this.bpm) / 4; // 16th notes
    this.step = 0;
    this.timer = null;

    // Chords: MIDI Note Numbers
    this.chords = [
      { bass: 36, keys: [52, 55, 59, 62] }, // Cmaj9
      { bass: 45, keys: [55, 59, 60, 64] }, // Am9
      { bass: 38, keys: [53, 57, 60, 64] }, // Dm9
      { bass: 43, keys: [53, 57, 59, 64] }, // G13
    ];
    this.leadScale = [72, 74, 76, 79, 81, 84]; // C5, D5, E5, G5, A5, C6
  }

  midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  init() {
    if (this.context) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    this.context = new AudioContextClass();

    // Master Compressor
    this.compressor = this.context.createDynamicsCompressor();
    this.compressor.threshold.value = -18;
    this.compressor.ratio.value = 3;
    this.compressor.connect(this.context.destination);

    // Master Gain
    this.masterGain = this.context.createGain();
    this.masterGain.gain.value = 0;
    this.masterGain.connect(this.compressor);

    // Convolver Reverb with procedural impulse response
    this.reverb = this.context.createConvolver();
    this.reverb.buffer = this.createImpulseResponse(1.6);
    this.reverbGain = this.context.createGain();
    this.reverbGain.gain.value = 0.22;
    this.reverbGain.connect(this.reverb);
    this.reverb.connect(this.masterGain);

    // Warm Lowpass Filter (analog tape response)
    this.filter = this.context.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 5800;
    this.filter.Q.value = 0.6;
    this.filter.connect(this.masterGain);
    this.filter.connect(this.reverbGain);

    // Tape Hiss & Vinyl Crackle Loop
    this.startTapeHiss();
  }

  createImpulseResponse(duration) {
    const rate = this.context.sampleRate;
    const length = Math.round(rate * duration);
    const buffer = this.context.createBuffer(2, length, rate);
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < length; i++) {
        // Exponential decay noise
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.2);
      }
    }
    return buffer;
  }

  startTapeHiss() {
    const rate = this.context.sampleRate;
    const length = rate * 4; // 4s buffer
    const buffer = this.context.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      // Background hiss + random dust pops
      data[i] = Math.random() < 0.0004 
        ? (Math.random() * 2 - 1) * 0.7 
        : (Math.random() * 2 - 1) * 0.0035;
    }

    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const bp = this.context.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2400;
    bp.Q.value = 0.5;

    const hissGain = this.context.createGain();
    hissGain.gain.value = 0.12;

    source.connect(bp).connect(hissGain).connect(this.filter);
    source.start();
  }

  playNote(freq, duration, gainVal = 0.15, type = 'sine') {
    if (!this.context || !this.isEnabled) return;
    const now = this.context.currentTime;

    const osc = this.context.createOscillator();
    const noteGain = this.context.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    // Subtle detune for vintage analog chorus feel
    osc.detune.setValueAtTime((Math.random() - 0.5) * 8, now);

    // ADSR Envelope
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.exponentialRampToValueAtTime(gainVal, now + 0.04);
    noteGain.gain.exponentialRampToValueAtTime(gainVal * 0.4, now + duration * 0.5);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(noteGain);
    noteGain.connect(this.filter);

    osc.start(now);
    osc.stop(now + duration + 0.1);
  }

  // Mechanical cassette click when hovering or clicking a tape
  playClick() {
    if (!this.context || !this.isEnabled) return;
    const now = this.context.currentTime;

    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.035);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.04);
  }

  tick() {
    if (!this.isEnabled) return;
    const chordIndex = Math.floor((this.step / 16) % this.chords.length);
    const chord = this.chords[chordIndex];
    const beatInChord = this.step % 16;

    // Bass note on downbeats
    if (beatInChord === 0 || beatInChord === 10) {
      this.playNote(this.midiToFreq(chord.bass), 1.8, 0.22, 'triangle');
    }

    // Gentle chord arpeggiation / pads
    if (beatInChord === 0 || beatInChord === 4 || beatInChord === 8 || beatInChord === 12) {
      chord.keys.forEach((note, idx) => {
        const delay = idx * 0.05;
        setTimeout(() => {
          if (this.isEnabled) {
            this.playNote(this.midiToFreq(note), 2.2, 0.07, 'sine');
          }
        }, delay * 1000);
      });
    }

    // Occasional subtle melodic top note
    if (Math.random() < 0.35 && (beatInChord === 6 || beatInChord === 14)) {
      const leadNote = this.leadScale[Math.floor(Math.random() * this.leadScale.length)];
      this.playNote(this.midiToFreq(leadNote), 1.2, 0.09, 'sine');
    }

    this.step++;
  }

  toggle(forceState) {
    this.init();
    if (this.context.state === 'suspended') {
      this.context.resume();
    }

    this.isEnabled = forceState !== undefined ? forceState : !this.isEnabled;

    const now = this.context.currentTime;
    if (this.isEnabled) {
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0.85, now + 0.8);

      if (!this.timer) {
        this.timer = setInterval(() => this.tick(), this.stepInterval * 1000);
      }
    } else {
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.5);

      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    }

    if (this.onStateChange) {
      this.onStateChange(this.isEnabled);
    }
  }
}
