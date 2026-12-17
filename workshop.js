(function () {
'use strict';
// One graph for the whole story, created only after a real user gesture.
if(globalThis.storySound)return;
let context=null, master=null, volume=1, muted=false, last=-Infinity, lastHover=-Infinity;
const held='.kiln-pump,.practice-cool,.emb-needle,.practice-needle,.shadow-grip,.qte-handle,.qte-left,.qte-right,.qte-pull';
function markReady(){if(context?.state==='running')document.documentElement?.classList.add('story-audio-ready');}
function ensureContext(){
 if(!context){const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Audio)return false;context=new Audio();master=context.createGain();master.connect(context.destination);setVolume(volume,muted);}
 return true;
}
function unlock(event){
 if(!event.isTrusted||!event.target?.closest?.('tw-passage')||muted||volume===0)return;
 try{if(!ensureContext())return;if(context.state==='suspended')context.resume().then(markReady).catch(()=>{});else markReady();}catch{}
}
function setVolume(value,silent){
 volume=Number.isFinite(Number(value))?Math.min(1,Math.max(0,Number(value))):1;muted=!!silent;
 if(master&&context)master.gain.setValueAtTime(muted?0:volume,context.currentTime);
 globalThis.coverMusic?.setVolume(volume,muted);
}
function tone(frequency,delay,duration,level,type='sine'){
 const oscillator=context.createOscillator(), envelope=context.createGain(), start=context.currentTime+delay;
 oscillator.type=type;oscillator.frequency.setValueAtTime(frequency,start);
 oscillator.frequency.exponentialRampToValueAtTime(frequency*.94,start+duration);
 envelope.gain.setValueAtTime(0,start);envelope.gain.linearRampToValueAtTime(level,start+.004);
 envelope.gain.exponentialRampToValueAtTime(.0001,start+duration);
 oscillator.connect(envelope);envelope.connect(master);
 oscillator.onended=()=>{oscillator.disconnect();envelope.disconnect();};
 oscillator.start(start);oscillator.stop(start+duration+.01);
}
function play(kind){
 if(muted||volume===0||document.hidden)return;
 const hover=kind==='hover',now=performance.now();
 // Hover never queues audio behind autoplay restrictions, and cannot eat a click.
 if(hover){if(context?.state!=='running'||now-lastHover<140||now-last<100)return;lastHover=now;}
 else {if(now-last<65)return;last=now;}
 try{
  if(!ensureContext())return;
  const emit=()=>{try{if(muted||volume===0||document.hidden||context.state!=='running')return;
   markReady();
   // Brief wood / porcelain timbres leave room for dialogue.
   if(hover){tone(880,0,.085,.028);}
   else if(kind==='choice'){tone(660,0,.16,.065);tone(990,.035,.19,.03);}
   else if(kind==='craft'){tone(280,0,.075,.09,'triangle');tone(560,0,.045,.02);}
   else {tone(520,0,.065,.055,'triangle');tone(1040,0,.045,.015);}
  }catch{}};
  if(context.state==='suspended')context.resume().then(emit).catch(()=>{});else emit();
 }catch{/* An unavailable audio device must not block the story. */}
}
function target(event){
 if(!event.isTrusted)return null;
 const el=event.target?.closest?.('button,tw-link,summary,[role="button"]');
 if(!el||!el.closest('tw-passage')||el.disabled||el.getAttribute('aria-disabled')==='true'||el.closest('[hidden],[inert]'))return null;
 if(el.matches('.sound-video'))return null;
 return el;
}
function kind(el){return el.closest('.iv-row,.cover-start')?'choice':el.closest('.kiln-game,.embroidery-game,.shadow-game,.practice-host')?'craft':'tap';}
document.addEventListener('pointerover',event=>{
 if(event.pointerType==='touch'||event.buttons>0)return;
 const el=target(event);if(!el||el.matches(held)||el.contains?.(event.relatedTarget))return;
 play('hover');
},true);
document.addEventListener('click',event=>{const el=target(event);if(el&&!el.matches(held))play(kind(el));},true);
document.addEventListener('pointerdown',event=>{if(event.button===0)unlock(event);const el=target(event);if(el&&event.button===0&&el.matches(held))play('craft');},true);
document.addEventListener('keydown',event=>{if(!event.repeat&&[' ','Enter','Tab'].includes(event.key))unlock(event);const el=target(event);if(el&&!event.repeat&&[' ','Enter'].includes(event.key)&&el.matches(held))play('craft');},true);
// Action feedback only uses an already unlocked graph and follows the shared mute/volume.
function feedback(kind){
 if(!context||context.state!=='running'||muted||volume===0||document.hidden)return;
 try{if(kind==='qte-win'){tone(660,0,.22,.06);tone(880,.1,.24,.05);tone(1320,.2,.3,.035);}
 else if(kind==='qte-step'){tone(660,0,.12,.045);tone(990,.055,.17,.035);}
 else if(kind==='qte-miss'){tone(240,0,.09,.025,'triangle');}
 else if(kind==='shadow-drum'){tone(117,0,.18,.13,'sine');tone(193,0,.105,.057,'triangle');tone(514,0,.042,.038,'triangle');}
 else if(kind==='shadow-gong'){for(const [hz,len,gain] of [[297,1.15,.048],[443,.79,.035],[621,.53,.031],[951,.39,.022],[1464,.26,.011]])tone(hz,0,len,gain);tone(165,0,.15,.055,'triangle');}
 else if(kind==='qte-beat'){tone(420,0,.08,.035,'triangle');}}catch{}
}
globalThis.storySound={setVolume,feedback,mix:()=>context?.state==='running'?{context,master}:null,getSettings:()=>({volume,muted})};
})();

