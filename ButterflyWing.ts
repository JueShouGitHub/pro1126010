export const ButterflyWing = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<title>Butterfly Wing</title>
<style>
html,body{margin:0;padding:0;height:100%;overflow:hidden;background:#2e2440;touch-action:none;
-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
canvas{display:block;touch-action:none}
#fsBtn{position:fixed;top:6px;right:6px;z-index:99;width:42px;height:30px;
background:rgba(255,255,255,0.07);color:rgba(255,255,255,0.65);border:1px solid rgba(255,255,255,0.22);
border-radius:8px;font-size:15px;line-height:1;padding:0;touch-action:none;-webkit-tap-highlight-color:transparent}
</style>
</head>
<body>
<canvas id="cv"></canvas>
<button id="fsBtn" aria-label="Fullscreen">&#9974;</button>
<script>
(function(){
  var b=document.getElementById('fsBtn'),last=0;
  function toggle(){
    var now=Date.now();
    if(now-last<500)return;
    last=now;
    try{
      if(!document.fullscreenElement&&!document.webkitFullscreenElement){
        var el=document.documentElement;
        var fn=el.requestFullscreen||el.webkitRequestFullscreen;
        if(fn){var p=fn.call(el);if(p&&p.catch)p.catch(function(){});}
      }else{
        var ex=document.exitFullscreen||document.webkitExitFullscreen;
        if(ex)ex.call(document);
      }
      setTimeout(function(){window.dispatchEvent(new Event('resize'));},120);
    }catch(e){}
  }
  b.addEventListener('pointerdown',function(e){e.stopPropagation();toggle();});
  b.addEventListener('touchstart',function(e){e.stopPropagation();},{passive:false});
  b.addEventListener('click',function(e){e.stopPropagation();});
  document.addEventListener('fullscreenchange',function(){setTimeout(function(){window.dispatchEvent(new Event('resize'));},150);});
  window.__lw=document.documentElement.clientWidth||window.innerWidth;
  window.__lh=document.documentElement.clientHeight||window.innerHeight;
  setInterval(function(){
    var cw=document.documentElement.clientWidth,ch=document.documentElement.clientHeight;
    var cv=document.querySelector('canvas');
    var stale=cv&&(cv.clientWidth!==cw||cv.clientHeight!==ch);
    if(stale||(cw&&cw!==window.__lw)||(ch&&ch!==window.__lh)){
      window.__lw=cw||window.innerWidth;window.__lh=ch||window.innerHeight;
      try{window.dispatchEvent(new Event('resize'));}catch(e){}
    }
  },250);
  if(window.visualViewport)window.visualViewport.addEventListener('resize',function(){window.dispatchEvent(new Event('resize'));});
})();
</script>

