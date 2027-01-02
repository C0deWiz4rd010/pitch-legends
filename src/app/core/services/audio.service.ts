import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { PersistentStore } from '../storage/persistent-store';
import { GameStateService } from './game-state.service';
import { defaultSettings } from '../../models/game.model';
import { FootballContact, MatchEvent } from '../../models/match.model';
import { BodyKind, eventImpact } from '../football/impact';
import { CrowdLevel } from './crowd-level';

type Channel = 'musicVolume' | 'sfxVolume' | 'crowdVolume';
const VOLUME_KEY = 'pitch-legends:audio-volumes:v1';

/**
 * Bodies meeting bodies, and bodies meeting turf. Every thud is a falling low tone (the weight) under a short burst of muffled noise
 * (shirt, shin pads, grass): a tackle is short and dry, a slide tears along the ground, a shoulder is dull, a fall deep and long.
 */
const THUDS: Record<BodyKind|'block'|'landing', {from:number; to:number; length:number; volume:number; noise:number; cutoff:number; rustle:number}> = {
  tackle:   {from:135,to:48,length:.10,volume:.20,noise:.06,cutoff:1300,rustle:.42},
  slide:    {from:105,to:42,length:.14,volume:.22,noise:.30,cutoff:2000,rustle:.42},
  shoulder: {from:98,to:38,length:.14,volume:.26,noise:.07,cutoff:700,rustle:.42},
  fall:     {from:84,to:30,length:.20,volume:.28,noise:.12,cutoff:800,rustle:.46},
  landing:  {from:72,to:28,length:.17,volume:.20,noise:.20,cutoff:1000,rustle:.32},
  block:    {from:150,to:55,length:.09,volume:.20,noise:.05,cutoff:1700,rustle:.42},
};

/** Original, locally synthesized football audio with independent mixer channels. */
@Injectable({ providedIn: 'root' })
export class AudioService {
  private readonly gs=inject(GameStateService);
  private readonly standalone=signal(defaultSettings());
  private readonly store=inject(PersistentStore);
  /** Volumes live in the preferences, not in the career: dragging a slider no longer copies the whole game state. */
  private readonly volumes=signal<Partial<Record<Channel,number>>>(this.loadVolumes());
  readonly settings=computed(()=>({...(this.gs.game()?.settings ?? this.standalone()), ...this.volumes()}));
  private context:AudioContext|null=null;
  private musicTimer:ReturnType<typeof setInterval>|null=null;
  private musicStep=0;
  private crowd: {source:AudioBufferSourceNode; filter:BiquadFilterNode; gain:GainNode}|null=null;
  private readonly crowdLevel=new CrowdLevel();
  private lastContactTick=-1;
  private noiseBuffer:AudioBuffer|null=null;
  private chantTimer:ReturnType<typeof setInterval>|null=null;
  private chantStep=0;