/* A kiln door, a finite fuel bed and a lagging clay body. One frame loop per firing. */
(function(){
'use strict';
const phases=[
 {name:'温窑',low:34,high:50,seconds:3},
 {name:'旺火',low:66,high:83,seconds:3},
 {name:'稳焰',low:47,high:61,seconds:4}
];
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const mix=(a,b,f)=>a+(b-a)*f;
const cue=122;
function kiln(){
 return {stage:0,steady:0,heat:22,fuel:0,air:35,speed:0,burn:0,logs:0,time:0,wind:0,danger:0,hot:0,
  judged:0,quality:0,excess:0,failure:'',finished:false};
}
function load(m){
 if(m.fuel>62)return false;
 m.fuel=Math.min(100,m.fuel+54);
 m.logs++;m.burn=Math.max(m.burn,.18);return true;
}
// Heat from the fuel bed and the draught reaches the pot gradually. Values are
// a relative game scale, not real-world firing instructions or temperatures.
function advance(m,dt){
 if(!m.logs||m.failure||m.finished)return;
 m.time+=dt;
 const air=m.air/100;
 m.wind=m.stage===0?0:(Math.sin(m.time*.86)*3.5+Math.sin(m.time*1.9)*1.9)*(m.stage===2?1.3:1);
 const flame=clamp(m.fuel/8)*clamp(.12+.88*air+m.wind*.009);
 m.burn=mix(m.burn,flame,1-Math.exp(-2.85*dt));
 m.fuel=Math.max(0,m.fuel-dt*(2.9+4.65*m.burn));
 const aim=6+92*m.burn+m.fuel*.041;
 const rate=clamp((aim-m.heat)*.77,-13,13);
 m.speed=mix(m.speed,rate,1-Math.exp(-2.45*dt));
 m.heat=clamp(m.heat+m.speed*dt,0,100);
 const tooHot=m.heat>92,cold=m.heat<14&&m.fuel<=0;
 m.danger=tooHot||cold?m.danger+dt:Math.max(0,m.danger-dt*3);
 if(tooHot)m.hot+=dt;
 if(m.danger>4&&(tooHot||cold)){m.failure=tooHot?'hot':'cold';return;}
 const s=phases[m.stage],dist=Math.abs(m.heat-(s.low+s.high)/2)/((s.high-s.low)/2);
 if(dist<=1&&Math.abs(m.speed)<8.5&&m.fuel>0){
  m.quality+=dt*(1-dist*.29-Math.abs(m.speed)*.009);
  m.judged+=dt;m.steady+=dt;
 }else{
  if(m.steady>0&&dist>1)m.excess+=dt;
  m.steady=Math.max(0,m.steady-dt*.38);
 }
 if(m.steady>=s.seconds){
  if(m.stage===2){m.steady=s.seconds;m.finished=true;}
  else{m.stage++;m.steady=0;}
 }
}
function result(m){
 const mastery=Math.round(clamp(100*m.quality/Math.max(.01,m.judged)-m.hot*2-m.excess*1.4,50,100));
 const verdict=mastery>=92?'三候平稳，釉色澄澈如水。':m.hot>1?'釉面略有火痕，下回早些收风。':m.excess>2?'火候起伏，临近青区时可放缓调风。':'釉色温润，稳焰时再细调风门会更匀。';
 return {mastery,verdict};
}
function guide(m){
 const s=phases[m.stage];
 if(!m.logs)return '将左边的木柴拖进窑口。';
 if(m.heat>92)return '火势过猛！立刻向左收风。';
 if(!m.fuel)return '木柴烧尽了！快拖一捆入窑。';
 if(m.fuel<13)return '余柴将尽，拖一捆柴续火。';
 const predicted=m.heat+m.speed*.8;
 if(m.heat>s.high&&m.speed<-4&&m.air>=33)return '窑温正在回落，留意余热。';
 if(predicted>s.high+.4||m.heat>s.high&&m.speed>-.7)return '把风门往左拉，收风降温。';
 if(m.time<1.2&&m.stage===0&&m.air>26&&m.air<40)return '木柴已入窑，等窑温慢慢上来。';
 if((predicted<s.low-.4&&m.speed<5)||(m.heat<s.low&&m.speed<.7))return '把风门往右拉，加风升温。';
 if(m.heat<s.low||m.speed>8.4)return '火正旺，快到青区时稍稍收风。';
 if(m.heat>s.high||m.speed< -8.4)return '快到青区了，稍开风门稳住火。';
 return ['温窑要缓，守住青色区间。','火已旺，留意柴量和风向。','釉色渐润，微调风门守住青区。'][m.stage];
}
function set(el,v){if(el.textContent!==v)el.textContent=v;}
function paintWood(c,x,y,width,height,angle,scorch=0){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(width/100,height/22);
 c.strokeStyle='#3e1b0d';c.lineWidth=1.55;c.lineJoin='round';
 const fill=c.createLinearGradient(0,-11,0,11);
 ['#fed18a','#c17e41','#904a21','#55220e'].forEach((v,i)=>fill.addColorStop([0,.29,.7,1][i],v));
 c.fillStyle=fill;c.beginPath();c.moveTo(-43,-10);c.lineTo(45,-10);c.lineTo(50,-6);c.lineTo(48,9);c.lineTo(-41,10);c.closePath();c.fill();c.stroke();
 for(let i=0;i<6;i++){
  c.lineWidth=i===0?1.2:.7;c.strokeStyle=i%2?'#572610a0':'#ffe4a070';c.beginPath();c.moveTo(-39,-8+i*3.1);
  c.bezierCurveTo(-17,-6+i*2.8,12,-10+i*3.4,46,-7.8+i*2.95);c.stroke();
 }
 c.lineWidth=1.5;c.strokeStyle='#60351c';c.fillStyle='#efb665';c.beginPath();c.ellipse(-42,0,7.5,10,0,0,Math.PI*2);c.fill();c.stroke();
 c.lineWidth=.9;c.strokeStyle='#a86130';c.beginPath();c.ellipse(-42,0,4.2,6.8,.3,0,Math.PI*1.8);c.stroke();
 if(scorch>0){c.globalAlpha*=scorch;c.fillStyle='#25110d';c.fillRect(-42,-9,90,18);}
 c.restore();
}
function bundle(canvas){
 const c=canvas?.getContext?.('2d');if(!c)return;c.clearRect(0,0,280,140);
 c.shadowColor='#35150680';c.shadowBlur=6;c.shadowOffsetY=6;
 paintWood(c,138,91,225,44,.095);paintWood(c,149,80,201,46,-.26);paintWood(c,127,50,216,47,-.11);
}
const glazes=new Map([['#88b8a9','粉青'],['#507d68','梅子青'],['#bbc9c7','月白']]);
const patterns=new Set(['玉壶春瓶','梅瓶','花口尊']);
function readPiece(piece){
 if(!piece||!Array.isArray(piece.radii)||piece.radii.length!==41)return null;
 const radii=Array.from(piece.radii);
 if(!radii.every(v=>Number.isFinite(v)&&v>=.045&&v<=.95))return null;
 const color=typeof piece.color==='string'?piece.color.toLowerCase():'';
 if(!glazes.has(color)||!patterns.has(piece.pattern))return null;
 const score=piece.score??null;
 if(score!==null&&(!Number.isFinite(score)||score<0||score>100))return null;
 return {radii,color,pattern:piece.pattern,score,name:glazes.get(color)+'釉'+piece.pattern};
}
function profile(data){
 try{const a=JSON.parse(data);if(Array.isArray(a)&&a.length===41&&a.every(Number.isFinite))return a.map(x=>clamp(x,.045,.95));}catch{}
 const knots=[[0,.20],[.03,.20],[.051,.18],[.09,.22],[.23,.31],[.39,.34],[.51,.32],[.62,.24],[.71,.145],[.79,.115],[.93,.115],[.967,.15],[1,.15]];
 return Array.from({length:41},(_,i)=>{const y=i/40,k=Math.max(1,knots.findIndex(p=>p[0]>=y)),a=knots[k-1],b=knots[k];return mix(a[1],b[1],(y-a[0])/(b[0]-a[0]));});
}
// Axial shading uses the actual body radius and its slope at each height.
function vessel(canvas,radii,glaze,progress,grade=95){
 const c=canvas?.getContext?.('2d');if(!c)return;
 const color=/^#[0-9a-f]{6}$/i.test(glaze)?glaze:'#80b8aa';
 const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
 const base=[190,143,101].map((v,i)=>mix(v,rgb[i],progress));
 const tone=(light,gleam=0)=>'rgb('+base.map(v=>Math.round(clamp(mix(v*light,255,gleam),0,255))).join(',')+')';
 const size=Math.min(238,113/Math.max(...radii)),bottom=150+size/2,top=bottom-size,rim=size*radii[40];
 c.clearRect(0,0,270,300);c.save();c.translate(135,0);
 c.fillStyle='#220c0670';c.beginPath();c.ellipse(0,bottom+4,size*radii[0]+13,9,0,0,Math.PI*2);c.fill();
 // Draw the silhouette as overlapping bands; the last ellipse forms the lip.
 for(let y=0;y<=size;y++){
  const q=40*y/size,i=Math.min(39,Math.floor(q)),r=size*mix(radii[i],radii[i+1],q-i);
  const d=(radii[i]-radii[i+1])*40;
  const g=c.createLinearGradient(-r,0,r,0);
  const shine=progress*(.6+.4*grade/100),light=.95+.1*y/size+.17*Math.tanh(d)-.2*(1-y/size)**3;
  for(const [x,a,b] of [[0,.68,.18],[.04,.81,.23],[.19,1.06,.2],[.265,1.1,.35],[.31,1.12,.09],[.56,.96,.03],[.82,.63,0],[.96,.68,.07],[1,.92,.24]])g.addColorStop(x,tone(light*a,b*shine+.025));
  c.fillStyle=g;c.fillRect(-r,bottom-y,2*r,1.4);
 }
 const edge=Math.max(3,rim*.16);
 c.fillStyle=tone(.45);c.strokeStyle=tone(1.16,.36);c.lineWidth=3;
 c.beginPath();c.ellipse(0,top,rim-1,edge,0,0,Math.PI*2);c.fill();c.stroke();
 c.strokeStyle=tone(.58);c.lineWidth=1.6;c.beginPath();c.ellipse(0,bottom,size*radii[0]-.6,4,0,0,Math.PI);c.stroke();
 c.globalAlpha=progress*.8;c.strokeStyle='#fffef0';c.lineCap='round';c.lineWidth=2.5;
 c.beginPath();for(let i=20;i<=24;i++){const x=-radii[i]*size*.45,y=bottom-i*size/40;if(i===20)c.moveTo(x,y);else c.lineTo(x,y);}c.stroke();
 if(grade<90){c.fillStyle='#6a462f75';for(let i=0;i<(90-grade)*1.6;i++){
  const ix=4+(i*13)%26;c.beginPath();c.arc(Math.sin(i*7)*radii[ix]*size*.78,bottom-ix*size/40+Math.sin(i*9)*5,.8+Math.abs(Math.sin(i*14)),0,7);c.fill();
 }}
 c.restore();
}
function fire(c,m,drops){
 if(!c)return;
 const t=m.time,b=m.burn;c.clearRect(0,0,800,500);
 const shine=c.createRadialGradient(400,389,12,400,365,335);
 shine.addColorStop(0,'#ffc05f');shine.addColorStop(.48,'#f95d0e80');shine.addColorStop(1,'#fd4f0000');
 c.globalCompositeOperation='screen';c.globalAlpha=.08+b*.78;c.fillStyle=shine;c.fillRect(0,0,800,500);
 c.globalCompositeOperation='source-over';c.globalAlpha=1;
 for(const d of drops){
  const a=t-d.at;c.globalAlpha=1-clamp((a-2)/5);
  paintWood(c,386+Math.sin(d.at*3)*47,388+15*Math.sin(d.at)+clamp(a*3)*14,238,45,d.tilt,clamp(a/4));
 }
 c.globalCompositeOperation='screen';
 if(b>.01)for(let i=0;i<18;i++){
  const p=i*14.91+t*(3.1+i%5*.2),x=192+i*24+Math.sin(p)*8;
  const h=(110+238*b)*(1-Math.abs(i-9)*.062)*(.84+.17*Math.sin(p)+.12*Math.sin(t*6-i));
  const w=16+Math.sin(i*8+t*3)*6+18*b,base=410-Math.cos(i*3.51)*22;
  const sway=Math.sin(p)*20+Math.cos(i-t*4)*10+(m.air-44)*.36;
  const g=c.createLinearGradient(0,base+22,0,base-h);
  g.addColorStop(0,'#fb5b0000');g.addColorStop(.27,'#fff6a1bd');g.addColorStop(.63,'#fb791257');g.addColorStop(1,'#d5360102');
  c.fillStyle=g;c.globalAlpha=.35+.5*b;c.beginPath();c.moveTo(x-w,base+15);
  c.bezierCurveTo(x-w*1.7,base-h*.44,x+sway+w*.55,base-h*.55,x+sway*1.8,base-h);
  c.bezierCurveTo(x+sway*1.7+w*.5,base-h*.53,x+w*1.8,base-h*.35,x+w,base+20);c.fill();
 }
 if(b>.01)for(let i=0;i<50;i++){
  const p=(t*(.16+.017*(i%11))+i*.461)%1,x=400+Math.sin(i*45)*171+Math.sin(p*9+i)*23+p*34;
  c.globalAlpha=Math.sin(Math.PI*p)*(.3+b*.7);c.fillStyle=i%3?'#ffc965':'#fffac7';
  c.beginPath();c.ellipse(x,403-p*(210+184*b),.7+i%3*.45,1.4+b*3,-.45*Math.sin(p*9+i),0,Math.PI*2);c.fill();
 }
 c.globalAlpha=1;c.globalCompositeOperation='source-over';
}
globalThis.readCeladon=readPiece;
globalThis.paintCeladon=vessel;
globalThis.createKilnGate=function({wrap,video,on,isPaused=()=>false,beforeEnter}){
 const ui=wrap?.querySelector('.kiln-game');if(!ui||!video)return null;
 const get=s=>ui.querySelector('.kiln-'+s),feed=get('feed'),door=get('pump'),mouth=get('mouth'),floating=get('floating'),pot=get('vessel'),boy=get('boy'),start=get('start'),next=get('continue'),curtain=get('curtain'),field=get('fire');
 const c=field.getContext?.('2d');
 const preset=profile(wrap.dataset?.vessel),presetGlaze=wrap.dataset?.glaze;
 let radii=preset,glaze=presetGlaze,piece=null;
 const status=get('status'),meter=get('heat'),stable=get('stable'),reading=get('reading'),held=get('held'),target=get('target'),trend=get('trend'),supply=get('supply'),object=get('object'),opening=get('opening'),prompt=mouth.querySelector('span');
 const stages=[...ui.querySelectorAll('[data-kiln-stage]')];
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 let m=kiln(),state='ready',passed=false,visible=false,disposed=false,transition=0,frame=0,last=0,drag=null,chosen=false,ignoreClick=false,feedTime=-5,pullTime=-5,notice='',until=0,potStep=-1,late=false,drops=[],flying=null;
 const sound=k=>globalThis.storySound?.feedback?.('qte-'+k);
 function cancel(){if(frame)cancelAnimationFrame(frame);frame=0;}
 function clearFade(){if(transition)clearTimeout(transition);transition=0;delete ui.dataset.transition;}
 function fadeThen(fn){
  if(transition||disposed)return;
  ui.dataset.transition='out';transition=setTimeout(()=>{clearFade();if(!disposed)fn();},reduced?1:330);
 }
 function announce(text,secs){notice=text;until=m.time+secs;}
 // Snapshot the wheel output: a failed firing restarts the fire, never the wheel.
 function setVessel(data){
  if(disposed)return false;
  const nextPiece=data===null?null:readPiece(data);
  if(data!==null&&!nextPiece)return false;
  if(visible&&(state!=='ready'||transition))return false;
  piece=nextPiece;radii=piece?.radii??preset;glaze=piece?.color??presetGlaze;potStep=-1;
  if(state==='ready')scene();
  else if(!visible){
   vessel(pot,radii,glaze,0);
   pot.setAttribute('aria-label',piece?piece.name+'待烧素坯':'待烧的素坯');
  }
  return true;
 }
 function scene(){
  const moving=!reduced&&ui.dataset.state==='playing'&&(state==='success'||state==='failed');
  const from=moving&&pot.animate?pot.getBoundingClientRect():null;
  const won=state==='success',failed=state==='failed',playing=state==='playing',hot=m.failure==='hot';
  if(won){
   const score=result(m);ui.dataset.mastery=String(score.mastery);ui.dataset.verdict=piece?piece.name+'出窑。'+score.verdict:score.verdict;
   vessel(pot,radii,glaze,1,score.mastery);pot.setAttribute('aria-label',piece?'本次烧成的青瓷，'+piece.name:'本次烧成的青瓷');
  }else if(!playing){
   delete ui.dataset.mastery;delete ui.dataset.verdict;
   vessel(pot,radii,glaze,failed?.43:0,failed?60:95);pot.setAttribute('aria-label',(piece?piece.name+'，':'')+(failed?'未烧成的坯体':'待烧的素坯'));
  }
  ui.dataset.state=state;
  if(from&&from.width>0){
   const dest=pot.getBoundingClientRect();
   if(dest.width>0){
    const dx=from.left-dest.left+(from.width-dest.width)/2,dy=from.top-dest.top+(from.height-dest.height)/2;
    pot.animate([{translate:dx+'px '+dy+'px',scale:String(from.width/dest.width)},{translate:'0px 0px',scale:'1'}],{duration:660,easing:'cubic-bezier(.19,.7,.2,1)'});
   }
  }
  curtain.hidden=playing;start.hidden=playing||won;next.hidden=!won;
  get('live').hidden=!playing;
  set(get('message-kicker'),won?'青瓷出窑  ·  '+ui.dataset.mastery+' 分':failed?'窑火暂歇':'青 瓷  ·  窑 口');
  set(get('message-title'),won?'恭喜，三候成青':failed?(hot?'窑火过旺':'窑火熄了'):'三候成青');
  const retry=hot?'火势失控了。接近青色区间时，往左拉风门，提前收风。':'窑内的柴烧尽了。看左侧的余柴，快用尽时再添一捆。';
  const banner=piece?(failed?'保留这件'+piece.name+'的坯形，再烧一次。':'你拉的'+piece.pattern+'已施'+glazes.get(piece.color)+'釉。'):'';
  set(get('message-copy'),won?ui.dataset.verdict:banner+(failed?retry:'把柴拖进窑口，左右拉动风门。让火候停在青色区间，等素坯慢慢泛青。'));
  set(start,failed?'再来一次':'开始烧制');
  if(!playing){ui.dataset.action=won?'win':failed?'failed':'idle';boy.setAttribute('aria-label',won?'小窑工捧起青瓷庆祝':failed?'小窑工有些失望':'小窑工正在候火');}
 }
 function render(){
  const p=phases[m.stage],inBand=m.heat>=p.low&&m.heat<=p.high&&Math.abs(m.speed)<8.5&&m.fuel>0;
  const action=m.time-feedTime<.78?'feed':m.time-pullTime<.69?'cool':m.heat>89?'hot':'idle';
  if(ui.dataset.action!==action){ui.dataset.action=action;boy.setAttribute('aria-label',({feed:'小窑工正在添柴',cool:'小窑工正在调风',hot:'火势过旺，小窑工着急了',idle:'小窑工正在候火'})[action]);}
  const phase=String(m.stage);
  if(ui.dataset.phase!==phase){
   ui.dataset.phase=phase;
   stages.forEach((el,i)=>{el.classList.toggle('active',i===m.stage);el.classList.toggle('complete',i<m.stage);el.setAttribute('aria-current',i===m.stage?'step':'false');});
   set(target,'守住 '+p.low+'—'+p.high);
   ui.style.setProperty('--safe-left',p.low+'%');ui.style.setProperty('--safe-width',p.high-p.low+'%');
   stable.max=p.seconds;
  }
  meter.value=m.heat;stable.value=m.steady;
  set(reading,String(Math.round(m.heat)));set(held,m.steady.toFixed(1)+' / '+p.seconds+' 秒');
  set(trend,m.speed>1?'↑':m.speed< -1?'↓':'·');
  set(supply,!m.logs?'窑内无柴':m.fuel<=0?'柴已燃尽':'余柴 '+Math.ceil(m.fuel)+'%');
  set(opening,m.air+'%');
  const alert=m.heat>92||m.logs>0&&m.fuel<8;
  ui.dataset.heat=alert?'alarm':inBand?'stable':'move';
  ui.dataset.wood=m.fuel>62?'full':m.fuel<14?'low':'normal';
  ui.dataset.ready=m.logs?'lit':'cold';
  ui.style.setProperty('--heat',m.heat.toFixed(2)+'%');
  ui.style.setProperty('--wood',m.fuel.toFixed(1)+'%');
  ui.style.setProperty('--air',m.air+'%');
  ui.style.setProperty('--glow',(.12+m.burn*.76).toFixed(2));
  const warn=m.danger>0&&(m.heat>92||m.heat<14&&!m.fuel);
  const text=alert?guide(m):notice&&m.time<until?notice:guide(m);
  set(status,text+(warn?' '+Math.ceil(4-m.danger)+' 秒':''));
  set(prompt,chosen||drag?'在此放下木柴':m.logs?'添柴入窑':'将柴拖入此处');
  const step=Math.floor(100*(m.stage+m.steady/p.seconds)/3);
  if(step!==potStep){
   potStep=step;vessel(pot,radii,glaze,step/100);
   set(object,step>76?'釉光渐匀':step>45?'釉色初现':step>15?'坯体升温':'素坯');
   pot.setAttribute('aria-label',(piece?piece.name+'，':'')+object.textContent);
  }
 }
 function resetDrag(){
  const d=drag;drag=null;chosen=false;ui.dataset.carry='no';feed.setAttribute('aria-pressed','false');
  if(d&&feed.hasPointerCapture?.(d.id))feed.releasePointerCapture(d.id);
  if(!flying)floating.hidden=true;
 }
 function place(x,y,scale=1,angle=0,opacity=1){
  floating.hidden=false;
  floating.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%) rotate('+angle+'deg) scale('+scale+')';
  floating.style.opacity=String(opacity);
 }
 function origin(node){
  const r=node.getBoundingClientRect(),box=ui.getBoundingClientRect();
  return {x:r.left+r.width/2-box.left,y:r.top+r.height/2-box.top};
 }
 function letGo(point,land){
  if(m.fuel>62&&land){announce('窑内已有足够的柴，先调风。',1.6);land=false;}
  else if(!land)announce('柴没落进窑里，再往火焰中间拖。',1.6);
  const a=origin(field),b=origin(feed),end=land?{x:a.x,y:a.y+field.getBoundingClientRect().height*.28}:b;
  flying={point,end,land,elapsed:0,duration:reduced?.01:land?.35:.24};
  resetDrag();place(point.x,point.y);if(!land)sound('miss');
 }
 function motion(dt){
  if(!flying)return;
  const a=flying;a.elapsed+=dt;
  const t=clamp(a.elapsed/a.duration),u=t*(2-t);
  place(mix(a.point.x,a.end.x,u),mix(a.point.y,a.end.y,t)-Math.sin(t*Math.PI)*26,1-.23*t,t*16,1-clamp((t-.77)*4));
  if(t<1)return;
  flying=null;floating.hidden=true;
  if(a.land&&load(m)){
   feedTime=m.time;drops.push({at:m.time,tilt:m.logs%2?.22:-.25});sound('beat');notice='';
  }
 }
 function loop(now){
  if(disposed||state!=='playing')return;
  frame=0;
  const dt=clamp((now-last)/1000,0,.1);last=now;
  if(isPaused()){
   if(!late){resetDrag();ui.dataset.paused='yes';late=true;}
  }else{
   if(late){late=false;delete ui.dataset.paused;}
   motion(dt);
   const prev=m.stage;
   advance(m,dt);
   if(prev!==m.stage){
    sound('step');announce(m.stage===1?'旺火 · 向右开大风门，催火升温。':'稳焰 · 向左收风，留些余热。',1.6);
   }
   if(m.failure||m.finished){
    state=m.finished?'success':'failed';flying=null;resetDrag();scene();sound(m.finished?'win':'miss');
    (m.finished?next:start).focus({preventScroll:true});return;
   }
   drops=drops.filter(d=>m.time-d.at<7);
   if(!reduced||Math.abs((m.time*10)%1)<.25)fire(c,m,drops);
   render();
  }
  frame=requestAnimationFrame(loop);
 }
 function begin(){
  m=kiln();state='playing';drops=[];flying=null;feedTime=pullTime=-5;notice='';late=false;potStep=-1;ignoreClick=false;
  delete ui.dataset.paused;delete ui.dataset.phase;door.value='35';resetDrag();scene();render();
  feed.focus({preventScroll:true});last=performance.now();frame=requestAnimationFrame(loop);
 }
 function enter(){
  if(disposed||passed)return false;
  if(beforeEnter?.())return true;
  video.pause();
  if(!visible){visible=true;ui.hidden=false;scene();start.focus({preventScroll:true});}
  if(Number.isFinite(video.duration)&&video.duration>cue&&Math.abs(video.currentTime-cue)>.15){try{video.currentTime=cue;}catch{}}
  return true;
 }
 function check(){
  if(disposed)return;
  if(passed&&video.currentTime<cue-.25&&!video.ended){
   cancel();clearFade();passed=false;visible=false;state='ready';m=kiln();ui.hidden=true;scene();
  }
  if(!passed&&(visible||video.currentTime>=cue||video.ended))enter();
 }
 function canPlay(){return state==='playing'&&visible&&!disposed&&!transition&&!isPaused();}
 function local(e){const r=ui.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};}
 function hit(e){const r=mouth.getBoundingClientRect();return e.clientX>=r.left-15&&e.clientX<=r.right+15&&e.clientY>=r.top-15&&e.clientY<=r.bottom+15;}
 function choose(yes){
  chosen=yes;ui.dataset.carry=yes?'yes':'no';feed.setAttribute('aria-pressed',String(yes));
  if(yes){notice='';set(prompt,'点此放下木柴');mouth.focus({preventScroll:true});}
 }
 bundle(get('stack'));bundle(floating);
 on(start,'click',()=>{if((state==='ready'||state==='failed')&&!isPaused())fadeThen(begin);});
 on(feed,'pointerdown',e=>{
  if(!canPlay()||flying||drag||e.button!==0)return;
  ignoreClick=false;drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
  try{feed.setPointerCapture(e.pointerId);}catch{}
  ui.dataset.carry='yes';place(local(e).x,local(e).y);
 });
 on(feed,'pointermove',e=>{
  if(!drag||e.pointerId!==drag.id||!canPlay())return;
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)drag.moved=true;
  const p=local(e);place(p.x,p.y,1,-8);ui.dataset.carry=hit(e)?'over':'yes';
 });
 on(feed,'pointerup',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(!canPlay()){resetDrag();return;}
  const moved=drag.moved||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6;
  if(moved){ignoreClick=true;letGo(local(e),hit(e));}
  else{const pick=!chosen;resetDrag();choose(pick);ignoreClick=true;}
 });
 for(const event of ['pointercancel','lostpointercapture'])on(feed,event,()=>{if(drag)resetDrag();});
 on(feed,'click',e=>{
  if(ignoreClick&&e.detail){ignoreClick=false;return;}
  if(canPlay()&&!flying&&!drag)choose(!chosen);
 });
 on(mouth,'click',()=>{
  if(!canPlay()||flying||drag)return;
  if(!chosen){announce('先拿起左侧的柴，再点窑口。',1.3);feed.focus({preventScroll:true});return;}
  letGo(origin(feed),true);door.focus({preventScroll:true});
 });
 on(door,'input',()=>{
  if(!canPlay()){door.value=String(m.air);return;}
  m.air=clamp(Math.round(Number(door.value)),0,100);pullTime=m.time;notice='';render();
 });
 on(ui,'keydown',e=>{
  if(!canPlay())return;
  if(e.key==='Escape'){resetDrag();feed.focus({preventScroll:true});}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault();m.air=clamp(m.air+(e.key==='ArrowLeft'?-5:5),0,100);door.value=String(m.air);pullTime=m.time;notice='';render();
  }
 });
 on(next,'click',()=>{
  if(state!=='success'||isPaused())return;
  fadeThen(()=>{if(isPaused())return;passed=true;visible=false;ui.hidden=true;cancel();video.play().catch(()=>{});});
 });
 for(const event of ['loadedmetadata','timeupdate','seeking','seeked','play','ended'])on(video,event,check);
 return {
  block:enter,setVessel,
  snapshot(){return {cue,completed:passed||state==='success',active:visible&&!passed&&state!=='success'};},
  restore(saved){if(saved?.completed===true){cancel();clearFade();passed=true;visible=false;state='success';ui.hidden=true;}},
  cleanup(){disposed=true;cancel();clearFade();flying=null;resetDrag();}
 };
};
})();

