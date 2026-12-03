export type CueName = 'latch'|'loop'|'advance'|'tape'|'escape'|'film-touch'|'splice'|'projection-start'|'reveal';

interface CueSpec {
  notes: number[];
  type: OscillatorType;
  length: number;
  stagger: number;
  endRatio: number;
  /** Filtered noise burst (seconds) after the notes' first onset. */
  noise?: { delay: number; length: number; freq: number };
  /** Ramps the room drone to this frequency over `length` seconds. */
  droneTo?: number;
}

// Cues are feedback only; no clue is carried by sound alone.
export const CUES: Record<CueName, CueSpec> = {
  latch: { notes:[740,121], type:'triangle', length:.08, stagger:.12, endRatio:.38 },
  loop: { notes:[68,65], type:'sine', length:.55, stagger:.12, endRatio:.97 },
  advance: { notes:[132,198], type:'sine', length:.55, stagger:.12, endRatio:.97 },
  tape: { notes:[980,410], type:'sine', length:.55, stagger:.12, endRatio:.97 },
  escape: { notes:[220,277.18,329.63], type:'sine', length:.55, stagger:.12, endRatio:.97 },
  'film-touch': { notes:[2800], type:'sine', length:.06, stagger:0, endRatio:.9 },
  splice: { notes:[740], type:'square', length:.03, stagger:0, endRatio:.5, noise:{ delay:.03, length:.12, freq:1800 } },
  'projection-start': { notes:[61.74], type:'sine', length:.8, stagger:0, endRatio:1, droneTo:61.74 },
  reveal: { notes:[55,82.5,880], type:'sine', length:.9, stagger:0, endRatio:1 },
};

// Original procedural Foley. The first user gesture unlocks the audio device.
export class TheatreSound {
  private context?: AudioContext;
  private master?: GainNode;
  private drone?: OscillatorNode;
  private muted = false;
  private enabled = false;

  async enable() {
    try {
      if (!this.context) {
        const ctx = new AudioContext();
        this.context = ctx;
        const master = ctx.createGain();master.gain.value = 0;master.connect(ctx.destination);
        this.master = master;
        const bass = ctx.createOscillator();bass.frequency.value = 55;
        const level = ctx.createGain();level.gain.value = .095;bass.connect(level).connect(master);bass.start();
        this.drone = bass;
        const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
        const samples = buffer.getChannelData(0);
        let last = 0;
        for (let i = 0; i < samples.length; i++) {
          last = .96 * last + .04 * (Math.random() * 2 - 1);
          samples[i] = last * (.32 + .16 * Math.sin(2 * Math.PI * 18 * i / ctx.sampleRate));
        }
        const motor=ctx.createBufferSource();motor.buffer=buffer;motor.loop=true;
        motor.connect(master);motor.start();
      }
      this.enabled = true;
      await this.context.resume();
      this.applyVolume();
      return true;
    } catch { this.enabled = false; return false; }
  }

  toggle() { this.muted = !this.muted; this.applyVolume(); return this.muted; }
  private applyVolume() {
    if(this.context && this.master) this.master.gain.setTargetAtTime(this.muted || document.hidden ? 0 : .55,this.context.currentTime,.08);
  }
  /** Suspends the audio context while hidden and resumes it when visible again. */
  visibilityChanged() {
    this.applyVolume();
    const ctx = this.context;
    if (!ctx || !this.enabled) return;
    const op = document.hidden ? ctx.suspend() : ctx.resume();
    void Promise.resolve(op).catch(() => {});
  }
  room(index:number) {
    if (this.context && this.drone) this.drone.frequency.setTargetAtTime([55,46.25,61.74][index] ?? 55,this.context.currentTime,.45);
  }
  cue(sound:CueName) {
    const ctx=this.context;
    if(!ctx || !this.master || !this.enabled || this.muted) return;
    const spec=CUES[sound];
    const now=ctx.currentTime;
    if(spec.droneTo && this.drone) {
      this.drone.frequency.cancelScheduledValues(now);
      this.drone.frequency.setValueAtTime(this.drone.frequency.value,now);
      this.drone.frequency.linearRampToValueAtTime(spec.droneTo,now+spec.length);
    }
    if(spec.noise) this.noise(ctx,now+spec.noise.delay,spec.noise.length,spec.noise.freq);
    const {length}=spec;
    spec.notes.forEach((freq,index)=>{
      const oscillator=ctx.createOscillator(), envelope=ctx.createGain();
      const start=now+index*spec.stagger;
      oscillator.type=spec.type;
      oscillator.frequency.setValueAtTime(freq,start);
      oscillator.frequency.exponentialRampToValueAtTime(freq*spec.endRatio,start+length);
      envelope.gain.setValueAtTime(.001,start);
      envelope.gain.exponentialRampToValueAtTime(.18,start+.015);
      envelope.gain.exponentialRampToValueAtTime(.001,start+length);
      oscillator.connect(envelope).connect(this.master!);
      oscillator.start(start);oscillator.stop(start+length+.02);
      oscillator.onended=()=>{oscillator.disconnect();envelope.disconnect();};
    });
  }
  private noise(ctx:AudioContext,start:number,length:number,freq:number) {
    const buffer=ctx.createBuffer(1,Math.max(1,Math.floor(ctx.sampleRate*length)),ctx.sampleRate);
    const data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++) data[i]=(Math.random()*2-1)*(1-i/data.length);
    const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), envelope=ctx.createGain();
    source.buffer=buffer;filter.type='bandpass';filter.frequency.value=freq;envelope.gain.value=.25;
    source.connect(filter).connect(envelope).connect(this.master!);
    source.start(start);
    source.onended=()=>{source.disconnect();filter.disconnect();envelope.disconnect();};
  }
}