  constructor() { effect(()=>{this.settings();this.updateCrowdGain();}); }
  setVolume(channel:Channel, value:number):void {
    const level=Number.isFinite(value)?Math.max(0,Math.min(1,value)):0;
    this.volumes.update(volumes=>({...volumes,[channel]:level}));
    void this.store.set(VOLUME_KEY,JSON.stringify(this.volumes()));
    this.updateCrowdGain();
  }
  private loadVolumes():Partial<Record<Channel,number>> {
    try {
      const parsed=JSON.parse(this.store.get(VOLUME_KEY) ?? '{}') as Record<string,unknown>;
      const result:Partial<Record<Channel,number>>={};
      for(const channel of ['musicVolume','sfxVolume','crowdVolume'] as const) {
        const value=parsed[channel];
        if(typeof value==='number' && Number.isFinite(value)) result[channel]=Math.max(0,Math.min(1,value));
      }
      return result;
    } catch { return {}; }
  }
  toggleSound():void {
    if(this.gs.game()) this.gs.patchSettings(settings=>{settings.soundEnabled=!settings.soundEnabled;});
    else this.standalone.update(settings=>({...settings,soundEnabled:!settings.soundEnabled}));
    this.updateCrowdGain();
  }
  click():void { this.tone(320,.035,'sine',.12,460); }
  whistle(duration=.22,delay=0):void { this.tone(2200,duration,'sine',.10,2700,'sfxVolume',delay); this.tone(2450,duration*.86,'sine',.035,2300,'sfxVolume',delay); }
  /** Two short blasts: offside. */
  doubleWhistle():void { this.whistle(.11); this.whistle(.11,.17); }
  /** Three blasts, the last one long: full time. */
  finalWhistle():void { this.whistle(.2); this.whistle(.2,.3); this.whistle(.62,.6); }
  /** A rising, then falling crowd gasp for near misses, saves and the woodwork. */
  crowdGasp(size=1):void {
    this.crowdSwell(.6*size,.9,420,'crowdVolume');
    this.swell(.55+.35*size,.8);
  }
  /**
   * The ball went just past: a long groan that starts high and sinks. `closeness` 0 to 1 is how near it was. The home crowd suffers
   * with its own side; when the visitors miss, it is a shorter breath of relief.
   */
  crowdGroan(closeness:number,own=true):void {
    const size=(.45+.55*Math.max(0,Math.min(1,closeness)))*(own?1:.6), length=own?1.1+.6*closeness:.8;
    this.swell(.5+.35*size,own?.9:.5);
    this.crowdSwell(.34*size,length,330,'crowdVolume');
    this.voices(.5*size,length);
  }
  /** Low, rough jeers after a foul or card against the home side. */
  crowdJeer():void { this.crowdSwell(.35,1.1,260,'crowdVolume'); }
  /** `strength` (1/3, 2/3, 1) is how hard the ball went in: the net whispers or cracks, the crowd roars either way. */
  goal(strength=2/3):void {
    this.swell(1,2.6);
    this.noise(.35,.25,700);
    // The ball rippling the net, then the roar.
    this.noise(.12+strength*.15,.04+strength*.18,1700+strength*1350);
    this.crowdSwell(.9,1.8,700,'crowdVolume');
    [392,523,659].forEach((frequency,index)=>this.tone(frequency,.3,'triangle',.075,frequency,'sfxVolume',index*.09));
  }
  /** A short rising sparkle when a signature ability wakes up. */
  signature():void {
    [659,880,1175].forEach((frequency,index)=>this.tone(frequency,.16,'triangle',.05,frequency*1.01,'sfxVolume',index*.05));
  }
  /** A longer, fuller rise for the Mythic ultimate. */
  ultimate():void {
    [392,523,659,784,1047].forEach((frequency,index)=>this.tone(frequency,.22,'triangle',.07,frequency*1.02,'sfxVolume',index*.06));
    this.noise(.3,.12,2200);
  }
  /** A hit between bodies. `strength` (1/3, 2/3, 1) makes it deeper and longer, `near` (0 to 1) is how close to the play it happened. */
  thud(kind:keyof typeof THUDS,strength:number,pan=0,near=1):void {
    const {from,to,length,volume,noise,cutoff,rustle}=THUDS[kind], force=(.35+strength*.65)*near;
    this.tone(from*(1.12-strength*.18),length*(.75+strength*.45),'sine',volume*force,to,'sfxVolume',0,pan);
    this.noise(noise*(.8+strength*.4),rustle*force,cutoff*(.75+strength*.4),pan);
  }
  error():void {this.tone(150,.16,'sawtooth',.10,90);}
  /** `pan` places the sound on the pitch as the broadcast camera sees it: -1 far left, 1 far right. */
  contact(contact:FootballContact, speed:number, pan=0):void {
    if(contact.tick<=this.lastContactTick) return;
    this.lastContactTick=contact.tick;
    if(contact.dribble) { this.tone(170,.03,'sine',.035,90,'sfxVolume',0,pan); return; }
    const strength=Math.min(1,Math.max(.1,speed/30));
    // Shots get a deeper, heavier strike than passes.
    if(contact.kind==='foot' && speed>22) this.tone(80,.09,'sine',.12+strength*.12,40,'sfxVolume',0,pan);
    this.tone(contact.kind==='head'?115:contact.kind==='hand'?90:150,.045+strength*.055,'sine',.10+strength*.18,45,'sfxVolume',0,pan);
    this.noise(.035+strength*.04,.04+strength*.08,contact.kind==='hand'?1300:600,pan);
  }
  resetContacts():void {this.lastContactTick=-1;}
  /** A graze rings short and thin, a full hit loud and long with the frame shaking after it. */
  post(strength=2/3):void {
    this.tone(740,.1+strength*.18,'triangle',.06+strength*.15,710);this.tone(1170,.06+strength*.14,'sine',.02+strength*.038,1100);
    if(strength>.9) this.tone(96,.28,'sine',.12,70);
  }
  /** Gloves on the ball: a soft take or a heavy slap. */
  private save(strength=2/3):void {
    this.noise(.06+strength*.09,.04+strength*.12,900+strength*450);
    if(strength>.5) this.tone(120,.05+strength*.05,'sine',.03+strength*.1,55);
  }
  /** `strength` is the force of the hit behind the event, when there is one. */
  matchEvent(event:MatchEvent,strength?:number):void {
    if(event.type==='goal') this.goal(strength);
    else if(event.messageKey==='match.signature') this.signature();
    else if(event.messageKey==='match.ultimate') this.ultimate();
    else if(event.messageKey==='match.offside') this.doubleWhistle();
    else if(event.type==='foul'||event.type==='yellow'||event.type==='red') {
      this.whistle();
      if(event.side==='away' || event.type==='red') this.crowdJeer();
    }
    else if(event.type==='kickoff') this.whistle(.35);
    else if(event.type==='halftime') this.whistle(.7);
    else if(event.type==='fulltime') this.finalWhistle();
    else if(event.type==='save') {this.save(strength);this.crowdGasp(.4+.6*(strength??2/3));}
    else if(event.messageKey==='match.post') {this.post(strength);this.crowdGasp(.7+.45*(strength??2/3));}
    else if(eventImpact(event)==='block') this.thud('block',strength??2/3);
    else if(event.type==='shot' && Number(event.params?.['xG'] ?? 0)>.22) this.swell(.8,1);
  }
  /** Rhythmic clapping and chanting from the home end while the home side leads. */
  setChant(active:boolean):void {
    if(active===!!this.chantTimer) return;
    if(!active) { if(this.chantTimer) clearInterval(this.chantTimer); this.chantTimer=null; return; }
    // The two ends answer each other: a phrase of eight beats from the left, the next one from the right.
    this.chantTimer=this.startBeat(.3,(step,delay)=>{
      const beat=step%8, pan=Math.floor(step/8)%2===0?-.6:.6;
      if(beat<3 || beat===4 || beat===5) this.crowdSwell(.08,.16,beat<3?1800:900,'crowdVolume',delay,pan);
      if(beat===6) this.crowdSwell(.14,.5,520,'crowdVolume',delay,pan);
    });
  }
  startMusic():void {
    if(this.musicTimer) return;
    const bass=[98,98,131,147,98,165,147,131];
    this.musicTimer=this.startBeat(.26,(step,delay)=>{const note=bass[step%bass.length];this.tone(note,.14,'triangle',.07,note*.99,'musicVolume',delay);});
  }
  stopMusic():void {if(this.musicTimer) clearInterval(this.musicTimer);this.musicTimer=null;}
  startCrowd():void {
    if(this.crowd) return;
    const ctx=this.audioContext();if(!ctx) return;
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    source.buffer=this.getNoise(ctx);source.loop=true;
    filter.type='bandpass';filter.frequency.value=650;filter.Q.value=.55;
    gain.gain.value=0;
    source.connect(filter).connect(gain).connect(ctx.destination);source.start();
    this.crowd={source,filter,gain};this.updateCrowdGain();
  }
  stopCrowd():void {
    this.setChant(false);
    if(!this.crowd) return;
    this.crowd.source.stop();this.crowd.source.disconnect();this.crowd.filter.disconnect();this.crowd.gain.disconnect();this.crowd=null;
  }
  /** The murmur that follows the play. It may be set on every frame: a swell above it rises and holds all the same. */
  setCrowdIntensity(value:number):void {if(this.crowdLevel.follow(value)) this.updateCrowdGain();}
  /** The ground gets louder at once, stays there for `hold` seconds and settles slowly. */
  swell(level:number,hold:number):void {
    if(!this.context) return;
    this.crowdLevel.swell(level,hold,this.context.currentTime);this.updateCrowdGain();
  }
  private level(channel:Channel):number {
    const settings=this.settings();
    return settings.soundEnabled?Math.max(0,Math.min(1,settings[channel]??.45)):0;
  }
  private updateCrowdGain():void {
    if(!this.crowd||!this.context) return;
    const now=this.context.currentTime,{gain}=this.crowd.gain,{frequency}=this.crowd.filter,{level,ease,then}=this.crowdLevel.plan(now);
    const loud=(value:number)=>this.level('crowdVolume')*(.09+value*.32), bright=(value:number)=>480+value*650;
    // The way back is planned on the audio clock right away: a paused or busy page cannot leave the ground roaring.
    gain.cancelScheduledValues(now);frequency.cancelScheduledValues(now);
    gain.setTargetAtTime(loud(level),now,ease);frequency.setTargetAtTime(bright(level),now,ease*1.5);
    if(then) {gain.setTargetAtTime(loud(then.level),then.at,then.ease);frequency.setTargetAtTime(bright(then.level),then.at,then.ease);}
  }
  private audioContext():AudioContext|null {
    if(typeof window==='undefined'||!('AudioContext' in window)) return null;
    const context=this.context??=new AudioContext();
    if(context.state==='suspended') void context.resume().catch(()=>undefined);
    return context;
  }
  private getNoise(ctx:AudioContext):AudioBuffer {
    if(this.noiseBuffer) return this.noiseBuffer;
    const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),samples=buffer.getChannelData(0);
    let previous=0;
    for(let i=0;i<samples.length;i++) {previous=(previous+Math.random()*2-1)/1.8;samples[i]=previous;}
    return this.noiseBuffer=buffer;
  }
  /** The end of a chain: straight to the speakers, or through a stereo panner when the sound has a place. Returns the node to release. */
  private output(ctx:AudioContext,pan:number):StereoPannerNode|null {
    if(!pan||typeof ctx.createStereoPanner!=='function') return null;
    const panner=ctx.createStereoPanner();
    panner.pan.value=Math.max(-1,Math.min(1,pan));
    panner.connect(ctx.destination);
    return panner;
  }
  private noise(duration:number, volume:number, cutoff:number, pan=0):void {
    const level=this.level('sfxVolume')*volume;if(level<=0) return;
    const ctx=this.audioContext();if(!ctx) return;
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain(),panner=this.output(ctx,pan);
    source.buffer=this.getNoise(ctx);filter.type='lowpass';filter.frequency.value=cutoff;
    gain.gain.setValueAtTime(level,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+duration);
    source.connect(filter).connect(gain).connect(panner??ctx.destination);source.start();source.stop(ctx.currentTime+duration);
    source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();panner?.disconnect();};
  }
  /** Band-limited noise that rises and falls: a stylised crowd voice. */
  private crowdSwell(volume:number,duration:number,centre:number,channel:Channel,delay=0,pan=0):void {
    const level=this.level(channel)*volume;if(level<=0) return;
    const ctx=this.audioContext();if(!ctx) return;
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain(),start=ctx.currentTime+delay,panner=this.output(ctx,pan);
    source.buffer=this.getNoise(ctx);source.loop=true;
    filter.type='bandpass';filter.Q.value=.9;
    filter.frequency.setValueAtTime(centre*.8,start);filter.frequency.linearRampToValueAtTime(centre*1.25,start+duration*.35);filter.frequency.linearRampToValueAtTime(centre*.9,start+duration);
    gain.gain.setValueAtTime(.0001,start);gain.gain.linearRampToValueAtTime(level,start+duration*.3);gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    source.connect(filter).connect(gain).connect(panner??ctx.destination);source.start(start);source.stop(start+duration);
    source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();panner?.disconnect();};
  }
  /** A few dark voices that sing "ooh" and let it sink, slightly out of tune with each other. */
  private voices(volume:number,duration:number):void {
    const level=this.level('crowdVolume')*volume;if(level<=0) return;
    const ctx=this.audioContext();if(!ctx) return;
    const start=ctx.currentTime,filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    // The first resonance of an "ooh" closes as the breath runs out.
    filter.type='lowpass';filter.Q.value=3;filter.frequency.setValueAtTime(560,start);filter.frequency.linearRampToValueAtTime(300,start+duration);
    gain.gain.setValueAtTime(.0001,start);gain.gain.linearRampToValueAtTime(level*.16,start+.14);gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    filter.connect(gain).connect(ctx.destination);
    [110,124,139,157,176].forEach((frequency,index)=>{
      const voice=ctx.createOscillator(),from=start+index*.018;
      voice.type='sawtooth';voice.frequency.setValueAtTime(frequency,from);
      voice.frequency.linearRampToValueAtTime(frequency*1.1,from+.16);voice.frequency.exponentialRampToValueAtTime(frequency*(.74-index*.015),start+duration);
      voice.connect(filter);voice.start(from);voice.stop(start+duration);
      voice.onended=()=>{voice.disconnect();if(index===4) {filter.disconnect();gain.disconnect();}};
    });
  }
  /**
   * A steady beat on the audio clock: notes are handed to the audio context a fraction of a second ahead, so a busy main thread
   * (a goal replay, a layout) can delay the timer without ever making the rhythm stumble.
   */
  private startBeat(period:number,play:(index:number,delay:number)=>void):ReturnType<typeof setInterval>|null {
    const ctx=this.audioContext();if(!ctx) return null;
    let next=ctx.currentTime+.05,index=0;
    return setInterval(()=>{while(next<ctx.currentTime+.3){play(index++,Math.max(0,next-ctx.currentTime));next+=period;}},80);
  }
  private tone(frequency:number,duration:number,wave:OscillatorType,volume:number,endFrequency=frequency,channel:Channel='sfxVolume',delay=0,pan=0):void {
    const level=this.level(channel)*volume;if(level<=0) return;
    const ctx=this.audioContext();if(!ctx) return;
    const oscillator=ctx.createOscillator(),gain=ctx.createGain(),start=ctx.currentTime+delay,panner=this.output(ctx,pan);
    oscillator.type=wave;oscillator.frequency.setValueAtTime(frequency,start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20,endFrequency),start+duration);
    gain.gain.setValueAtTime(.0001,start);gain.gain.linearRampToValueAtTime(level,start+.005);
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    oscillator.connect(gain).connect(panner??ctx.destination);oscillator.start(start);oscillator.stop(start+duration);
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();panner?.disconnect();};
  }
}