/* A hand-led silk study. Geometry, input, drawn strands and the saved sample share
   the same 800-unit coordinates. No frame-count thresholds or wall-clock score. */
(function(){
'use strict';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
const point=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
const shift=(a,x,y)=>[a[0]+x,a[1]+y],dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const red='#a1382d',jade='#1b645d',gold='#c48d46',cream='#fff6dc';
const spool=[193,350],eye=[400,350],tail=[622,350],back=[[160,446],[314,404],[480,361],[630,320]];
const quill=t=>[214+(220+162*t)*t,184+(534-130*t)*t];
function barb(t,side){
 const slit=[.245,.505,.762,.87].reduce((total,k)=>total+Math.max(0,1-Math.abs(t-k-side*.008)/.016)*.27,0);
 const width=131*(1-slit)*Math.pow(Math.max(0,Math.sin(Math.PI*t)),.79),q=quill(.17+.83*t);
 return shift(q,side*(.92-.20*t)*width,-side*(.49+.20*t)*width);
}
const stitches=Array.from({length:8},(_,idx)=>{
 const n=Math.floor(idx/2),side=idx%2?-1:1,t=(n+.5)/4;
 return {side,n,from:quill(.82*t),to:barb(t,side)};
});
function crosses(a,b,p,tolerance){
 // Swept test also catches fast gestures when a device coalesces move events.
 if(a[0]>p[0]||b[0]<p[0]||b[0]<=a[0])return false;
 return Math.abs(mix(a[1],b[1],(p[0]-a[0])/(b[0]-a[0]))-p[1])<=tolerance;
}
function paint(ctx){
 const begin=(p)=>{ctx.beginPath();ctx.moveTo(...p);};
 function stroke(color,width,dash=[]){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.stroke();}
 function line(a,b,c,w,d){begin(a);ctx.lineTo(...b);stroke(c,w,d);}
 function curve(a,b,c,color,width,dash){begin(a);ctx.quadraticCurveTo(...b,...c);stroke(color,width,dash);}
 function ring(p,r,c,w=1,fill=''){ctx.beginPath();ctx.arc(...p,r,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill();}stroke(c,w);}
 function label(p,s,c){ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 26px "Songti SC","STSong",serif';ctx.strokeStyle=cream;ctx.lineWidth=7;ctx.strokeText(s,...p);ctx.fillStyle=c;ctx.fillText(s,...p);ctx.restore();}
 function marker(p,filled,glow){
  const c=filled?red:jade;
  ring(p,29+glow*6,filled?'#a1382d50':'#28685766',3);ring(p,23,c,3,cream);ring(p,15,c,3,filled?c:'#e6efdc');ring(p,4,filled?cream:c,1,filled?cream:c);
 }
 function arrow(a,b){
  const angle=Math.atan2(b[1]-a[1],b[0]-a[0]),p=point(a,b,.65);
  line(a,b,'#fff7e3',6);line(a,b,jade,3,[6,10]);
  for(const u of [-.54,.54])line(p,shift(p,-14*Math.cos(angle+u),-14*Math.sin(angle+u)),jade,4);
 }
 function silk(a,b,sag=22,clr=red,width=7){
  const cp=shift(point(a,b,.5),0,sag);
  curve(shift(a,1,4),shift(cp,1,4),shift(b,1,4),'#7544273b',width+1);
  curve(a,cp,b,clr,width);curve(shift(a,0,-1),shift(cp,0,-1),shift(b,0,-1),'#fffad799',width*.25);
 }
 function needle(tip,angle,len){
  ctx.save();ctx.translate(...tip);ctx.rotate(angle);
  const butt=[-len,0];
  line([0,3],[-len+6,3],'#372b2177',7);
  line([0,0],[-len+6,0],'#43505a',7);
  line([-3,-1],[-len+7,-1],'#fffdfa',3);
  ctx.beginPath();ctx.ellipse(...butt,12,5,0,0,Math.PI*2);stroke('#5c584e',4);stroke('#e5d6af',2);
  ctx.restore();
 }
 function eyeNeedle(){
  const sheen=ctx.createLinearGradient(355,0,445,0);
  [[0,'#3c3f45'],[.18,'#e5d0a3'],[.38,'#fffdf8'],[.62,'#858481'],[.85,'#f9eacf'],[1,'#494643']].forEach(s=>sheen.addColorStop(...s));
  ctx.save();ctx.shadowColor='#42291861';ctx.shadowBlur=11;ctx.shadowOffsetX=6;ctx.shadowOffsetY=9;
  begin([400,678]);ctx.bezierCurveTo(393,602,391,469,367,418);ctx.bezierCurveTo(352,376,332,232,400,232);ctx.bezierCurveTo(468,232,448,376,433,418);ctx.bezierCurveTo(409,469,407,602,400,678);ctx.closePath();
  ctx.moveTo(424,350);ctx.ellipse(400,350,24,78,0,0,Math.PI*2);
  ctx.fillStyle=sheen;ctx.fill('evenodd');ctx.shadowColor='transparent';stroke('#665642',2.5);
  ctx.restore();
 }
 function wingOutline(){
  for(const side of [1,-1]){
   begin(quill(0));
   for(let i=0;i<=50;i++)ctx.lineTo(...barb(i/50,side));
   ctx.quadraticCurveTo(324,451,...quill(0));ctx.closePath();ctx.fillStyle='#f8efd096';ctx.fill();stroke('#8860397d',2,[5,7]);
  }
  curve(quill(0),[324,451],quill(1),'#9e8056',4);
 }
 function bundle(i,offset,reveal=1){
  const {n,side}=stitches[i],count=55;
  // One guided pass lays a small row of satin stitches. The player's actual
  // entry offset moves the whole fan, so an opened gap remains in the work.
  for(let k=0;k<Math.ceil(count*reveal);k++){
   const fraction=(k+.5)/count,t=(n+fraction)/4,grain=Math.sin(k*16.82+i*21.4);
   const a=quill(.82*t),o=barb(t,side),bias=.35+.65*Math.sin(fraction*Math.PI);
   const b=shift(o,offset[0]*bias+grain*2.6,offset[1]*bias+grain*2.4);
   const mid=shift(point(a,b,.5),-side*9,14+grain);
   const g=ctx.createLinearGradient(...a,...b);
   const tones=side>0?['#37605b','#7eaa9c','#c9d9ba','#478077']:['#304e5a','#6b94a1','#c3dbd0','#486975'];
   tones.forEach((s,j)=>g.addColorStop([0,.37,.72,1][j],s));
   curve(a,mid,b,'#213e455c',6.7);curve(a,mid,b,g,5.5);
   curve(shift(a,0,-1.6),shift(mid,0,-1.6),shift(b,0,-1.6),grain>.2?'#fff9d9b0':'#e6fcf671',1.65);
   if(k%11===0)curve(a,mid,b,'#fde4ab98',1);
  }
 }
 function stem(){
  curve(quill(-.12),[301,435],quill(1),'#5f411c9e',9);
  curve(quill(-.12),[301,435],quill(1),'#e2bc77',6);
  curve(quill(-.12),[301,435],quill(1),'#fff9da',2);
 }
 function bridge(k){
  const p=back[k],a=shift(p,-16,-60),b=shift(p,17,60);
  for(let i=-10;i<=10;i+=4)silk(shift(a,i,0),shift(b,i,0),-4,i%3?'#486c65':'#739b88',6);
  ring(a,4,'#654530',1,'#563d2a');ring(b,4,'#654530',1,'#563d2a');
 }
 return {line,curve,ring,label,marker,arrow,silk,needle,eyeNeedle,wingOutline,bundle,stem,bridge};
}
globalThis.createEmbroideryGate=function({wrap,video,on,isPaused=()=>false,beforeEnter}){
 const ui=wrap?.querySelector('.embroidery-game');if(!ui||!video)return null;
 const get=s=>ui.querySelector(s),canvas=get('.emb-stitches'),ctx=canvas.getContext('2d'),art=paint(ctx);
 const start=get('.emb-start'),next=get('.emb-continue'),undo=get('.emb-undo'),hint=get('.emb-hint'),status=get('.emb-status'),count=get('.emb-count');
 const steps=Array.from(ui.querySelectorAll('.emb-steps span')),cue=196;
 const reduced=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const base=document.createElement('canvas');base.width=base.height=800;
 const cache=base.getContext('2d'),fixed=paint(cache);
 for(const ink of [ctx,cache]){ink.lineCap='round';ink.lineJoin='round';}
 let visible=false,passed=false,state='ready',phase='thread',disposed=false,raf=0,fade=0;
 let sewn=[],crossed=0,drag=null,lifted=false,cursor=spool,tip=spool,velocity=[0,0],misses=0;
 let elapsed=0,last=0,tween=null,moveStart=spool,lastHit=0;
 const anchors=()=>phase==='thread'?[spool,eye,tail]:phase==='tuck'?back:[stitches[sewn.length].from,stitches[sewn.length].to];
 const origin=()=>anchors()[crossed];
 const goal=()=>anchors()[crossed+1];
 const playable=()=>visible&&!disposed&&!passed&&state==='playing'&&!isPaused()&&!tween;
 const sound=kind=>globalThis.storySound?.feedback?.('qte-'+kind);
 const radius=()=>Math.min(56,Math.max(32,17*800/(canvas.getBoundingClientRect().width||400)));
 const place=p=>{cursor=p;tip=p;velocity=[0,0];};
 function statusText(text){if(status.textContent!==text)status.textContent=text;}
 function message(text){
  const win=state==='success',ready=state==='ready',thread=phase==='thread',sewing=phase==='stitch',step=thread?0:sewing?1:2;
  ui.dataset.phase=phase;ui.dataset.guide=win?'win':lifted||tween?'stitch':'idle';
  start.hidden=!ready;next.hidden=!win;undo.hidden=!sewn.length||win||ready||!!tween||lifted;
  get('.emb-keys').hidden=win||ready;
  get('.emb-title').textContent=win?'鹤羽成绣':ready?'一针生羽':thread?'引丝入眼':sewing?'顺羽铺丝':'绷背藏线';
  steps.forEach((el,i)=>el.className=win||i<step?'done':i===step?'on':'');
  hint.textContent=win?'恭喜，寿礼小样绣好了':ready?'替寿礼绣一片鹤羽':thread?(crossed?'向右拉出线头':'把红线穿过针眼'):sewing?'从红针尖拖到青圈，松手落针':'将线尾穿到两道针脚下';
  count.textContent=win?'针脚贴合度  '+ui.dataset.mastery+' / 100':ready?'穿线、绣羽，再翻面收线':thread?(crossed?'已穿入  ·  再拉一段':'对准针眼  ·  向右引线'):sewing?'已绣  '+sewn.length+' / 8  束羽丝':'已藏入  '+crossed+' / 2  道针脚';
  statusText(text||(win?ui.dataset.verdict:ready?'沈绣娘递来一方绣绷。正面要顺着羽势，背面的线尾也得藏好。':thread?(crossed?'针眼已穿过，顺势拉至右侧青圈。':'按住左边的红线头，从针眼正中穿过，拉到右边青圈。'):sewing?'落针越贴近圈心，羽丝就越齐整。偏了可以拆一针。':'在背面从左向右拖动针尖，依次钻过两道短线。'));
  canvas.tabIndex=win||ready?-1:0;
  canvas.setAttribute('aria-label',win?'完成的鹤羽绣样':hint.textContent+'。'+count.textContent+'。方向键移动，空格或回车确认，退格键拆针。');
  ui.dataset.state=state;
 }
 function refresh(){
  cache.clearRect(0,0,800,800);
  if(phase==='thread'){
   fixed.eyeNeedle();fixed.label([400,173],'针眼',jade);
   fixed.curve([400,199],[400,205],[400,218],jade,3);
   fixed.label([193,275],'线头',red);fixed.label([622,276],'拉至此处',jade);
   return;
  }
  if(phase==='tuck'){
   fixed.label([400,203],'绣  绷  ·  背  面',jade);
   for(let k=0;k<7;k++){
    const p=[266+k*43,570-k*10];fixed.silk(p,shift(p,24,-31),-2,'#678a80',5);
   }
   fixed.bridge(1);fixed.bridge(2);return;
  }
  if(phase!=='done')fixed.wingOutline();
  sewn.forEach((item,i)=>fixed.bundle(i,item.offset));fixed.stem();
 }
 function looseThread(end){
  const lag=Math.min(90,Math.hypot(...velocity)*.016);
  const slack=(1-clamp(dist(origin(),end)/Math.max(1,dist(origin(),goal()))))*82+lag;
  if(phase==='thread'){
   art.curve([135,546],[85,561],[148,586],'#a1382d',7);
   art.curve([135,546],[201,526],[178,584],'#a1382d',6);
   art.curve([148,586],[293,628],[230,507],'#a1382d',7);
   art.curve([230,507],[112,478],[161,401],'#a1382d',7);
   if(!crossed)art.silk([161,401],end,slack-30);
   else{
    art.silk([161,401],eye,33+lag*.4);art.silk(eye,end,slack*.38);
    // The left metal rim is in front of the red filament at the eye.
    ctx.save();ctx.beginPath();ctx.rect(347,260,35,180);ctx.clip();art.eyeNeedle();ctx.restore();
   }
  }else if(phase==='tuck'){
   const p=[back[0],...back.slice(1,crossed+1),end];
   for(let i=1;i<p.length;i++)art.silk(p[i-1],p[i],i===p.length-1?slack*.3:4);
   for(let i=1;i<=crossed;i++)art.bridge(i);
  }else if(dist(end,origin())>3)art.silk(origin(),end,slack,.5<sewn.length%2?'#335c70':'#19574f',7);
 }
 function draw(){
  ctx.clearRect(0,0,800,800);
  ctx.drawImage(base,0,0);
  if(phase==='done')return;
  const pulse=reduced?.3:(Math.sin(elapsed*.005)+1)/2;
  if(tween){
   const progress=tween.t,sm=progress*progress*(3-2*progress);
   if(tween.kind==='pull'){
    const p=shift(tween.from,sm*35,10*sm-15*Math.sin(sm*Math.PI));
    looseThread(p);art.ring(p,8,cream,2,red);
    if(progress>.48){ctx.save();ctx.globalAlpha=(progress-.48)/.52;ctx.fillStyle='#ffefcf';ctx.beginPath();ctx.arc(400,400,352,0,2*Math.PI);ctx.fill();ctx.restore();}
    return;
   }
   if(tween.kind==='seat'){
    const {from}=stitches[sewn.length],p=tween.from;
    art.bundle(sewn.length,tween.offset,sm);art.stem();
    art.silk(from,p,Math.sin(sm*Math.PI)*24*(1-sm),'#255749',5*(1-sm)+1);
    ctx.save();ctx.globalAlpha=1-sm;art.needle(p,-.82+sm*.65,105*(1-sm)+5);ctx.restore();
    return;
   }
   if(tween.kind==='turn'){
    ctx.clearRect(0,0,800,800);ctx.save();ctx.translate(400,400);ctx.scale(Math.abs(Math.cos(sm*Math.PI)),1);ctx.drawImage(base,-400,-400);ctx.restore();return;
   }
   if(tween.kind==='travel'){
    const p=shift(point(tween.from,origin(),sm),0,-Math.sin(sm*Math.PI)*40);
    const angle=-.72+Math.sin(sm*Math.PI)*.45;
    const eyePos=shift(p,-111*Math.cos(angle),-111*Math.sin(angle));
    art.silk(eyePos,shift(eyePos,-84*(1-sm),43*(1-sm)),54*(1-sm),red,4);
    art.needle(p,angle,111);return;
   }
   if(tween.kind==='settle'){looseThread(point(tween.from,origin(),sm));return;}
  }
  const target=goal();
  art.arrow(origin(),target);
  if(phase==='thread'&&!crossed)art.arrow(shift(eye,42,0),tail);
  if(phase==='tuck'){
   for(let i=crossed+1;i<3;i++) art.arrow(back[i],back[i+1]);
   art.marker(back[3],false,pulse);
   for(let i=crossed+1;i<3;i++)art.ring(back[i],12,cream,3,jade);
  }
  looseThread(tip);
  if(phase==='thread'&&!crossed){art.marker(tail,false,0);art.ring(eye,17,jade,3);}
  else if(phase!=='tuck')art.marker(target,false,pulse);
  if(!lifted||dist(tip,origin())<9)art.marker(origin(),true,pulse);
  if(phase!=='thread'){
   const ang=phase==='tuck'?-.26:stitches[sewn.length].side===1?-.55:-2.3;
   art.needle(tip,ang,103);
  }
  if(lifted){
   art.ring(tip,12,cream,3,red);
   if(dist(cursor,target)<radius())art.ring(target,37,jade,4);
  }
 }
 function animate(kind,duration,from,done,offset){
  tween={kind,duration:reduced?1:duration,from,done,offset,t:0,at:elapsed};
  ui.dataset.guide='stitch';undo.hidden=true;queue();
 }
 function queue(){if(!raf&&visible&&!disposed&&state==='playing')raf=requestAnimationFrame(frame);}
 function frame(now){
  raf=0;if(disposed||!visible||state!=='playing')return;
  const ms=last?clamp(now-last,0,45):16;last=now;
  if(isPaused()){queue();return;}
  elapsed+=ms;
  if(tween){
   tween.t=clamp((elapsed-tween.at)/tween.duration);
   if(tween.kind==='turn'&&tween.t>=.5&&!tween.flipped){tween.flipped=true;phase=tween.from;refresh();}
   if(tween.t===1){const fn=tween.done;tween=null;fn();if(tween)queue();}
  }else if(lifted){
   // Analytic critically-damped spring: stable over dropped frames and on mobile.
   const dt=ms/1000,w=40,decay=Math.exp(-w*dt);
   tip=tip.map((p,i)=>{const dx=p-cursor[i],b=velocity[i]+w*dx;velocity[i]=(velocity[i]-w*b*dt)*decay;return reduced?cursor[i]:cursor[i]+(dx+b*dt)*decay;});
  }
  draw();queue();
 }
 function reset(){
  if(raf)cancelAnimationFrame(raf);raf=0;last=elapsed=0;drag=tween=null;lifted=false;passed=false;state='ready';phase='thread';
  crossed=misses=0;sewn=[];place(spool);delete ui.dataset.mastery;delete ui.dataset.verdict;
  delete ui.dataset.transition;message();refresh();draw();
 }
 function enter(){
  if(disposed||passed)return false;if(beforeEnter?.())return true;
  video.pause();
  if(!visible){visible=true;ui.hidden=false;reset();start.focus({preventScroll:true});}
  if(video.duration>cue&&Math.abs(video.currentTime-cue)>.15){try{video.currentTime=cue;}catch{}}
  return true;
 }
 function finish(){
  state='success';phase='done';lifted=false;drag=null;
  const accuracy=sewn.reduce((sum,x)=>sum+x.quality,0)/sewn.length;
  const score=Math.round(clamp(accuracy-Math.min(misses,5)*.012,0,1)*100);
  ui.dataset.mastery=String(score);
  ui.dataset.verdict=score>=91?'羽丝贴着羽轴铺开，绣背也没有拖出长线。':score>=78?'羽梢略有参差。下次让针尖再靠近青圈中心，接缝会更密。':'几处羽丝疏密不同。沿着羽轴看相邻针脚，缝隙就是下一针可补的地方。';
  refresh();draw();message();sound('win');next.focus({preventScroll:true});
 }
 function setPhase(to){
  phase=to;crossed=0;lifted=false;place(origin());refresh();message();draw();
 }
 function fail(text){
  misses++;sound('miss');ui.dataset.guide='oops';statusText(text);lifted=false;drag=null;
  animate('settle',250,tip,()=>{place(origin());message(text);});
 }
 function seat(){
  const p=cursor,from=origin(),to=goal(),gap=dist(p,to),allow=radius()*(sewn.length<4?1.07:.93);
  if(gap>allow){fail('这一针还没落进青圈。沿着指引再试，前面的针脚都在。');return;}
  const drift=dist(from,p)>0?Math.max(0,(lastHit-dist(from,p))/dist(from,to)):0;
  const offset=[(p[0]-to[0])*.55,(p[1]-to[1])*.55];
  const quality=clamp(1-.4*Math.pow(gap/allow,1.24)-Math.min(.16,.36*drift));
  sound('step');lifted=false;
  animate('seat',335,p,()=>{
   sewn.push({offset,quality});refresh();
   if(sewn.length===stitches.length){animate('turn',560,'tuck',()=>setPhase('tuck'));return;}
   place(origin());animate('travel',225,p,()=>message(quality>.885?'针脚贴合，羽丝顺了。接着绣下一束。':'羽梢略偏，想重新落针可以拆回上一束。'));
  },offset);
 }
 function move(p){
  const prev=cursor;lastHit+=dist(prev,p);cursor=p;
  if(phase==='stitch')return;
  const sequence=anchors();
  while(crossed<sequence.length-2){
   const joint=sequence[crossed+1];
   if(!crosses(prev,p,joint,phase==='thread'?41:49)&&dist(p,joint)>(phase==='thread'?27:30))break;
   crossed++;sound('beat');message();lastHit=0;
  }
 }
 function release(){
  if(phase==='stitch'){seat();return;}
  const path=anchors(),lastP=path[path.length-1];
  if(crossed===path.length-2&&dist(cursor,lastP)<=radius()+12){
   sound('step');lifted=false;
   if(phase==='thread')animate('pull',310,cursor,()=>{setPhase('stitch');animate('travel',330,eye,()=>message());});
   else animate('turn',580,'done',finish);
  }else if(crossed&&dist(origin(),cursor)<radius()+44){
   lifted=false;place(origin());message(phase==='thread'?'线头已经进眼。再按住红点，向右拉到青圈。':'线尾已经压住。接着拖到下一处青圈。');
  }else fail(phase==='thread'?(crossed?'从针眼处重新捏住线头，拖到右侧青圈。':'线头擦过了针眼。沿着中间的箭头横穿过去。'):'线尾要从短针脚下面穿过。顺着箭头，从红点继续。');
 }
 function lift(){
  lifted=true;place(origin());lastHit=0;sound('beat');message('已提起。向青圈移动，松手或再点一次落针。');
 }
 function coords(e){
  const r=canvas.getBoundingClientRect();
  return [clamp((e.clientX-r.left)/r.width,0,1)*800,clamp((e.clientY-r.top)/r.height,0,1)*800];
 }
 function cancel(){
  if(drag===null&&!lifted)return;
  drag=null;lifted=false;place(origin());message('针已放回原位。随时可以接着绣。');draw();
 }
 function unpick(){
  if(!playable())return;
  if(lifted){cancel();return;}
  if(!sewn.length)return;
  sewn.pop();setPhase('stitch');message('已拆回上一束。靠近青圈中心再落针。');canvas.focus({preventScroll:true});
 }
 on(start,'click',()=>{
  if(state!=='ready'||!visible||disposed||isPaused())return;
  state='playing';setPhase('thread');canvas.focus({preventScroll:true});queue();
 });
 on(canvas,'pointerdown',e=>{
  if(!playable()||drag||e.isPrimary===false||(e.button!=null&&e.button!==0))return;
  e.preventDefault();canvas.focus({preventScroll:true});
  const p=coords(e),picked=lifted;
  if(!lifted&&dist(p,origin())>radius()+21){statusText(phase==='thread'?'先捏住红色线头，再向右引线。':'先按住红色针尖，再向青圈拖动。');return;}
  if(!picked)lift();
  drag={id:e.pointerId,p,picked};moveStart=p;
  try{canvas.setPointerCapture?.(e.pointerId);}catch{}
 });
 on(canvas,'pointermove',e=>{
  if(!playable()||!lifted||!drag||drag.id!==e.pointerId)return;
  e.preventDefault();move(coords(e));
 });
 on(canvas,'pointerup',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const picked=drag.picked;drag=null;
  if(!playable()){cancel();return;}
  const p=coords(e);
  if(!picked&&dist(p,moveStart)<13&&lastHit<20){place(origin());message('已捏住，点青圈即可，也可以继续拖动。');return;}
  move(p);release();
 });
 for(const k of ['pointercancel','lostpointercapture'])on(canvas,k,e=>{if(drag&&drag.id===e.pointerId)cancel();});
 on(canvas,'blur',()=>{if(lifted)cancel();});
 on(canvas,'keydown',e=>{
  if(!playable()||drag)return;
  const dirs={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowUp:[0,-1]},d=dirs[e.key];
  if(d){
   e.preventDefault();if(!lifted)lift();
   const step=e.shiftKey?5:20;move([clamp(cursor[0]+d[0]*step,0,800),clamp(cursor[1]+d[1]*step,0,800)]);
   const dx=goal()[0]-cursor[0],dy=goal()[1]-cursor[1];
   statusText(dist(cursor,goal())<radius()?'已到青圈，按空格确认。':'针尖往'+(Math.abs(dx)>Math.abs(dy)?(dx>0?'右':'左'):(dy>0?'下':'上'))+'移动。按住 Shift 可微调。');
  }else if([' ','Enter','Escape','Backspace'].includes(e.key)){
   e.preventDefault();if(e.repeat)return;
   if(e.key==='Escape')cancel();else if(e.key==='Backspace')unpick();else if(lifted)release();else lift();
  }
 });
 on(undo,'click',unpick);
 on(next,'click',()=>{
  if(state!=='success'||!visible||disposed||fade||isPaused())return;
  ui.dataset.transition='out';
  fade=setTimeout(()=>{
   fade=0;delete ui.dataset.transition;
   if(disposed||isPaused())return;
   passed=true;visible=false;ui.hidden=true;video.play().catch(()=>{});
  },reduced?0:370);
 });
 function check(){
  if(disposed)return;
  if(passed&&video.currentTime<cue-.25&&!video.ended){visible=false;ui.hidden=true;reset();}
  if(!passed&&(visible||video.currentTime>=cue||video.ended))enter();
 }
 ['loadedmetadata','timeupdate','seeking','seeked','play','ended'].forEach(e=>on(video,e,check));
 return {block:enter,snapshot(){return {cue,completed:passed||state==='success',active:visible&&!passed&&state!=='success'};},
  restore(saved){if(saved?.completed===true){if(raf)cancelAnimationFrame(raf);raf=0;tween=null;passed=true;visible=false;state='success';ui.hidden=true;}},
  cleanup(){disposed=true;visible=false;drag=tween=null;if(raf)cancelAnimationFrame(raf);if(fade)clearTimeout(fade);}};
};
})();

