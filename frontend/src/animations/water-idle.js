export class WaterIdle {
  constructor() {this.next=6;this.start=null;this.sent=0;}
  activity(time) {this.start=null;this.sent=0;this.next=time+6;}
  update(time,allowed) {
    if(!allowed){this.activity(time);return {offset:0,pulses:0};}
    if(this.start===null&&time>=this.next){this.start=time;this.next=time+6;this.sent=0;}
    if(this.start===null)return {offset:0,pulses:0};
    const elapsed=time-this.start;
    const due=Math.min(2,Math.max(0,Math.floor((elapsed+.45)/.9)));
    const pulses=Math.max(0,due-this.sent);this.sent=due;
    if(elapsed>=1.8){this.start=null;return {offset:0,pulses};}
    return {offset:-3*Math.sin(Math.PI*2*elapsed/.9),pulses};
  }
}