<script>
(function(){
'use strict';
/* ===================== Butterfly Wing =====================
   One wing of the butterfly is painted; the other is blank.
   Tap cells on the blank wing to cycle their colours until it
   mirrors the painted one perfectly. A finished wing shimmers
   and the butterfly takes off - and any cell can always be
   cycled again, so symmetry is never out of reach. */

var cv=document.getElementById('cv'),ctx=cv.getContext('2d');
var W=390,H=844,DPR=1;
var PHASE_START='start',PHASE_PLAY='play';
var phase=PHASE_START,winT=0,clock=0;
var level=1,score=0,best=0;
var msg='',msgT=0;
var lastInput=0;

var WCOLS=3,WROWS=4;   /* cells per wing */
var PALETTE=['#e05656','#4aa8e0','#ffd43b','#69c96a']; /* plus -1 empty */
var leftWing=[];   /* -1 or palette idx */
var rightWing=[];
var wig=0;
var bodyX=0,bodyY=0,wingW=0,wingH=0,wingTop=0;
var sparkle=0;

/* ---- sound / haptics ---- */
var AC=null;
function playSound(type){
  try{
    if(!AC)AC=new (window.AudioContext||window.webkitAudioContext)();
    if(AC.state==='suspended')AC.resume();
    var o=AC.createOscillator(),g=AC.createGain();
    o.connect(g);g.connect(AC.destination);
    var t=AC.currentTime;
    if(type==='tap'){o.frequency.setValueAtTime(420,t);o.frequency.exponentialRampToValueAtTime(560,t+0.06);g.gain.setValueAtTime(0.05,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.08);o.start(t);o.stop(t+0.09);}
    else if(type==='good'){o.frequency.setValueAtTime(660,t);o.frequency.exponentialRampToValueAtTime(1320,t+0.2);g.gain.setValueAtTime(0.09,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.25);o.start(t);o.stop(t+0.26);}
    else if(type==='fan'){o.frequency.setValueAtTime(523,t);o.frequency.setValueAtTime(659,t+0.09);o.frequency.setValueAtTime(784,t+0.18);o.frequency.setValueAtTime(1047,t+0.27);g.gain.setValueAtTime(0.09,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.5);o.start(t);o.stop(t+0.5);}
  }catch(e){}
}
function vibrate(ms){try{if(navigator.vibrate)navigator.vibrate(ms);}catch(e){}}

/* ---- level ---- */
function genLevel(){
  leftWing=[];
  rightWing=[];
  var filled=Math.min(WCOLS*WROWS,3+level);
  var cells=[];
  for(var i=0;i<WCOLS*WROWS;i++)cells.push(i);
  for(var k=cells.length-1;k>0;k--){
    var j=Math.floor(Math.random()*(k+1));
    var t=cells[k];cells[k]=cells[j];cells[j]=t;
  }
  for(var c2=0;c2<WCOLS*WROWS;c2++)leftWing.push(-1);
  for(var f2=0;f2<filled;f2++){
    leftWing[cells[f2]]=Math.floor(Math.random()*PALETTE.length);
  }
  for(var r2=0;r2<WCOLS*WROWS;r2++)rightWing.push(-1);
  computeLayout();
  sparkle=0;
  msg='LEVEL '+level;msgT=1.1;
}
function newGame(){level=1;score=0;genLevel();}
function computeLayout(){
  wingW=Math.round(W*0.3);
  wingH=Math.round(H*0.4);
  wingTop=Math.round(H*0.26);
  bodyX=Math.round(W/2);
  bodyY=wingTop+Math.round(wingH/2);
}

/* ---- match check ---- */
function allMirror(){
  for(var r=0;r<WROWS;r++){
    for(var c=0;c<WCOLS;c++){
      /* mirror across body: left col c <-> right col (WCOLS-1-c) */
      var li=r*WCOLS+c;
      var ri=r*WCOLS+(WCOLS-1-c);
      if(rightWing[ri]!==leftWing[li])return false;
    }
  }
  return true;
}

/* ---- actions ---- */
function tapCell(i){
  if(phase!==PHASE_PLAY||winT>0)return null;
  if(i<0||i>=WCOLS*WROWS)return null;
  rightWing[i]=(rightWing[i]+2)%(PALETTE.length+1)-1;
  playSound('tap');vibrate(6);
  score+=2;
  if(score>best){best=score;try{localStorage.setItem('butterflywing_best',String(best));}catch(e){}}
  if(allMirror()){
    var pts=50+level*10;
    score+=pts;
    if(score>best){best=score;try{localStorage.setItem('butterflywing_best',String(best));}catch(e){}}
    msg='SYMMETRY!  +'+pts;msgT=1.6;
    winT=1.6;
    sparkle=1.6;
    playSound('good');vibrate(40);
    return 'win';
  }
  return rightWing[i];
}

/* ---- update ---- */
function update(dt){
  if(msgT>0)msgT-=dt;
  if(wig>0)wig-=dt;
  if(sparkle>0)sparkle-=dt;
  if(phase!==PHASE_PLAY)return;
  if(winT>0){
    winT-=dt;
    if(winT<=0){winT=0;level++;genLevel();}
    return;
  }
}

/* ---- input ---- */
function cellAt(x,y){
  /* right wing occupies from bodyX+14 to bodyX+14+wingW */
  var rx=bodyX+14;
  if(x<rx||x>rx+wingW||y<wingTop||y>wingTop+wingH)return -1;
  var c=Math.floor((x-rx)/(wingW/WCOLS));
  var r=Math.floor((y-wingTop)/(wingH/WROWS));
  if(c<0||c>=WCOLS||r<0||r>=WROWS)return -1;
  return r*WCOLS+c;
}
function inputDown(x,y){
  if(phase===PHASE_START){phase=PHASE_PLAY;newGame();return;}
  if(winT>0){winT=Math.min(winT,0.06);return;}
  var i=cellAt(x,y);
  if(i>=0)tapCell(i);
}
function handleDown(x,y){
  var now=Date.now();
  if(now-lastInput<40)return;
  lastInput=now;
  inputDown(x,y);
}

/* ---- drawing ---- */
function drawWingCell(cx,cy,cw,ch,col,ghost){
  if(col>=0){
    ctx.fillStyle=col<0?'transparent':PALETTE[col];
    ctx.beginPath();
    ctx.moveTo(cx+cw*0.18,cy+ch*0.12);
    ctx.quadraticCurveTo(cx+cw*1.05,cy+ch*0.1,cx+cw*0.95,cy+ch*0.5);
    ctx.quadraticCurveTo(cx+cw*1.05,cy+ch*0.9,cx+cw*0.18,cy+ch*0.88);
    ctx.quadraticCurveTo(cx+cw*0.02,cy+ch*0.5,cx+cw*0.18,cy+ch*0.12);
    ctx.fill();
  }else if(ghost){
    ctx.strokeStyle='rgba(255,255,255,0.18)';
    ctx.lineWidth=1.5;
    ctx.beginPath();
    ctx.moveTo(cx+cw*0.18,cy+ch*0.12);
    ctx.quadraticCurveTo(cx+cw*1.05,cy+ch*0.1,cx+cw*0.95,cy+ch*0.5);
    ctx.quadraticCurveTo(cx+cw*1.05,cy+ch*0.9,cx+cw*0.18,cy+ch*0.88);
    ctx.quadraticCurveTo(cx+cw*0.02,cy+ch*0.5,cx+cw*0.18,cy+ch*0.12);
    ctx.stroke();
  }
}
function draw(){
  ctx.clearRect(0,0,W,H);
  var g=ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#3a2c58');g.addColorStop(0.6,'#2e2440');g.addColorStop(1,'#241c33');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  /* fireflies */
  ctx.fillStyle='rgba(255,230,140,0.5)';
  for(var f2=0;f2<6;f2++){
    var fx=(Math.sin(clock*0.7+f2*2.1)*0.5+0.5)*W;
    var fy=H*0.1+((Math.cos(clock*0.5+f2*1.7)*0.5+0.5))*(H*0.8);
    ctx.beginPath();ctx.arc(fx,fy,2.2,0,6.283);ctx.fill();
  }
  if(phase===PHASE_START){drawStart();return;}
  drawHUD();
  var flap=Math.sin(clock*2.4)*0.04;
  ctx.save();
  ctx.translate(bodyX,bodyY);
  ctx.rotate(flap);
  /* left wing (painted) */
  for(var r=0;r<WROWS;r++){
    for(var c=0;c<WCOLS;c++){
      var li=r*WCOLS+c;
      var cw=wingW/WCOLS,chh=wingH/WROWS;
      var cx=-14-cw*(WCOLS-c)+ (WCOLS-1-c)*0; /* mirrored placement */
      var px=-14-(c+1)*cw+cw*0.06;
      var py=wingTop-bodyY+r*chh;
      drawWingCell(px,py,cw,chh,leftWing[li],false);
    }
  }
  /* right wing (player) */
  for(var r2=0;r2<WROWS;r2++){
    for(var c3=0;c3<WCOLS;c3++){
      var ri=r2*WCOLS+c3;
      var cw2=wingW/WCOLS,ch2=wingH/WROWS;
      var px2=14+c3*cw2-cw2*0.06;
      var py2=wingTop-bodyY+r2*ch2;
      var mirrored=leftWing[r2*WCOLS+(WCOLS-1-c3)];
      drawWingCell(px2,py2,cw2,ch2,rightWing[ri],rightWing[ri]<0);
      /* soft dot hint showing the mirror target is filled */
      if(rightWing[ri]<0&&mirrored>=0){
        ctx.fillStyle='rgba(255,255,255,0.28)';
        ctx.beginPath();ctx.arc(px2+cw2*0.5,py2+ch2*0.5,3,0,6.283);ctx.fill();
      }
    }
  }
  /* body */
  var bg=ctx.createLinearGradient(-8,-34,8,34);
  bg.addColorStop(0,'#6a5a3a');bg.addColorStop(0.5,'#4a3d26');bg.addColorStop(1,'#332a18');
  ctx.fillStyle=bg;
  ctx.beginPath();ctx.ellipse(0,0,10,36,0,0,6.283);ctx.fill();
  /* antennae */
  ctx.strokeStyle='#4a3d26';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(-3,-34);ctx.quadraticCurveTo(-12,-52,-20,-56);ctx.stroke();
  ctx.beginPath();ctx.moveTo(3,-34);ctx.quadraticCurveTo(12,-52,20,-56);ctx.stroke();
  ctx.fillStyle='#4a3d26';
  ctx.beginPath();ctx.arc(-20,-56,2.5,0,6.283);ctx.fill();
  ctx.beginPath();ctx.arc(20,-56,2.5,0,6.283);ctx.fill();
  ctx.restore();
  /* sparkle overlay on win */
  if(sparkle>0){
    ctx.globalAlpha=Math.min(1,sparkle);
    for(var sp=0;sp<10;sp++){
      var ang=sp*0.628+clock*2;
      var rr=(1.6-sparkle)*120;
      var sx=bodyX+Math.cos(ang)*rr;
      var sy=bodyY+Math.sin(ang)*rr*0.6;
      ctx.fillStyle='#ffd43b';
      ctx.beginPath();ctx.arc(sx,sy,3.5,0,6.283);ctx.fill();
    }
    ctx.globalAlpha=1;
  }
  /* palette hint */
  ctx.fillStyle='rgba(240,240,230,0.75)';ctx.font='12px system-ui,sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText('tap cells on the right wing to cycle colours',W/2,H-46);
  if(msgT>0&&msg){
    ctx.globalAlpha=Math.min(1,msgT*2);
    ctx.fillStyle=msg.indexOf('SYMMETRY')>0?'#ffd43b':'#f4f0e6';
    ctx.font='bold 16px system-ui,sans-serif';
    ctx.fillText(msg,W/2,areaTop());
    ctx.globalAlpha=1;
  }
  if(winT>0)drawBanner();
}
function areaTop(){return 58;}
function drawHUD(){
  ctx.textAlign='left';ctx.textBaseline='middle';
  ctx.fillStyle='#f4f0e6';ctx.font='bold 19px system-ui,sans-serif';
  ctx.fillText('LEVEL '+level,16,32);
  ctx.font='12px system-ui,sans-serif';ctx.fillStyle='rgba(244,240,230,0.7)';
  ctx.fillText('SCORE '+score,16,54);
  ctx.textAlign='right';
  ctx.fillText('BEST '+best,W-64,54);
  ctx.textAlign='center';ctx.fillStyle='#c9a0e8';ctx.font='bold 15px system-ui,sans-serif';
  ctx.fillText('MIRROR THE WING',W/2,32);
}
function drawBanner(){
  ctx.fillStyle='rgba(46,36,64,0.55)';ctx.fillRect(0,0,W,H);
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#c9a0e8';ctx.font='bold 34px system-ui,sans-serif';
  ctx.fillText('WINGS MATCHED!',W/2,H*0.4);
  ctx.fillStyle='#f4f0e6';ctx.font='bold 20px system-ui,sans-serif';
  ctx.fillText('+'+(50+level*10),W/2,H*0.4+46);
}
function drawStart(){
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#c9a0e8';ctx.font='bold 40px system-ui,sans-serif';
  ctx.fillText('BUTTERFLY WING',W/2,H*0.18);
  ctx.fillStyle='rgba(244,240,230,0.9)';ctx.font='16px system-ui,sans-serif';
  ctx.fillText('The left wing is painted. Tap cells',W/2,H*0.18+56);
  ctx.fillText('on the right wing to cycle colours',W/2,H*0.18+84);
  ctx.fillText('until it mirrors perfectly',W/2,H*0.18+112);
  ctx.globalAlpha=0.5+0.5*Math.sin(clock*3);
  ctx.fillStyle='#f4f0e6';ctx.font='bold 22px system-ui,sans-serif';
  ctx.fillText('TAP TO START',W/2,H*0.62);
  ctx.globalAlpha=1;
}

/* ---- main loop ---- */
var last=0;
function frame(ts){
  var dt=(ts-last)/1000;
  if(!(dt>0)||dt>0.05)dt=0.016;
  last=ts;
  clock+=dt;
  try{
    update(dt);
    draw();
  }catch(e){}
  requestAnimationFrame(frame);
}

/* ---- boot ---- */
function resize(){
  W=window.innerWidth||W;H=window.innerHeight||H;
  DPR=Math.min(2,window.devicePixelRatio||1);
  cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);
  cv.style.width=W+'px';cv.style.height=H+'px';
  ctx.setTransform(DPR,0,0,DPR,0,0);
  computeLayout();
}
window.addEventListener('resize',resize);
window.addEventListener('orientationchange',function(){setTimeout(resize,120);});
window.addEventListener('touchstart',function(e){
  if(e.cancelable)e.preventDefault();
  var t=e.changedTouches[0];
  handleDown(t.clientX,t.clientY);
},{passive:false});
window.addEventListener('touchend',function(e){
  if(e.cancelable)e.preventDefault();
},{passive:false});
window.addEventListener('mousedown',function(e){handleDown(e.clientX,e.clientY);});

try{best=parseInt(localStorage.getItem('butterflywing_best')||'0',10)||0;}catch(e){best=0;}
resize();
newGame();
phase=PHASE_START;
requestAnimationFrame(frame);

/* ================= test api ================= */
var api={
  state:function(){return {phase:phase,level:level,score:score,best:best,
    winT:winT,msg:msg,
    left:leftWing.slice(),right:rightWing.slice(),
    mirror:function(){return allMirror();},
    bodyX:bodyX,bodyY:bodyY,wingW:wingW,wingH:wingH,wingTop:wingTop};},
  tap:function(i){return tapCell(i);},
  cellAt:function(x,y){return cellAt(x,y);},
  newGame:function(){newGame();},
  tick:function(dt){var s;while(dt>0){s=Math.min(0.016,dt);update(s);dt-=s;}}
};
if(typeof window!=='undefined')window.__wing=api;
})();
</script>
</body>
</html>
`;