(function () {
'use strict';
// Each cue is a body-rod position, a sleeve angle and a percussion pattern.
// Coordinates refer to the unscaled lamp screen, including the carved border.
const plays={
 '坚持守旧':{name:'旧调 · 拜台',intro:'循着老戏的锣鼓，稳稳拜一回台。',bpm:84,
  poses:[['上场',839,670,22,2],['作揖',950,775,-16,2],['起势',1060,631,35,3],['亮相',871,659,63,2]]},
 '新旧相兼':{name:'新声 · 问月',intro:'用老身段，演一折追月的新戏。',bpm:92,
  poses:[['探步',862,712,20,2],['望月',982,618,67,3],['回袖',820,741,-14,2],['揽月',1018,642,44,3]]},
 '推陈出新':{name:'急板 · 逐风',intro:'脚步追风，水袖要赶上变化的鼓点。',bpm:102,
  poses:[['迎风',812,646,53,2],['拂袖',1050,758,-11,3],['追风',870,625,66,1],['定场',989,700,9,2]]}
};
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const lerp=(a,b,f)=>a+(b-a)*f;
const blend=(a,b,f)=>({x:lerp(a.x,b.x,f),y:lerp(a.y,b.y,f),a:lerp(a.a,b.a,f)});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const home=()=>({x:1080,y:670,a:-19});
const rad=Math.PI/180;
const names=['身','手','锣'];
const physical=p=>{
 const shoulder={x:p.x-69,y:327+(p.y-670)*.32},bow=(670-p.y)*.202;
 const t=(p.a+bow)*rad,dx=-204,dy=57;
 const wrist={x:shoulder.x+dx*Math.cos(t)-dy*Math.sin(t),y:shoulder.y+dx*Math.sin(t)+dy*Math.cos(t)};
 return {shoulder,bow,wrist,handle:{x:wrist.x-37,y:wrist.y+262}};
};
const address=(p,part)=>part===0?{x:p.x,y:p.y}:physical(p).handle;
// Invert the arm turn along the hand-rod's vertical sweep. Keep the sleeve
// hinged even if the pointer leaves the track instead of stretching the art.
function findRaise(p,y){
 let lo=-23,hi=72;
 for(let i=0;i<12;i++){
  const mid=(lo+hi)/2;if(physical({...p,a:mid}).handle.y>y)lo=mid;else hi=mid;
 }
 return (lo+hi)/2;
}
globalThis.createShadowGate=function({wrap,video,on,isPaused,beforeEnter}){
 const ui=wrap?.querySelector('.shadow-game');if(!ui||!video)return null;
 const q=s=>ui.querySelector('.shadow-'+s);
 const scene=q('scene'),puppet=q('puppet'),ghost=q('ghost'),stem=q('stem'),wire=q('wire'),target=q('target');
 const grips=[q('body-grip'),q('hand-grip')],meter=q('meter'),gong=q('gong'),again=q('demo');
 const start=q('start'),next=q('next'),replay=q('replay'),curtain=q('curtain'),hint=q('hint'),feedback=q('feedback');
 const path=q('path'),dashes=q('dashes'),arrow=q('arrow'),combo=q('combo'),caption=q('caption');
 const cue=Number(ui.dataset.cue),play=plays[wrap.dataset?.chapter]||plays['新旧相兼'];
 const paused=()=>isPaused?.()||false, sound=name=>globalThis.storySound?.feedback?.(name);
 let passed=false,visible=false,state='ready',step=0,part=0,drag=null,observer=null,disposed=false,transition=null;
 let desired=home(),shown=home(),clock=0,record=[],segment=0,elapsed=0,animation=null,grading=[],hits=0,misses=0,slips=0,beat=0,lastBeat=-1,armed=true,focusAfter=null;
 let last=0,lastCue='',timer=null;
 const free=q('free'),take=q('take'),review=q('review'),redo=q('redo'),duration=q('duration');
 let improv=false,armedTake=false,finishedTake=false,takeTime=0,recorded=0,thump=0;
 const freeLimit=15;
 // Follow through: a quick change of direction leaves a little weight in the sleeve.
 let sway=0,rate=0,leadIn=null;
 function follow(dt){
  if(reduce){sway=rate=0;return {...desired};}
  const p=blend(shown,desired,1-Math.exp(-dt*24));
  const target=clamp((p.x-shown.x)*.017/Math.max(.005,dt)+(p.y-shown.y)*.007/Math.max(.005,dt),-5.2,5.2);
  for(let left=dt;left>0;left-=.008){
   const h=Math.min(left,.008);
   rate+=((target-sway)*190-18*rate)*h;sway+=rate*h;
  }
  p.a=lerp(shown.a,desired.a+sway,1-Math.exp(-dt*21));
  return p;
 }
 const freeLive=()=>improv&&!finishedTake&&state==='free'&&visible&&!disposed&&!paused()&&transition===null&&takeTime<freeLimit;
 const reduce=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const now=()=>globalThis.performance?.now?.()??Date.now();
 const current=()=>play.poses[step];
 const pose=()=>{const [,x,y,a]=current();return {x,y,a};};
 const goal=()=>part===0?{...pose(),a:desired.a}:pose();
 const live=()=>state==='playing'&&visible&&!disposed&&!paused()&&transition===null;
 const setText=(el,s)=>{if(el.textContent!==s)el.textContent=s;};
 const note=s=>setText(feedback,s);
 const focus=el=>{if(paused())focusAfter=el;else el?.focus({preventScroll:true});};
 function fit(){
  const r=ui.getBoundingClientRect();if(!r.width||!r.height)return;
  const w=Math.min(r.width,r.height*1440/1024);
  scene.style.width=w+'px';scene.style.height=w*1024/1440+'px';
  ui.dataset.tall=r.height>=w*.7112+268?'yes':'no';
 }
 function place(el,p){el.style.left=p.x/14.4+'%';el.style.top=p.y/10.24+'%';}
 function attach(el,a,b){
  const h=distance(a,b)/.856;
  place(el,a);el.style.height=h/10.24+'%';el.style.width=h/28.8+'%';
  el.style.setProperty('--rod',Math.atan2(a.x-b.x,b.y-a.y)/rad+'deg');
 }
 function dress(el,p,g){
  place(el,g.shoulder);el.style.setProperty('--bow',g.bow+'deg');el.style.setProperty('--raise',p.a+'deg');
 }
 function paint(){
  const g=physical(shown);
  dress(puppet,shown,g);attach(stem,g.shoulder,shown);attach(wire,g.wrist,g.handle);
  place(grips[0],shown);place(grips[1],g.handle);
  scene.style.setProperty('--lamp-x',(g.shoulder.x-130)/11.8+'%');
  if(target.hidden)return;
  const t=goal(),b=address(t,part),a=address(shown,part);
  dress(ghost,t,physical(t));place(target,b);
  const len=distance(a,b),dx=(b.x-a.x)/(len||1),dy=(b.y-a.y)/(len||1);
  const near=len<107;
  path.hidden=near;path.style.display=near?'none':'block';
  if(!near){
   const x=b.x-57*dx,y=b.y-57*dy;
   dashes.setAttribute('d','M'+(a.x+50*dx)+' '+(a.y+50*dy)+' L'+x+' '+y);
   arrow.setAttribute('d','M'+(x-14*dx+10*dy)+' '+(y-14*dy-10*dx)+' L'+x+' '+y+' L'+(x-14*dx-10*dy)+' '+(y-14*dy+10*dx));
  }
  setText(target,names[part]);
 }
 function mark(){
  const children=q('steps').querySelectorAll('span');
  children.forEach((el,i)=>{el.dataset.mark=i<step||state==='success'?'done':i===step?'active':'';setText(el,(i<step||state==='success'?'✓ ':'')+play.poses[i][0]);});
 }
 function direction(){
  const a=address(desired,part),b=address(goal(),part),dx=b.x-a.x,dy=b.y-a.y;
  const h=Math.abs(dx)>28?(dx>0?'右':'左'):'',v=Math.abs(dy)>26?(dy>0?'下':'上'):'';
  return part===1?(v||''):(h+v);
 }
 function instruction(){
  const dir=direction();
  if(part<2)return dir?'把「'+names[part]+'」杆往'+dir+'拖，落进青圈再松手。':'杆柄对准青圈，松手定住。';
  return '听完'+['','一','两','三'][current()[4]]+'声鼓，光圈合拢时敲锣。';
 }
 function render(){
  ui.dataset.free=improv?'yes':'no';ui.dataset.state=state;ui.dataset.act=String(step+1);ui.dataset.rod=names[part];
  const intro=state==='ready',win=state==='success',demo=state==='demo',movie=state==='replay',frozen=state==='settle';
  const moving=state==='playing'||demo,placing=moving&&part<2;
  curtain.hidden=!(intro||win);start.hidden=free.hidden=!intro;
  q('steps').hidden=improv;take.hidden=!improv||movie;next.hidden=replay.hidden=!win;
  q('instruction').hidden=intro||win;
  q('console').hidden=intro||win;
  target.hidden=ghost.hidden=!placing;path.style.display=placing?'block':'none';
  grips.forEach((el,i)=>{
   el.hidden=!placing&&state!=='free';el.disabled=state!=='free'&&(state!=='playing'||i!==part);
   el.dataset.lit=i===part||improv?'yes':'no';
  });
  meter.hidden=gong.hidden=state!=='free'&&(!moving||part!==2);if(improv)meter.dataset.now='no';
  combo.hidden=!(hits>0&&placing&&!demo);
  if(!combo.hidden)setText(combo,'已合拍 '+hits+' / 4');
  setText(q('kicker'),play.name+'　'+(step+1)+' / 4');
  setText(hint,movie?'回看 · '+current()[0]:frozen?'好！':(demo?'示范':' '+current()[0])+' · '+(part===0?'走位':part===1?'运袖':'合拍'));
  setText(again,movie?'结束回看':demo?'我来试试':part===2?'再听一遍':'看示范');
  again.disabled=frozen;
  setText(q('note'),movie?'刚才的操杆轨迹 · 原样回演':part===2?'点锣或按空格 · 错过可等下一拍':'拖动亮起的圆柄，或用方向键微调 · 不必赶时间');
  if(intro||win){
   setText(caption,'海宁皮影 · '+play.name);setText(q('title'),win?'满堂喝彩':'掌灯开戏');
   setText(q('copy'),win?ui.dataset.mastery+' 分 · '+ui.dataset.verdict:play.intro+'拖身杆走位，提手杆运袖。每一式摆好，敲锣定场。');
  }else if(movie)note('听，锣鼓又响起来了。');
  else if(demo)note('看杆柄走向青圈，影偶就会跟着动。');
  else if(!frozen)note(instruction());
  if(improv){
   setText(q('kicker'),'灯下 · 自由操演');
   setText(hint,movie?'我的一折':'即兴一折');
   setText(again,movie?'停止回看':'回到开场');
   setText(q('note'),movie?'你的身段与锣声 · 原样回演':'动杆开始录制 · 最长 15 秒 · 此处只练习');
   if(!movie){setText(q('cue'),'点锣添彩');note('左右移身，上下挥袖。动杆就录，随时回看。');updateTake();}
   else note('这一折，由你自编自演。');
  }
  mark();paint();
 }
 function updateTake(){
  setText(duration,(armedTake?'录制 ':'')+Math.floor(takeTime)+' / '+freeLimit+' 秒');
  review.disabled=record.length<2;redo.disabled=!armedTake&&takeTime===0&&!finishedTake;
 }
 function freeScene(){
  reset();improv=true;state='free';render();focus(grips[0]);
 }
 function armTake(){
  if(!armedTake){armedTake=true;recordPose();updateTake();}
 }
 function leaveFree(){
  reset();render();focus(start);
 }
 function freeTick(dt){
  if(!armedTake)return;
  const prev=takeTime;takeTime=Math.min(freeLimit,takeTime+dt);
  const eased=follow(dt);
  if(thump>0&&!reduce){thump=Math.max(0,thump-dt);eased.a+=Math.sin(thump/.3*Math.PI)*4*(1-Math.exp(-dt*21));}
  if(Math.hypot(eased.x-shown.x,eased.y-shown.y,eased.a-shown.a)>.001){shown=eased;paint();}
  if(takeTime-recorded>=.032||takeTime===freeLimit)recordPose();
  if(Math.floor(takeTime)!==Math.floor(prev)||review.disabled&&record.length>1)updateTake();
  if(takeTime>=freeLimit){
   finishedTake=true;armedTake=false;drag=null;grips.forEach(el=>el.disabled=true);gong.disabled=true;
   note('一折录好了，点回看欣赏，或重录一折。');setText(q('cue'),'已录满');updateTake();focus(review);
  }
 }
 function recordPose(hit=false){
  if(improv){
   if(record.length>=720)return;
   recorded=clock=takeTime;record.push({...shown,step:0,t:clock,hit});return;
  }
  const p=record[record.length-1],dist=p?Math.hypot(p.x-shown.x,p.y-shown.y,p.a-shown.a):1;
  if(!hit&&dist<.3)return;
  // Idle thinking time and failed beats are not empty stretches in replay.
  clock+=p?clamp((now()-p.at)/1000,.012,.083):0;
  record.push({...shown,step,at:now(),t:clock,hit});
  // The gesture on the gong is recorded on the same clock as the other poses.
  if(record.length>2400)record=record.filter((v,i)=>v.hit||i%2===0||i===record.length-1);
 }
 function reset(){
  improv=armedTake=finishedTake=false;gong.disabled=false;takeTime=recorded=thump=0;
  sway=rate=0;leadIn=null;desired=home();shown=home();state='ready';part=step=elapsed=clock=hits=misses=slips=beat=0;
  grading=[];record=[];lastBeat=-1;animation=drag=focusAfter=null;
  delete ui.dataset.mastery;delete ui.dataset.verdict;
 }
 function fade(fn){
  if(transition!==null)return;
  ui.dataset.fading='yes';transition=setTimeout(()=>{transition=null;delete ui.dataset.fading;if(!disposed)fn();},reduce?0:290);
 }
 function playStep(){
  animation=null;state='playing';beat=0;lastBeat=-1;armed=true;lastCue='';elapsed=0;
  render();if(part===2)rhythm(0);
  focus(part===2?gong:grips[part]);
 }
 function demo(){
  if(part===2){beat=0;lastBeat=-1;lastCue='';armed=true;rhythm(0);return;}
  animation={from:{...desired},to:goal()};drag=null;state='demo';elapsed=0;render();focus(again);
 }
 function endDemo(){shown={...desired};playStep();}
 function judgeRelease(point){
  if(!live()||part>1)return;
  const a=address(desired,part),b=address(goal(),part),gap=distance(a,b);
  const tolerance=Math.max(part===0?40:37,Math.min(55,15*1440/scene.getBoundingClientRect().width));
  if(gap<=tolerance&&(!point||distance(b,point)<(part===0?65:135))){
   grading.push(Math.max(0,1-gap/(tolerance*2)));desired=goal();
   state='settle';elapsed=0;render();note(part===0?'身段稳了，接着运袖。':'手势到了，准备听鼓。');sound('qte-step');
  }else{
   slips++;note(gap<=tolerance?'握住杆柄，在青圈内松手。':'还差一点。'+instruction());
   sound('qte-miss');
  }
 }
 function input(dx,dy,base,rod=part){
  if(rod===0){desired.x=clamp(base.x+dx,improv?697:774,1130);desired.y=clamp(base.y+dy,585,779);}
  else desired.a=findRaise(base,address(base,1).y+dy);
 }
 grips.forEach((el,i)=>{
  on(el,'pointerdown',e=>{
   if(!(freeLive()||live()&&i===part)||drag||e.button>0)return;
   if(improv)armTake();
   const r=scene.getBoundingClientRect();if(!r.width||!r.height)return;
   e.preventDefault();drag={id:e.pointerId,el,base:{...desired},x:e.clientX,y:e.clientY,sx:1440/r.width,sy:1024/r.height};
   try{el.setPointerCapture?.(e.pointerId);}catch{}
  });
  function move(e,drop){
   if(drag?.el!==el||drag.id!==e.pointerId)return;
   if(!live()&&!freeLive()){drag=null;return;}
   const dx=(e.clientX-drag.x)*drag.sx,dy=(e.clientY-drag.y)*drag.sy;
   if(!Number.isFinite(dx+dy))return;
   const a=address(drag.base,i);input(dx,dy,drag.base,i);
   if(improv){if(drop)drag=null;return;}
   const gap=distance(address(desired,part),address(goal(),part));
   if(gap<=35)note('对上了，松手定住。');
   else if(drop===false)note(instruction());
   if(drop){drag=null;judgeRelease({x:a.x+dx,y:a.y+dy});}
  }
  on(el,'pointermove',e=>move(e,false));on(el,'pointerup',e=>move(e,true));
  for(const k of ['pointercancel','lostpointercapture'])on(el,k,e=>{if(drag?.id===e.pointerId)drag=null;});
  on(el,'keydown',e=>{
   if(!(freeLive()||live()&&i===part)||drag||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
   if(improv)armTake();
   e.preventDefault();e.stopPropagation?.();
   const dx=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0,dy=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0;
   const n=e.shiftKey?6:18;
   input(dx*n,(i===1?dy||dx:dy)*n,{...desired},i);if(improv)return;
   const a=address(desired,part),b=address(goal(),part);
   if(distance(a,b)<=15)judgeRelease();else note('方向键往'+(direction()||(Math.abs(b.x-a.x)>Math.abs(b.y-a.y)?b.x>a.x?'右':'左':b.y>a.y?'下':'上'))+'微调。');
  });
 });
 function rhythm(dt){
  const n=current()[4],period=60/play.bpm,window=Math.min(.47,.29+misses*.05),goal=(n+.36)*period,cycle=goal+.92;
  beat+=dt;if(beat>=cycle){beat%=cycle;lastBeat=-1;armed=true;lastCue='';}
  const left=goal-beat,drum=Math.floor(beat/period-.36+1e-8),open=Math.abs(left)<=window;
  if(drum>=0&&drum<n&&drum!==lastBeat){lastBeat=drum;sound('shadow-drum');}
  meter.dataset.now=open?'yes':'no';
  meter.style.setProperty('--ring',String(1+clamp(left,-.52,goal)*.66/goal));
  const cue=open?'此刻敲锣':left<0?'再听一轮':drum<0?'预备':('咚 '.repeat(drum+1).trim());
  if(cue!==lastCue){lastCue=cue;setText(q('cue'),cue);}
  return {open,left,window};
 }
 function strike(){
  if(freeLive()){armTake();sound('shadow-gong');thump=.3;recordPose(true);updateTake();return;}
  if(!live()||part!==2||!armed)return;
  const r=rhythm(0);armed=false;
  if(r.open){
   grading.push(1-Math.abs(r.left)/r.window*.65);hits++;
   state='settle';elapsed=0;sound('shadow-gong');render();
   note((Math.abs(r.left)<.13?'正中鼓点':'合拍')+' · '+current()[0]+'已成');recordPose(true);
  }else{
   misses++;sound('qte-miss');note((r.left>0?'抢拍了。':'迟了一拍。')+'等下一轮，圈合拢再敲。');
   beat=-.26;lastBeat=-1;lastCue='';meter.dataset.now='no';setText(q('cue'),'再听一轮');
  }
 }
 function win(){
  const grade=Math.max(0,Math.round(grading.reduce((a,b)=>a+b,0)*100/12-Math.min(slips*1.2+misses*3,32)));
  const advise=misses?'锣鼓有快慢，听完鼓点再收势。':slips?'锣鼓合得好，走位时可以再稳些。':'四式一气呵成，落锣有声，收袖有神。';
  ui.dataset.mastery=String(grade);ui.dataset.verdict=play.name+'。'+advise;
  state='success';render();focus(next);
 }
 function beginReplay(){
  state='replay';elapsed=segment=step=0;
  leadIn=reduce?null:{from:{...shown},t:0};
  if(reduce)shown={...record[0]};
  render();focus(again);
 }
 function replayTick(dt){
  if(leadIn){
   const f=clamp((leadIn.t+=dt)/.36,0,1);
   shown=blend(leadIn.from,record[0],f*f*(3-2*f));paint();
   if(f===1)leadIn=null;
   return;
  }
  elapsed+=dt;
  while(segment+1<record.length&&record[segment+1].t<=elapsed){
   const p=record[++segment];if(p.hit)sound('shadow-gong');
   if(step!==p.step){step=p.step;render();}
  }
  const a=record[segment],b=record[segment+1];
  if(!b){shown={...a};paint();if(elapsed>clock+.18)endReplay();return;}
  const f=clamp((elapsed-a.t)/Math.max(.001,b.t-a.t),0,1);
  shown=blend(a,b,f);paint();
 }
 function endReplay(){
  leadIn=null;
  if(improv){state='free';armedTake=false;render();grips.forEach(el=>el.disabled=true);gong.disabled=true;note('想换个身段？点重录，或返回开场。');setText(q('cue'),'回演结束');focus(redo);return;}
  step=play.poses.length-1;part=2;shown={...desired};state='success';render();focus(next);}
 function tick(){
  const t=now(),dt=clamp((t-last)/1000,0,.05);last=t;
  if(!visible||disposed)return;
  if(paused()){drag=null;return;}
  if(focusAfter){focus(focusAfter);focusAfter=null;}
  if(state==='replay'){replayTick(dt);return;}
  if(state==='free'){freeTick(dt);return;}
  if(state==='demo'){
   elapsed+=dt;const f=clamp(elapsed/1.04,0,1),s=f*f*(3-2*f);
   if(elapsed>=1.58){endDemo();return;}
   const back=clamp((elapsed-1.28)/.3,0,1);
   shown=blend(animation.from,animation.to,s*(1-back*back*(3-2*back)));paint();return;
  }
  if(state==='playing'&&part===2){if(!armed&&beat<0&&beat+dt>=0)armed=true;rhythm(dt);return;}
  if(state==='playing'||state==='settle'){
   const gap=Math.hypot(desired.x-shown.x,desired.y-shown.y,desired.a-shown.a);
   if((gap>.001||Math.abs(sway)+Math.abs(rate)>.001)&&part!==2){
    shown=follow(dt);
    paint();recordPose();
   }
   if(state==='settle'){
    elapsed+=dt;
    if(part===2){
     // A restrained dip on the gong. Both arms and rods follow the same joint.
     const lift=reduce?0:Math.sin(Math.PI*clamp(elapsed/.44,0,1));
     shown={x:desired.x,y:desired.y+lift*19,a:desired.a+lift*4};paint();recordPose();
    }
    if(elapsed>=(part===2 ? .68 : .35)){
     sway=rate=0;shown={...desired};recordPose();
     if(part<2){part++;playStep();}
     else if(step===3){sound('qte-win');win();}
     else{step++;part=0;playStep();}
    }
   }
  }
 }
 const useRAF=typeof requestAnimationFrame==='function';
 function renderFrame(){tick();if(timer!==null&&!disposed)timer=requestAnimationFrame(renderFrame);}
 function startClock(){
  if(timer===null){last=now();timer=useRAF?requestAnimationFrame(renderFrame):setInterval(tick,16);}
 }
 function stopClock(){if(timer!==null){if(useRAF)cancelAnimationFrame(timer);else clearInterval(timer);timer=null;}}
 function enter(){
  if(passed||disposed)return false;if(beforeEnter?.())return true;video.pause();
  if(!visible){visible=true;ui.hidden=false;fit();render();focus(start);startClock();}
  if(Math.abs(video.currentTime-cue)>.15){try{video.currentTime=cue;}catch{}}
  return true;
 }
 function check(){
  if(passed&&video.currentTime<cue-.25&&!video.ended){passed=visible=false;reset();stopClock();render();ui.hidden=true;}
  if(!passed&&(visible||video.currentTime>=cue||video.ended))enter();
 }
 q('steps').innerHTML=play.poses.map(([label])=>'<span>'+label+'</span>').join('<i aria-hidden="true"></i>');
 on(start,'click',()=>{if(visible&&state==='ready'&&!paused())fade(()=>{recordPose();playStep();});});
 on(free,'click',()=>{if(visible&&state==='ready'&&!paused())fade(freeScene);});
 on(redo,'click',()=>{if(improv&&state==='free'&&!paused())freeScene();});
 on(review,'click',()=>{if(improv&&state==='free'&&!paused()&&record.length>1&&!drag){
  armedTake=false;finishedTake=true;beginReplay();
 }});
 on(gong,'click',strike);
 on(gong,'keydown',e=>{if(e.repeat&&[' ','Enter'].includes(e.key))e.preventDefault();});
 on(again,'click',()=>{if(paused()||!visible||drag)return;if(state==='demo')endDemo();else if(state==='replay')endReplay();else if(improv)leaveFree();else if(live()){demo();if(part===2)focus(gong);}});
 on(replay,'click',()=>{if(state!=='success'||!visible||paused()||transition!==null||record.length<2)return;beginReplay();});
 on(next,'click',()=>{if(visible&&state==='success'&&!paused())fade(()=>{if(paused())return;passed=true;visible=false;ui.hidden=true;stopClock();video.play().catch(()=>{});});});
 ['loadedmetadata','timeupdate','seeking','seeked','play','ended'].forEach(e=>on(video,e,check));
 if(typeof ResizeObserver!=='undefined'){observer=new ResizeObserver(fit);observer.observe(ui);}
 return {block:enter,skipDemo(){if(state==='demo'&&!paused())endDemo();},
  snapshot(){const done=passed||state==='success'||state==='replay'&&!improv;return{cue,completed:done,active:visible&&!done};},
  restore(saved){if(saved?.completed===true){passed=true;visible=false;state='success';ui.hidden=true;stopClock();}},
  cleanup(){disposed=true;drag=null;stopClock();observer?.disconnect();if(transition!==null)clearTimeout(transition);}
 };
};
})();

/* In-film craft actions: balance with drift, tension-aware pulling, three-beat performance. */
(function(){'use strict';
const scenes={
 '去窑口':{id:'kiln-tongs',cue:136,theme:'celadon',route:'青瓷',title:'稳盏落台',kind:'balance',steps:['稳住','移盏','落台'],instruction:'左右扶盏，稳在青色区。留意晃动的余势。',note:'左右拖动小盏，或按住 ← →。接近中线就松手，轻扶比猛推容易稳住。',win:'小盏稳稳落台'},
 '寿宴':{id:'silk-draw',cue:185,theme:'embroidery',route:'苏绣',title:'轻分丝线',kind:'silk',steps:['第一缕','第二缕','第三缕'],instruction:'向右拖动金珠，花亮时松手。',note:'将金珠拖到花心，或按住「引丝」或右方向键。花亮后松手，便能分出一缕。中途松手会保留进度，三缕都分开后即可继续。',win:'三缕丝，轻轻分开'},
 '演出成功':{id:'shadow-fan',cue:61.5,theme:'shadow',route:'皮影',title:'执扇亮相',kind:'rhythm',steps:['抬腕','舒臂','亮相'],instruction:'跟着三声鼓点，金圈与内圈重合时点下。',note:'点击发光按钮 / 空格 / 回车 · 失误只重接当前一拍',win:'三拍成戏，满堂喝彩'}
};
// A damped spring follows actual input; release keeps momentum and settles naturally.
globalThis.createQTEMotion=function(reduced=false){
 let x=0,v=0;
 return {step(target,dt){target=Math.max(-1,Math.min(1,target));dt=Math.max(0,Math.min(.075,dt));
  if(reduced){x=target*.24;v=0;}else for(let t=0;t<dt;t+=.008){const h=Math.min(.008,dt-t);v+=((target-x)*100-v*11)*h;x+=v*h;}
  return {x,v};},reset(){x=v=0;}};
};
globalThis.createStoryQTE=function({wrap,video,on,isPaused,beforeEnter}){
 const spec=scenes[wrap?.dataset.chapter],ui=wrap?.querySelector('.story-qte');if(!spec||!ui||!video)return null;
 const get=s=>ui.querySelector(s),live=get('.qte-live'),field=get('.qte-playfield'),start=get('.qte-start'),easy=get('.qte-easy'),ready=get('.qte-ready-actions'),arena=get('.qte-arena'),handle=get('.qte-handle'),left=get('.qte-left'),right=get('.qte-right'),pull=get('.qte-pull'),beatButton=get('.qte-beat'),meter=get('.qte-meter'),preview=wrap.querySelector('.qte-preview'),steps=[...ui.querySelectorAll('.qte-steps span')];
 let state='ready',visible=false,passed=false,disposed=false,slow=false,clock=null,last=0,elapsed=0,successWait=0,step=0,errors=0,combo=0,tilt=.55,steady=0,danger=0,progress=0,tension=0,beat=0,beatCued=false,phasePause=0,feedbackUntil=0,grip=null,control=null,key=null,interacted=false,poseStep=0;
 const silk=spec.kind==='silk';
 if(silk){
  easy.hidden=true;const clockFace=get('.qte-clock');if(clockFace)clockFace.hidden=true;
 }
 const reduce=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const motion=globalThis.createQTEMotion(reduce);let motionX=0,carry=0,accuracy=0,crisp=0;
 let lastLayout='',recovery=null;
 function recoil(){recovery=reduce?null:{tilt,progress,tension,t:0};}
 const flag=(el,k,v)=>{if(el.dataset[k]!==v)el.dataset[k]=v;};
 const cue=spec.cue,limit=()=>silk?Infinity:slow?30:18,cycle=()=>[2.55,2.13,2.7][Math.min(2,step)]*(slow?1.3:1),windowStart=()=>slow?.48:.57,windowEnd=()=>slow?.86:.82,paused=()=>disposed||!!isPaused?.()||(state==='playing'&&!!get('.qte-help')?.open);
 const text=(el,t)=>{if(el&&el.textContent!==t)el.textContent=t;};
 const sound=kind=>globalThis.storySound?.feedback?.(kind);
 ui.dataset.kind=spec.kind;ui.dataset.theme=spec.theme;handle.setAttribute('aria-label',spec.kind==='balance'?'拖动小盏，左右扶稳':'拖动金珠到花心，花亮松手');text(get('.qte-title'),spec.title);text(get('.qte-route'),spec.route);text(get('.qte-instruction'),spec.instruction);text(get('.qte-note'),spec.note);
 function feedback(message,kind='hint'){text(live,message);ui.dataset.feedback=kind;feedbackUntil=elapsed+1;}
 function paint(){
  const layout=state+'/'+step+'/'+slow+'/'+(phasePause>0);
  if(layout!==lastLayout){
  lastLayout=layout;
  if(ui.dataset.state!==state)ui.dataset.state=state;
  field.hidden=state!=='playing';arena.hidden=false;const instruction=get('.qte-instruction');if(instruction)instruction.hidden=state==='success';ready.hidden=state==='playing'||state==='success';text(start,state==='failed'?'继续挑战':silk?'开始分丝':'开始');easy.setAttribute('aria-pressed',String(slow));text(easy,slow?'宽松节奏 · 已开':'宽松节奏');
  left.hidden=right.hidden=spec.kind!=='balance';pull.hidden=spec.kind!=='silk';handle.hidden=spec.kind==='rhythm';beatButton.hidden=spec.kind!=='rhythm';
  for(const el of [left,right,pull,handle,beatButton])el.disabled=(state!=='playing'||phasePause>0)&&!(silk&&el===handle&&state==='ready');
  }
  const label=state==='success'?(errors===0?'一气呵成':'稳稳完成'):spec.kind==='rhythm'&&combo>1?combo+' 连击':step+' / 3';text(get('.qte-score'),label);
  steps.forEach((el,i)=>{text(el,spec.steps[i]);flag(el,'status',i<step?'done':i===step?'current':'next');});
  const safe=Math.abs(tilt)<(slow?.38:.26),fraction=spec.kind==='balance'?steady/(.85+step*.15):spec.kind==='silk'?progress:beat/cycle();
  ui.style.setProperty('--qte-tilt',(tilt*15).toFixed(2)+'deg');ui.style.setProperty('--qte-position',(50+tilt*39).toFixed(2)+'%');
  ui.style.setProperty('--qte-pull',(10+78*(.63+progress*.37)*Math.min(1,.4+(step+progress)*.2)).toFixed(2)+'%');ui.style.setProperty('--qte-stretch',String(.63+progress*.37));ui.style.setProperty('--qte-tension',String(tension));ui.style.setProperty('--qte-silk-reveal',(40+(step+progress)*20)+'%');
  ui.style.setProperty('--qte-ring',String(2.22-fraction*1.75));
  ui.style.setProperty('--qte-rate',(100*Math.min(1,spec.kind==='silk'?progress:fraction)).toFixed(1)+'%');
  ui.style.setProperty('--qte-hot',(100*Math.min(1,tension)).toFixed(1)+'%');
  ui.style.setProperty('--qte-zone-width',slow?'29.6%':'20.3%');ui.style.setProperty('--qte-arm',(-15+poseStep*27)+'deg');ui.style.setProperty('--qte-travel',(step*12)+'px');
  flag(ui,'safe',String(spec.kind==='balance'?safe:silk?true:fraction>=windowStart()&&fraction<=windowEnd()));
  if(silk){
   const done=progress>=1,holding=!!(grip||control||key);
   flag(ui,'bloom',String(done));flag(ui,'between',String(phasePause>0));
   text(pull,done?(holding?'松手收丝':'轻点收丝'):holding?'引丝中…':'按住引丝');
   if(state==='playing'){
    const prompt=phasePause>0?'正在换丝':done?(holding?'花已亮起，松手收丝':'轻点「收丝」完成这一缕'):progress>0&&!holding?'已留住丝头，接着引':'向右拖动金珠，花亮时松手。';
    text(get('.qte-instruction'),prompt);
   }else if(state==='ready')text(get('.qte-instruction'),spec.instruction);
  }
  flag(ui,'strained','false');flag(ui,'held',String(!!(grip||control||key)));
  meter.value=Math.min(1,fraction);if(!meter.getAttribute?.('aria-label')||meter.getAttribute('aria-label')==='当前动作进度')meter.setAttribute('aria-label',spec.kind==='silk'?'本缕引丝进度':spec.kind==='balance'?'当前阶段稳住进度':'当前节拍进度');
  text(get('.qte-meter-name'),spec.kind==='silk'?'引丝进度':spec.kind==='balance'?'稳住这一程':'这一拍');
  text(get('.qte-meter-value'),silk?(phasePause>0?'已收好':Math.floor(progress*100)+'%'):spec.kind==='balance'?(safe?'稳住了':tilt>0?'偏右 · 向左扶':'偏左 · 向右扶'):(fraction>=windowStart()&&fraction<=windowEnd()?'就是现在':'等光圈落下'));
  if(!silk)text(get('.qte-time'),Math.max(0,limit()-elapsed).toFixed(1)+' 秒');text(beatButton.querySelector('strong'),spec.steps[Math.min(step,2)]);
  
 }
 function animate(dt){
  const held=!!(grip||control||key);
  let target=state==='playing'?(spec.kind==='silk'?(held?.24+tension*.7:0):spec.kind==='balance'?tilt*.7:Math.sin(beat/cycle()*Math.PI)*.1):0;
  if(phasePause>0)target=ui.dataset.feedback==='miss'?-.65:.8;
  if(state==='success')target=-Math.sin(Math.min(1,successWait/.7)*Math.PI)*.7;
  motionX=motion.step(target,dt).x;
  ui.style.setProperty('--qte-body-x',silk?(-motionX*1200/232).toFixed(3)+'%':(-motionX*12).toFixed(2)+'px');
  ui.style.setProperty('--qte-body-y',silk?(-Math.abs(motionX)*500/190).toFixed(3)+'%':(-Math.abs(motionX)*5).toFixed(2)+'px');
  ui.style.setProperty('--qte-body-angle',(-motionX*12).toFixed(2)+'deg');
  ui.style.setProperty('--qte-pose',Math.min(1,Math.abs(motionX)*2.5).toFixed(3));
  ui.style.setProperty('--qte-squash',(1-Math.abs(motionX)*.035).toFixed(3));
  let lift=tilt,thread=progress,pullForce=tension;
  if(recovery){
   const f=Math.min(1,(recovery.t+=dt)/.42),p=1-f*f*(3-2*f);
   lift+=(recovery.tilt-tilt)*p;thread+=(recovery.progress-progress)*p;
   pullForce+=(recovery.tension-tension)*p;
   if(f===1)recovery=null;
  }
  const end=spec.kind==='silk'?239+thread*113:spec.kind==='balance'?293+lift*74:296;
  ui.style.setProperty('--qte-grip-x',(end/4).toFixed(2)+'%');
  const y=spec.kind==='balance'?100+Math.abs(lift)*6:spec.kind==='rhythm'?75:80;
  ui.style.setProperty('--qte-grip-y',(y/1.9).toFixed(2)+'%');
  const sag=spec.kind==='silk'?22*(1-Math.min(1,pullForce*1.8)):3;
  const angle=-motionX*12*Math.PI/180,dx=119.2,dy=-87*(1-Math.abs(motionX)*.035);
  const sx=92.8+dx*Math.cos(angle)-dy*Math.sin(angle)-motionX*12,sy=171+dx*Math.sin(angle)+dy*Math.cos(angle)-Math.abs(motionX)*5;
  get('.qte-thread')?.setAttribute('d',`M ${sx.toFixed(2)} ${sy.toFixed(2)} Q ${(sx+end)*.5} ${91+sag} ${end} ${y}`);
 }
 function clearInputs(){grip=control=key=null;}
 const frames=typeof requestAnimationFrame==='function';
 function stop(){clearInputs();if(clock!==null){if(frames)cancelAnimationFrame(clock);else clearInterval(clock);clock=null;}}
 function nextFrame(){tick();if(clock!==null&&!disposed)clock=requestAnimationFrame(nextFrame);}
 function launchClock(){if(clock===null){last=performance.now();clock=frames?requestAnimationFrame(nextFrame):setInterval(tick,25);}}
 function reset(){stop();recovery=null;lastLayout='';motion.reset();motionX=carry=crisp=accuracy=0;delete ui.dataset.mastery;delete ui.dataset.verdict;state='ready';visible=false;passed=false;elapsed=successWait=step=errors=combo=steady=danger=progress=tension=beat=phasePause=poseStep=0;tilt=.55;interacted=false;beatCued=false;ui.hidden=true;feedback('');animate(0);paint();}
 function finish(){passed=true;visible=false;ui.hidden=true;stop();video.play().catch(()=>{});}
 function win(){
  const gain=spec.kind==='rhythm'?crisp:spec.kind==='balance'?Math.min(3,accuracy/1.02):3;
  ui.dataset.mastery=String(Math.max(50,Math.min(100,Math.round(85+gain*5-errors*6))));
  ui.dataset.verdict=spec.kind==='balance'?(errors?'盏已落稳。下次靠近中线时可以提前松手。':'你在晃动里找到了平衡。'):spec.kind==='rhythm'?'正中鼓点 '+crisp+' 次，接住了三拍。':'三缕丝已分开，细丝可以穿针了。';
  ui.style.setProperty('--qte-exit','1');state='success';clearInputs();successWait=0;feedback(errors===0?'一气呵成 · '+spec.win:'稳稳完成 · '+spec.win,'win');sound('qte-win');paint();}
 function advance(){
  step++;poseStep=step;carry=0;clearInputs();sound('qte-step');if(step>=3){win();return;}
  recoil();feedback(silk?spec.steps[step-1]+'已收好':spec.kind==='rhythm'?'接住了 · '+combo+' 连击':spec.steps[step-1]+'完成 · '+spec.steps[step],'good');phasePause=.6;steady=danger=progress=tension=beat=0;beatCued=false;tilt=step%2?-.55:.55;interacted=false;paint();
 }
 function stumble(message){recoil();errors++;combo=0;carry=0;steady=danger=progress=tension=beat=0;beatCued=false;clearInputs();interacted=false;tilt=step%2?-.48:.48;phasePause=.75;feedback(message,'miss');sound('qte-miss');paint();}
 function fail(){state='failed';stop();feedback('时间到 · 已保留 '+step+' 步','miss');paint();start.focus();}
 // A pull never loses ground. The final 12% snaps to the flower so the
 // fingertip need not land precisely on a small moving target.
 function draw(amount){
  if(!silk||state!=='playing'||paused()||phasePause>0||progress>=1||amount<=0)return;
  const next=progress+amount;
  progress=next>=.88?1:next;
  tension=Math.min(.65,tension+amount*.82);
  if(progress===1)sound('qte-beat');
  paint();
 }
 function release(){
  const wasPulling=!!(grip||control||key);clearInputs();
  if(!wasPulling||!silk||state!=='playing'||paused()||phasePause>0)return;
  if(progress>=1)advance();else paint();
 }
 function tick(){
  const now=performance.now(),dt=Math.max(0,Math.min(.075,(now-last)/1000));last=now;
  if(paused()){clearInputs();return;}
  animate(dt);
  if(state==='success'){successWait+=dt;ui.style.setProperty('--qte-exit',String(reduce?1:Math.min(1,Math.max(0,(1.4-successWait)/.32))));if(successWait>=1.4)finish();return;}
  if(state!=='playing')return;
  if(phasePause>0){phasePause=Math.max(0,phasePause-dt);paint();if(phasePause===0&&ui.contains?.(document.activeElement)===false&&!paused())(spec.kind==='rhythm'?beatButton:silk?pull:handle).focus();return;}
  elapsed+=dt;
  if(spec.kind==='balance'){
   const axis=control?.direction||(key==='ArrowLeft'?-1:key==='ArrowRight'?1:0);
   const wind=(Math.sin(elapsed*(1.45+step*.11)+.8)*.26+Math.sin(elapsed*3.1)*.12+Math.sin(elapsed*4.4)*.07*step)*(1+step*.36)*(slow?.65:1);
   const target=wind+axis*1.27;carry+=(target-carry)*(1-Math.exp(-dt*9.5));
   tilt=Math.max(-1.15,Math.min(1.15,tilt+carry*dt));
   if(axis)interacted=true;
   if(interacted&&Math.abs(tilt)<(slow?.38:.26)){steady+=dt;accuracy+=dt*(1-Math.min(1,Math.abs(tilt)*2.5));}else steady=Math.max(0,steady-dt*.35);
   danger=Math.abs(tilt)>.97?danger+dt:0;
   if(danger>.6){stumble('偏了 · 反向扶稳');return;}
   if(steady>=.85+step*.15){advance();return;}
  }else if(spec.kind==='silk'){
   tension=Math.max(0,tension-dt*((control||key||grip) ? .08 : 1.34));
   if(control||key==='ArrowRight')draw(dt*.64);
  }else{
   const prev=beat/cycle();beat+=dt;const fraction=beat/cycle();
   if(prev<.16&&fraction>=.16||prev<.39&&fraction>=.39)sound('shadow-drum');
   if(!beatCued&&fraction>=windowStart()){beatCued=true;sound('qte-beat');feedback('就是现在 · '+spec.steps[step]);}
   if(beat>=cycle()){stumble('错过了 · 接下一拍');return;}
  }
  if(!silk&&elapsed>=limit()){fail();return;}
  if((silk||elapsed>feedbackUntil)&&ui.dataset.feedback!=='hint'){ui.dataset.feedback='hint';text(live,'');}
  paint();
 }
 function enter(){if(disposed||passed)return false;if(beforeEnter?.())return true;video.pause();if(!visible){visible=true;ui.hidden=false;paint();start.focus();}if(Number.isFinite(video.duration)&&video.duration>cue&&Math.abs(video.currentTime-cue)>.05)video.currentTime=cue;return true;}
 function check(){if(disposed)return;if(passed&&video.currentTime<cue-.25&&!video.ended)reset();if(!passed&&(visible||video.currentTime>=cue||video.ended))enter();if(preview){const delta=cue-video.currentTime;preview.hidden=!(delta>0&&delta<=4&&!passed&&!visible);text(preview,'即将上手 · '+spec.title);}}
 function begin(){if(paused()||!['ready','failed'].includes(state))return;stop();recovery=null;state='playing';carry=elapsed=steady=danger=progress=tension=beat=phasePause=0;beatCued=false;interacted=false;tilt=step%2?-.55:.55;const help=get('.qte-help');if(help)help.open=false;feedback('');paint();(spec.kind==='rhythm'?beatButton:silk?pull:handle).focus();launchClock();}
 on(start,'click',begin);
 on(easy,'click',()=>{if(paused()||!['ready','failed'].includes(state))return;slow=!slow;paint();});
 const playable=()=>state==='playing'&&!paused()&&phasePause<=0;
 on(handle,'pointerdown',e=>{
  if(grip||control||(e.button!==undefined&&e.button!==0))return;
  if(silk&&visible&&state==='ready')begin();
  if(!playable())return;e.preventDefault();grip={id:e.pointerId,x:e.clientX,from:progress};control=key=null;interacted=true;handle.setPointerCapture?.(e.pointerId);});
 on(handle,'pointermove',e=>{if(!grip||grip.id!==e.pointerId)return;if(!playable()){clearInputs();return;}const width=arena.getBoundingClientRect().width;if(width<=0)return;const delta=(e.clientX-grip.x)/width;
  if(spec.kind==='balance'){grip.x=e.clientX;tilt=Math.max(-1.15,Math.min(1.15,tilt+delta*2.7));}
  else if(silk){draw(grip.from+delta*400/113-progress);animate(0);}
  paint();});
 on(handle,'pointerup',e=>{
  if(grip?.id!==e.pointerId)return;
  if(silk&&Number.isFinite(e.clientX)&&playable()){
   const w=arena.getBoundingClientRect().width;
   if(w>0){draw(grip.from+(e.clientX-grip.x)*400/(113*w)-progress);animate(0);}
  }
  release();
 });['pointercancel','lostpointercapture','blur'].forEach(k=>on(handle,k,clearInputs));
 for(const [el,direction] of [[left,-1],[right,1],[pull,0]]){
  on(el,'pointerdown',e=>{if(!playable()||(e.button!==undefined&&e.button!==0)||grip||control)return;e.preventDefault();control={id:e.pointerId,direction,el};key=null;interacted=true;el.setPointerCapture?.(e.pointerId);});
  on(el,'pointerup',e=>{if(control?.el===el&&control.id===e.pointerId)release();});
  ['pointercancel','lostpointercapture','blur'].forEach(k=>on(el,k,()=>{if(control?.el===el)clearInputs();}));
  on(el,'keydown',e=>{if(![' ','Enter'].includes(e.key)||!playable())return;e.preventDefault();if(!e.repeat){control={el,direction};key=null;interacted=true;}});
  on(el,'keyup',e=>{if([' ','Enter'].includes(e.key)&&control?.el===el){e.preventDefault();release();}});
 }
 on(ui,'keydown',e=>{
  if(silk&&visible&&state==='ready'&&!e.repeat&&(e.key==='ArrowRight'||(e.target===handle&&[' ','Enter'].includes(e.key))))begin();
  if(silk&&e.target===handle&&[' ','Enter'].includes(e.key)&&playable()){
  e.preventDefault();if(!e.repeat&&!grip&&!control)key='ArrowRight';return;
 }if(spec.kind==='rhythm'||!['ArrowLeft','ArrowRight'].includes(e.key)||!playable())return;e.preventDefault();if(!e.repeat){clearInputs();key=e.key;interacted=true;}});
 on(ui,'keyup',e=>{if(e.key===key||(silk&&e.target===handle&&key==='ArrowRight'&&[' ','Enter'].includes(e.key))){e.preventDefault();release();}});
 on(ui,'focusout',e=>{if(!ui.contains?.(e.relatedTarget))clearInputs();});
 on(beatButton,'click',()=>{if(spec.kind!=='rhythm'||!playable())return;const fraction=beat/cycle();if(fraction>=windowStart()&&fraction<=windowEnd()){if(Math.abs(fraction-.695)<.065)crisp++;combo++;sound('shadow-gong');advance();}else stumble(fraction<windowStart()?'早了 · 等光圈合拢':'晚了 · 等下一圈');});
 on(get('.qte-help'),'toggle',()=>{clearInputs();last=performance.now();});
 if(typeof window!=='undefined')on(window,'blur',clearInputs);if(typeof document!=='undefined')on(document,'visibilitychange',()=>{clearInputs();last=performance.now();});
 ['loadedmetadata','timeupdate','seeking','seeked','play','ended'].forEach(k=>on(video,k,check));reset();
 return {block:enter,restart:reset,snapshot(){return {id:spec.id,label:spec.title,cue,completed:passed||state==='success',active:visible&&!passed&&state!=='success'};},restore(saved){if(saved?.id===spec.id&&saved.cue===cue&&saved.completed===true){stop();passed=true;visible=false;state='success';ui.hidden=true;}},cleanup(){disposed=true;stop();ui.hidden=true;if(preview)preview.hidden=true;}};
};
})();

/* Radii on a rotating clay body, sampled bottom to lip. All lengths are relative to height. */
(function(){
'use strict';
const clamp=(x,a,b)=>Math.min(b,Math.max(x,a));
const shapes=[
 ['玉壶春瓶',[.214,.198,.275,.341,.366,.346,.279,.193,.123,.113,.17]],
 ['梅瓶',[.215,.21,.24,.272,.303,.348,.382,.39,.341,.135,.145]],
 ['花口尊',[.214,.208,.264,.317,.292,.237,.224,.257,.308,.408,.489]]
];
const radii=points=>Array.from({length:41},(_,i)=>{
 const k=Math.floor(i/4),s=i/4-k,a=points[Math.max(0,k-1)],b=points[k],c=points[Math.min(k+1,10)],d=points[Math.min(k+2,10)];
 return b+.5*s*(c-a+s*(2*a-5*b+4*c-d+s*(3*(b-c)+d-a)));
});
function makeClay(pattern=0,initial=null){
 const target=radii(shapes[pattern][1]);
 const raw=radii([.22,.21,.257,.263,.266,.264,.26,.258,.257,.257,.258]);
 const restored=Array.isArray(initial)&&initial.length===41&&Array.from(initial).every(r=>Number.isFinite(r)&&r>=.045&&r<=.95);
 let curve=restored?initial.slice():raw.slice(),desired=curve.slice(),touches=restored?1:0;
 const saved=[];
 const zones=[[0,11,'足'],[11,28,'腹'],[28,41,'口']];
 return {target,curve,
  begin(){saved.push(desired.slice());if(saved.length>30)saved.shift();},
  undo(){if(saved.length){desired=saved.pop();return true;}return false;},
  move(h,r,w=3.8,force=.78){
   if(!Number.isFinite(h)||!Number.isFinite(r))return;
   const y=clamp(h,0,1)*40,dist=clamp(r,.085,.505);
   for(let i=0;i<41;i++){
    const weight=Math.exp(-.5*((i-y)/w)**2)*force;
    desired[i]=clamp(desired[i]+weight*(dist-desired[i]),i<3?.14:.085,i<3?.32:.505);
   }
   const a=desired.slice();
   for(let i=1;i<40;i++)desired[i]=a[i]*.73+(a[i-1]+a[i+1])*.135;
   touches++;
  },
  settle(dt){const alpha=1-Math.exp(-Math.min(.05,dt)*20);for(let i=0;i<41;i++)curve[i]+=(desired[i]-curve[i])*alpha;},
  // The animation trails the hand slightly. Save its final intent on release,
  // even when the journal opens before the next animation frame.
  committed(){return desired.slice();},
  report(points=curve){
   const stats=zones.map(([lo,hi,name])=>{
    let error=0,sign=0;
    for(let i=lo;i<hi;i++){const diff=points[i]-target[i];error+=Math.abs(diff);sign+=diff;}
    return {error:error/(hi-lo),name,wider:sign<0};
   });
   const worst=stats.reduce((a,b)=>a.error>b.error?a:b);
   const score=clamp(Math.round(100-415*stats.reduce((t,d)=>t+d.error,0)/3),0,100);
   return {score,worst,changed:touches>0&&points.some((r,i)=>Math.abs(raw[i]-r)>.012),canUndo:!!saved.length};
  }
 };
}
globalThis.workshopClay=makeClay;
globalThis.mountWheel=function({wrap,on,fire,paused,remember=()=>{},initial=null,change=()=>{}}){
 const $=selector=>wrap.querySelector(selector),c=$('.pot-canvas'),g=c.getContext('2d'),output=$('.pot-mark'),guide=$('.pot-advice'),send=$('.pot-fire'),undo=$('.pot-undo');
 const patterns=[...wrap.querySelectorAll('[data-pattern]')],glazes=[...wrap.querySelectorAll('[data-glaze]')],outline=$('.pot-outline');
 let type=Math.max(0,shapes.findIndex(row=>row[0]===initial?.pattern)),body=makeClay(type,initial?.radii);
 let color=glazes.find(el=>el.dataset.glaze===initial?.color?.toLowerCase?.())?.dataset.glaze||'#88b8a9';
 let show=initial?.score!==null,held=null,angle=.1,speed=.32,raf=0,last=0,phase=0,done=false,desiredHeight=.55,keyDrag=false,dying=false;
 let previewing=!!initial,keysChanged=false;
 const tools=$('.pot-tools'),existing=tools?.querySelector?.('.pot-preview');
 const preview=existing||tools?.ownerDocument?.createElement('button');
 if(preview&&!existing){preview.type='button';preview.className='pot-preview';tools.append(preview);}
 function syncButtons(){
  patterns.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===type)));
  glazes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.glaze===color)));
  outline.textContent=show?'隐去金线':'显示金线';outline.setAttribute('aria-pressed',String(show));
  if(preview){preview.textContent=previewing?'看素坯':'看釉色';preview.setAttribute('aria-pressed',String(previewing));}
 }
 function snapshot(){
  const points=body.committed();
  return {pattern:shapes[type][0],radii:points,color,score:show?body.report(points).score:null};
 }
 function commit(){if(!done&&!dying)change(snapshot());}
 syncButtons();
 const motion=!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const W=660,H=650,CX=330,base=500,h=398;
 function resize(){const box=c.getBoundingClientRect(),dpr=Math.min(2.2,window.devicePixelRatio||1);
  const side=Math.max(2,Math.round(box.width*dpr));if(c.width!==side){c.width=side;c.height=Math.round(side*H/W);g.setTransform(c.width/W,0,0,c.height/H,0,0);}}
 const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(resize):null;ro?.observe(c);resize();
 function radius(t){t=clamp(t,0,1)*40;const n=Math.floor(t);return h*(body.curve[n]+(body.curve[Math.min(40,n+1)]-body.curve[n])*(t-n));}
 function ellipse(x,y,rx,ry,fill,stroke,width=1){
  g.beginPath();g.ellipse(x,y,Math.max(.2,rx),Math.max(.2,ry),0,0,Math.PI*2);
  if(fill){g.fillStyle=fill;g.fill();}if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}
 }
 function grad(x1,y1,x2,y2,stops){const l=g.createLinearGradient(x1,y1,x2,y2);stops.forEach(([t,col])=>l.addColorStop(t,col));return l;}
 const wheelFace=grad(120,440,500,580,[[0,'#eac993'],[.16,'#ae7846'],[.6,'#633b28'],[1,'#ad7047']]);
 const wheelEdge=grad(71,0,589,0,[[0,'#36221c'],[.22,'#966341'],[.53,'#654028'],[1,'#261711']]);
 // Interpolate actual ceramic tones, including the rim and inner cavity.
 // A second click starts from the visible colour, without a jump to raw clay.
 const channels=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 const clay=['#9b6a50','#d29465','#f3cda0','#d8a67b','#efc294','#c09270','#89533d','#60382c','#b2754a','#bc8057','#eecca2','#301c12','#573325','#a1684f','#ffdb9f','#6c4123','#ffdfab','#ffe3ad','#ffe2aa','#3e1e0f'].map(channels);
 const tones=[[.64,.16],[.93,.20],[1,.51],[1,.16],[1.04,.27],[1,0],[.74,.04],[.51,0],[.89,.17],[.9,.08],[1.08,.31],[.25,.03],[.42,.01],[.69,.07],[1.05,.43],[.4,.035],[1.1,.46],[1.11,.65],[1.15,.46],[.23,0]];
 function palette(){
  if(!previewing)return clay;
  const rgb=channels(color);
  return tones.map(([light,shine])=>rgb.map(v=>clamp(v*light*(1-shine)+255*shine,0,255)));
 }
 let shades=palette(),from=shades,to=shades,blend=1,inks=shades.map(rgb=>rgb.map(Math.round).join(','));
 function updateGlaze(dt){
  if(blend>=1)return;
  blend=motion?Math.min(1,blend+dt/.35):1;
  const f=blend*blend*(3-2*blend);
  shades=to.map((rgb,i)=>rgb.map((v,k)=>from[i][k]+(v-from[i][k])*f));
  inks=shades.map(rgb=>rgb.map(Math.round).join(','));
 }
 function coat(on){
  previewing=on;from=shades;to=palette();blend=0;
  syncButtons();if(!motion){updateGlaze(0);paint(0);}
 }
 const ink=(i,a=1)=>'rgba('+inks[i]+','+a+')';

 function drawWheel(){
  ellipse(330,579,257,44,'#100c0890');ellipse(330,547,173,48,'#2b1d15');
  for(let y=542;y>520;y-=2)ellipse(CX,y,259,64,wheelEdge);
  ellipse(CX,521,259,64,wheelFace,'#dbb177',2);
  for(let i=0;i<69;i++){
   const r=32+3.25*i,a=(i*27.125)+angle;
   g.beginPath();g.ellipse(CX,520,r,r*.24,0,a,a+1.8+Math.sin(i*.74));
   g.lineWidth=.6+(i%3)*.3;g.strokeStyle=i%2?'#391e1852':'#f7d59f4d';g.stroke();
  }
  for(let i=0;i<12;i++){const a=i*Math.PI/6+angle;ellipse(CX+242*Math.cos(a),521+58*Math.sin(a),5-Math.abs(Math.sin(a))*1.6,1.85,'#ffdf9c9c');}
  ellipse(CX,513,radius(0)+27,32,'#29170789');
 }
 function vessel(){
  const rn=radius(1),light=motion?Math.sin(angle*2)*.014:0;
  const lipShade=grad(0,82,0,128,[[0,ink(11)],[.6,ink(12)],[1,ink(13)]]);
  // Build the body from overlapping elliptical cross-sections, including shoulders and foot.
  const shade=grad(-1,0,1,0,[0,.045,.19,.28,.41+light,.61,.81,.94,1].map((x,i)=>[x,ink(i)]));
  const darkBand=ink(15,.137),brightBand=ink(16,.267),sparkle=ink(17,.137);
  g.save();g.translate(CX,0);
  for(let i=0;i<=202;i++){
   const t=i/202,y=base-h*t,r=radius(t),slope=(radius(t+.013)-radius(t-.013))/10;
   g.save();g.translate(0,y);g.scale(r,1);
   g.fillStyle=shade;g.beginPath();g.ellipse(0,0,1,r*.195,0,0,Math.PI*2);g.fill();
   const level=.19*slope+.04*Math.cos(t*59+light*8)+.014*Math.cos(i*2.017);
   g.fillStyle=level<0?ink(18,Math.min(.33,-level)):ink(19,Math.min(.4,level));g.fill();
   g.restore();
   if(i%2===0){g.beginPath();g.ellipse(0,y,r-.2,r*.195,0,0,Math.PI);g.strokeStyle=i%6?darkBand:brightBand;g.lineWidth=.8;g.stroke();}
   const a=angle+i*.021,s=Math.cos(a);
   if(Math.sin(a)>0)ellipse(s*r*.95,y+r*.195*Math.sqrt(1-s*s),Math.max(.5,r*.065),1.8,sparkle);
  }
  for(let i=0;i<4;i++)ellipse(0,base-h-i,rn+2.5,rn*.21,ink(9),ink(10),.75);
  ellipse(0,base-h-3,rn-5,rn*.21-2,lipShade,ink(14),2);
  g.restore();
  if(show){g.save();g.setLineDash([6,6]);g.lineWidth=1.9;g.shadowColor='#2b1809';g.shadowBlur=3;
   for(const side of [-1,1]){g.beginPath();body.target.forEach((r,i)=>{const x=CX+side*r*h,y=base-h*i/40;i?g.lineTo(x,y):g.moveTo(x,y);});g.strokeStyle='#ffe7a8';g.stroke();}g.restore();}
  if(held||keyDrag||phase<4){
   const t=held?held.t:keyDrag?desiredHeight:.63,y=base-h*t,r=radius(t),sign=held?held.side:1;
   const cx=CX+r*sign;g.save();g.globalAlpha=held||keyDrag?1:clamp((4-phase)*1.25,0,1);
   ellipse(cx,y,10,10,'#fff3becc','#75441e',1.3);ellipse(cx,y,16+Math.sin(phase*3)*2,16+Math.sin(phase*3)*2,null,'#ffe4a1',1.6);
   g.strokeStyle='#fff0bc';g.lineWidth=1.6;g.beginPath();for(const d of [-1,1]){const x=cx+46*d;g.moveTo(cx+23*d,y);g.lineTo(x,y);g.lineTo(x-7*d,y-5);g.moveTo(x,y);g.lineTo(x-7*d,y+5);}g.stroke();g.restore();
  }
 }
 function paint(dt){
  body.settle(dt);phase+=dt;
  speed+=((held?2.95:motion?.62:0)-speed)*(1-Math.exp(-dt*(held?6:1.75)));angle=(angle+speed*dt)%(2*Math.PI);
  g.clearRect(0,0,W,H);drawWheel();vessel();
  const {score,worst,changed,canUndo}=body.report(),match=score>=88;
  const text=show?score+'%':'随心塑形';
  if(output.textContent!==text)output.textContent=text;
  const tip=!changed?'拖动陶坯两侧，向内收，向外推。':!show?'顺着轮势，修出自己喜欢的轮廓。':match?'器形已合，可选釉色入窑。':'把器'+worst.name+(worst.wider?'往外推宽些。':'往里收窄些。');
  if(guide.textContent!==tip)guide.textContent=tip;
  if(undo.disabled===canUndo)undo.disabled=!canUndo;if(send.disabled===changed)send.disabled=!changed;
 }
 function tick(now){
  if(done)return;
  const elapsed=Math.max(0,(now-(last||now))/1000);last=now;
  if(!paused()){updateGlaze(elapsed);paint(Math.min(.05,elapsed));}
  raf=requestAnimationFrame(tick);
 }
 function point(e){const box=c.getBoundingClientRect(),x=(e.clientX-box.left)/box.width*W-CX,y=(e.clientY-box.top)/box.height*H;return {t:clamp((base-y)/h,0,1),side:x>=0?1:-1,r:Math.abs(x)/h,y};}
 on(c,'pointerdown',e=>{if(held||paused()||e.button!==0)return;const p=point(e);if(p.y<base-h-49||p.y>base+52||p.r>radius(p.t)/h+.21)return;
  e.preventDefault();c.focus({preventScroll:true});c.setPointerCapture?.(e.pointerId);body.begin();keyDrag=false;
  held={...p,id:e.pointerId,offset:radius(p.t)/h-p.r,x:e.clientX,moved:false};});
 on(c,'pointermove',e=>{if(!held||held.id!==e.pointerId||paused())return;
  for(const v of (e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e])){
   const p=point(v),d=p.side===held.side?p.r:0,steps=Math.max(1,Math.ceil(Math.abs(p.t-held.t)*36));
   for(let i=1;i<=steps;i++){const f=i/steps;body.move(held.t+(p.t-held.t)*f,held.r+(d-held.r)*f+held.offset,3.45,.68);}
   held.r=d;held.t=p.t;held.moved=true;desiredHeight=p.t;
  }});
 const release=e=>{
  if(!held||e.pointerId!==undefined&&held.id!==e.pointerId)return;
  const changed=held.moved;held=null;if(changed)commit();
 };
 for(const k of ['pointerup','pointercancel','lostpointercapture'])on(c,k,release);
 on(window,'blur',release);
 on(c,'keydown',e=>{if(!e.key.startsWith('Arrow')||paused())return;e.preventDefault();keyDrag=true;
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){desiredHeight=clamp(desiredHeight+(e.key==='ArrowUp'?.05:-.05),0,1);return;}
  if(!e.repeat)body.begin();keysChanged=true;body.move(desiredHeight,radius(desiredHeight)/h+(e.key==='ArrowRight'?.027:-.027),3.3,1);
 });
 const finishKeys=()=>{if(keysChanged){keysChanged=false;commit();}};
 on(c,'keyup',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight')finishKeys();});
 on(c,'blur',finishKeys);on(window,'blur',finishKeys);
 on(undo,'click',()=>{if(!paused()&&body.undo())commit();});
 on(outline,'click',()=>{if(paused())return;show=!show;syncButtons();commit();});
 if(preview)on(preview,'click',()=>{if(!paused())coat(!previewing);});
 for(const [i,b] of patterns.entries())on(b,'click',()=>{
  if(paused()||type===i&&show)return;
  type=i;body.target.splice(0,41,...radii(shapes[type][1]));show=true;syncButtons();commit();
 });
 for(const b of glazes)on(b,'click',()=>{
  if(paused())return;
  const changed=color!==b.dataset.glaze;color=b.dataset.glaze;
  if(!previewing||changed)coat(true);
  if(changed)commit();
 });
 on(send,'click',()=>{
  if(done||dying||paused()||!body.report(body.committed()).changed)return;
  dying=true;const data=snapshot();if(show)remember('wheel-'+type,data.score);fire(data);
 });
 paint(0);raf=requestAnimationFrame(tick);
 return {snapshot,cleanup(){done=true;cancelAnimationFrame(raf);ro?.disconnect();if(preview&&!existing)preview.remove();}};
};
})();

