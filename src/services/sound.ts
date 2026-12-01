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
    } catch { return false; }
  }

  toggle() { this.muted = !this.muted; this.applyVolume(); return this.muted; }
  private applyVolume() {
    if(this.context && this.master) this.master.gain.setTargetAtTime(this.muted || document.hidden ? 0 : .55,this.context.currentTime,.08);
  }
  visibilityChanged() { this.applyVolume(); }
  room(index:number) {
    if (this.context && this.drone) this.drone.frequency.setTargetAtTime([55,46.25,61.74][index] ?? 55,this.context.currentTime,.45);
  }
  cue(sound:'latch'|'loop'|'advance'|'tape'|'escape') {
    const ctx=this.context;
    if(!ctx || !this.master || !this.enabled || this.muted) return;
    const notes = sound==='escape' ? [220,277.18,329.63] : sound==='loop' ? [68,65] :
      sound==='advance' ? [132,198] : sound==='tape' ? [980,410] : [740,121];
    notes.forEach((freq,index)=>{
      const oscillator=ctx.createOscillator(), envelope=ctx.createGain();
      const start=ctx.currentTime+index*.12, length=sound==='latch'?.08:.55;
      oscillator.type=sound==='latch'?'triangle':'sine';
      oscillator.frequency.setValueAtTime(freq,start);
      oscillator.frequency.exponentialRampToValueAtTime(freq*(sound==='latch'?.38:.97),start+length);
      envelope.gain.setValueAtTime(.001,start);
      envelope.gain.exponentialRampToValueAtTime(.18,start+.015);
      envelope.gain.exponentialRampToValueAtTime(.001,start+length);
      oscillator.connect(envelope).connect(this.master!);
      oscillator.start(start);oscillator.stop(start+length+.02);
      oscillator.onended=()=>{oscillator.disconnect();envelope.disconnect();};
    });
  }
}
