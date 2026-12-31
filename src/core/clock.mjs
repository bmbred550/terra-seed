import {TICK_SECONDS,step} from './world.mjs';
/** Wall-clock adapter only. Excess elapsed time is intentionally discarded after a tab stall. */
export class Clock {
  accumulator=0;
  speed=1;
  paused=true;
  update(world,elapsed){
    if(this.paused)return 0;
    this.accumulator+=Math.max(0,Math.min(.25,elapsed))*this.speed;
    // Fast speeds may cross several days in one frame; at most a quarter second of play.
    const ticks=Math.min(Math.max(240,this.speed),Math.floor((this.accumulator+1e-10)/TICK_SECONDS));
    if(ticks){for(let left=ticks;left>0;left-=100000)step(world,Math.min(left,100000));this.accumulator=Math.max(0,this.accumulator-ticks*TICK_SECONDS);}
    return ticks;
  }
  reset(){this.accumulator=0;this.paused=true;}
}