/* The studio keeps only finished objects on this device, separate from story saves. */
globalThis.createStudioShelf=function(){
 const dialog=document.querySelector('.studio-shelf'),rack=dialog.querySelector('.shelf-view'),status=dialog.querySelector('.shelf-status');
 const storageKey='jy-handwork-v1';
 let items=[],local=true;
 try{
  const value=JSON.parse(localStorage.getItem(storageKey)||'[]');
  if(Array.isArray(value))items=value.filter(a=>typeof a?.title==='string'&&typeof a.img==='string'&&a.img.startsWith('data:image/png;base64,')&&a.img.length<950000&&Number.isInteger(a.score)&&a.score>=0&&a.score<=100).slice(0,6);
 }catch{local=false;}
 const btn=document.querySelector('.bench-shelf');
 const setCount=()=>btn.textContent=items.length?'作品册 · '+items.length:'作品册';
 setCount();
 function open(){
  rack.replaceChildren();
  status.textContent=items.length?(local?'保存最近六件瓷器与绣品。点「留图」可单独下载。':'本次作品暂存于当前页面，离开前请留图。'):'瓷器出窑或鹤羽绣好后，作品会自动收在这里。';
  for(const item of items){
   const tile=document.createElement('figure'),art=document.createElement('img'),caption=document.createElement('figcaption'),save=document.createElement('a');
   art.src=item.img;art.alt=item.title;caption.textContent=item.title+' · '+item.score+' 分';
   save.download='旧页浮生-'+item.title+'-'+item.score+'.png';save.href=item.img;save.textContent='留图';
   caption.append(save);tile.append(art,caption);rack.append(tile);
  }
  dialog.showModal();
 }
 btn.onclick=open;dialog.querySelector('button').onclick=()=>dialog.close();
 return {paused:()=>dialog.open,add(name,part,vessel){
  const canvas=part.querySelector('.kiln-vessel,.emb-stitches');if(!canvas)return;
  try{
   const card=document.createElement('canvas');card.width=card.height=408;const g=card.getContext('2d');
   const grad=g.createRadialGradient(198,144,15,204,204,300);grad.addColorStop(0,'#fffaec');grad.addColorStop(1,'#e0ceb0');g.fillStyle=grad;g.fillRect(0,0,408,408);
   g.strokeStyle='#b5915b';g.strokeRect(10.5,10.5,387,387);g.strokeStyle='#c9ac7c';g.strokeRect(14.5,14.5,379,379);
   const title=name==='emb'?'鹤羽小样':vessel?.pattern||'青瓷',score=Number(part.dataset.mastery),width=345/Math.max(canvas.width,canvas.height);
   if(!Number.isFinite(score)||score<0||score>100||!Number.isFinite(width))return;
   const w=canvas.width*width,h=canvas.height*width;
   g.drawImage(canvas,(408-w)/2,(377-h)/2,w,h);
   const style=name==='kiln'&&vessel?({'#88b8a9':'粉青','#507d68':'梅子青','#bbc9c7':'月白'})[vessel.color]:'';
   const caption=(style?style+' · ':'')+title;
   g.fillStyle='#785531';g.textAlign='center';g.font='19px "Songti SC",serif';g.fillText('旧页浮生　｜　'+caption,204,373);
   const img=card.toDataURL('image/png');items.unshift({img,title:caption,score});items=items.slice(0,6);setCount();
   try{localStorage.setItem(storageKey,JSON.stringify(items));}catch{local=false;}
  }catch{local=false;}
 }};
};

(() => {
 'use strict';
 const $=s=>document.querySelector(s),host=$('#workbench'),shade=$('.bench-shade'),result=$('.bench-result');
 const shelf=createStudioShelf();
 const acts={
  wheel:['青瓷拉坯','wheel','去窑口',0,'celadon','kiln'],
  kiln:['三候成青','kiln','去窑口',122,'celadon','emb'],
  emb:['鹤羽苏绣','emb','寿宴',196,'embroidery','both'],
  classic:['坚持守旧','shadow','坚持守旧',35,'shadow','both'],
  both:['新旧相兼','shadow','新旧相兼',41,'shadow','new'],
  new:['推陈出新','shadow','推陈出新',71,'shadow','wheel'],
  balance:['稳盏落台','qte','去窑口',136,'celadon','silk'],
  silk:['轻分丝线','qte','寿宴',185,'embroidery','rhythm'],
  rhythm:['执扇亮相','qte','演出成功',61.5,'shadow','balance']
 };
 const stored=()=>{try{return JSON.parse(localStorage.getItem('jy-workshop-records')||'{}')||{};}catch{return {};}};
 function best(key){const n=Number(stored()[key]);return Number.isInteger(n)&&n>=0&&n<=100?n:null;}
 function remember(key,n){if(!Number.isFinite(n)||n<0||n>100)return;try{const data=stored();data[key]=Math.max(n,best(key)||0);localStorage.setItem('jy-workshop-records',JSON.stringify(data));}catch{}}
 let id,dispose,turn=0,vessel=null,changeTimer,muted=false;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const menus=[...document.querySelectorAll('.bench-nav details')];
 function closeMenus(except){for(const m of menus)if(m!==except)m.open=false;}
 for(const d of menus)d.addEventListener('toggle',()=>{if(d.open)closeMenus(d);});
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('details'))closeMenus();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenus();});
 document.querySelectorAll('[data-act]').forEach(b=>b.addEventListener('click',e=>{closeMenus();if(id===b.dataset.act)e.preventDefault();}));
 $('.bench-audio').onclick=e=>{muted=!muted;storySound.setVolume(1,muted);e.currentTarget.textContent=muted?'音效关':'音效开';e.currentTarget.setAttribute('aria-pressed',String(!muted));};
 $('.bench-replay').onclick=()=>switchTo(id,true);
 $('.again').onclick=()=>switchTo(id,true);
 $('.next-act').onclick=()=>location.hash=acts[id][5];
 result.addEventListener('cancel',e=>{e.preventDefault();switchTo(id,true);});
 function mount(name){
  const beforeScore=best(name),[title,kind,chapter,cue,theme,next]=acts[name],controller=new AbortController(),token=++turn;
  id=name;document.title=title+' · 旧页浮生百工坊';
  for(const a of document.querySelectorAll('[data-act]')){const current=a.dataset.act===id;if(current)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
  for(const m of menus){const selected=m.dataset.menu===kind;m.classList.toggle('selected',selected);m.querySelector('summary').textContent=selected?title:(m.dataset.menu==='qte'?'剧情动作':'皮影');}
  const wrap=document.createElement('div');wrap.className='iv-wrap bench-wrap';wrap.dataset.chapter=chapter;wrap.dataset.theme=theme;wrap.dataset.act=id;
  if(id==='kiln'&&vessel){wrap.dataset.vessel=JSON.stringify(vessel.radii);wrap.dataset.glaze=vessel.color;}
  const bg=document.createElement('img');bg.src='stills/'+name+'.jpg';bg.className='bench-still';bg.alt='';bg.draggable=false;
  wrap.append(bg,document.getElementById(kind+'-template').content.cloneNode(true));
  const part=wrap.querySelector('.kiln-game,.shadow-game,.embroidery-game,.story-qte');
  if(part)part.dataset.cue=String(cue);
  host.replaceChildren(wrap);
  const on=(node,type,f,opts={})=>node?.addEventListener(type,f,{...opts,signal:controller.signal});
  const paused=()=>document.hidden||shelf.paused()||result.open||menus.some(x=>x.open)||!shade.hidden;
  function complete(){
   if(token!==turn||result.open)return;
   const score=part?.dataset.mastery!==undefined?Number(part.dataset.mastery):NaN;
   const last=beforeScore;remember(name,score);
   const summary=part?.dataset.verdict||'动作已完成。可以再练一回，或换一门手艺。';
   result.querySelector('h2').textContent=title+' · '+(Number.isFinite(score)?score+' 分':'完成');
   $('.bench-comment').textContent=summary+(Number.isFinite(score)?'　个人最佳 '+(best(name)??score)+' 分'+(last!==null&&score>last?'，比此前最高分高 '+(score-last)+' 分。':'。'):'');
   $('.next-act').textContent='去试'+acts[next][0];result.showModal();
  }
  // The same scenes run against a paused rehearsal clock. No network video, route writes or story saves.
  const clock=Object.assign(new EventTarget(),{duration:cue+20,paused:true,ended:false,currentTime:cue,play(){complete();return Promise.resolve();},pause(){}});
  const opts={wrap,on,video:clock,isPaused:paused,beforeEnter:()=>false};
  if(name==='kiln'&&vessel){
   const title=wrap.querySelector('.kiln-message-kicker');
   if(title)title.setAttribute('aria-label','亲制陶坯已入窑');
  }
  const gate=kind==='wheel'?mountWheel({wrap,on,paused,remember,fire:data=>{vessel=data;location.hash='kiln';}}):({kiln:createKilnGate,emb:createEmbroideryGate,shadow:createShadowGate,qte:createStoryQTE})[kind](opts);
  let collected=false;
  const observer=part?new MutationObserver(()=>{
   if(part.dataset.state!=='success'||collected)return;
   collected=true;remember(name,Number(part.dataset.mastery));
   if(['kiln','emb'].includes(name))shelf.add(name,part,vessel);
  }):null;
  if(part){observer.observe(part,{attributes:true,attributeFilter:['data-state']});gate.block();
   const b=part.querySelector('.kiln-next,.emb-continue,.emb-next,.shadow-next');
   if(b){const label=()=>{if(!b.hidden&&part.dataset.state==='success'&&b.textContent!=='查看成绩')b.textContent='查看成绩';};label();const lo=new MutationObserver(label);lo.observe(b,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});controller.signal.addEventListener('abort',()=>lo.disconnect(),{once:true});}
  }
  dispose=()=>{observer?.disconnect();gate.cleanup();controller.abort();};
 }
 function switchTo(name,force=false){
  if(!Object.hasOwn(acts,name))name='wheel';
  if(id===name&&!force&&!changeTimer)return;closeMenus();if(result.open)result.close();clearTimeout(changeTimer);
  const render=()=>{changeTimer=null;dispose?.();shade.hidden=true;host.classList.remove('exiting');mount(name);};
  if(!id||reduced)render();
  else {host.classList.add('exiting');shade.hidden=false;changeTimer=setTimeout(render,200);}
 }
 function navigate(){switchTo(location.hash.slice(1));}
 window.addEventListener('hashchange',navigate);navigate();
})();
