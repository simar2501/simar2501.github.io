const canvas=document.querySelector('#garden'),ctx=canvas.getContext('2d')
const still=matchMedia('(prefers-reduced-motion:reduce)')
let seed=83,w,h,blooms=[],pollen=[],mouse=-500,drift=0,frame=0,prev=0
const rand=()=>((seed=seed*16807%2147483647)/2147483647)
function flower(n,color,core){
 const tile=document.createElement('canvas')
 tile.width=tile.height=180
 const c=tile.getContext('2d')
 c.translate(90,90)
 for(let i=0;i<n;i++){
  c.rotate(2*Math.PI/n)
  const width=185/n
  c.fillStyle=color
  c.beginPath();c.moveTo(0,0)
  c.bezierCurveTo(-width,-28,-width*1.6,-89,0,-80)
  c.bezierCurveTo(width*1.5,-88,width,-28,0,0);c.fill()
  c.strokeStyle='#96244028';c.lineWidth=1.4;c.beginPath();c.moveTo(0,-12);c.lineTo(0,-60);c.stroke()
 }
 c.fillStyle=core;c.beginPath();c.arc(0,0,18,0,7);c.fill()
 for(let i=0;i<25;i++){const a=i*2.4,r=rand()*17;c.fillStyle=i%2?'#fff4a7':'#c47727';c.beginPath();c.arc(Math.cos(a)*r,Math.sin(a)*r,1.8,0,7);c.fill()}
 return tile
}
const petals=[flower(14,'#fffef6','#ffc74e'),flower(8,'#ff806e','#ffdf65'),flower(9,'#fca4b2','#82404c'),flower(10,'#ffcf62','#b77328'),flower(9,'#8298ed','#ffcf66')]
function setup(){
 w=canvas.clientWidth;h=canvas.clientHeight
 let dpr=Math.min(devicePixelRatio,2);canvas.width=w*dpr;canvas.height=h*dpr;ctx.setTransform(dpr,0,0,dpr,0,0)
 blooms=[];seed=521
 for(let i=0;i<Math.max(67,w/10);i++){
  const u=rand(),x=u*w,edge=Math.pow(Math.abs(2*u-1),5)
  const cap=Math.min(h*.16,138)*(.28+edge*.76)
  const layer=rand()
  blooms.push({x,y:h-cap*rand()*(1-layer*.6),r:(6+rand()*11+layer*12)*Math.min(1,w/770+.3),t:rand()*6,lean:(rand()-.5)*85,k:Math.floor(rand()*5),layer})
 }
 blooms.sort((a,b)=>a.layer-b.layer)
 render(0)
}
function render(t){
 ctx.clearRect(0,0,w,h)
 const g=ctx.createLinearGradient(0,h*.935,0,h)
 g.addColorStop(0,'#78a68000');g.addColorStop(1,'#356d5c');ctx.fillStyle=g;ctx.fillRect(0,h*.935,w,h)
 for(const b of blooms){
  const {y,r,lean,k,layer}=b
  const delta=b.x-drift
  const shift=still.matches?0:Math.sin(t*.0013+b.t)*5+delta*Math.exp(-delta*delta/5000)*.48
  const x=b.x+shift
  ctx.strokeStyle=ctx.fillStyle=layer<.33?'#70966c':layer<.65?'#477966':'#285b50'
  ctx.lineWidth=1+r/22;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(b.x+lean*.24,h-27,b.x+lean,h+15);ctx.stroke()
  for(let j=0;j<3;j++){ctx.beginPath();ctx.ellipse(x+lean*.16+(j%2?1:-1)*r*.55,y+r*(1.38+j*.86),r*.25,r*.91,j%2?.84:-.84,0,7);ctx.fill()}
  ctx.save();ctx.translate(x,y);ctx.rotate(b.t+shift*.018);ctx.drawImage(petals[k],-r,-r,2*r,2*r);ctx.restore()
 }
 pollen=pollen.filter(p=>t-p.born<950)
 for(const p of pollen){
  const q=(t-p.born)/950
  ctx.save();ctx.globalAlpha=1-q;ctx.translate(p.x+p.vx*q,p.y-p.vy*q+70*q*q);ctx.rotate(p.vx*q*.04);ctx.fillStyle=p.color;ctx.beginPath();ctx.ellipse(0,0,4,8,0,0,7);ctx.fill();ctx.restore()
 }
}
function loop(t){
 if(!still.matches&&scrollY<h&&t-prev>32&&!document.querySelector('dialog').open){drift+=(mouse-drift)*.095;render(t);prev=t}
 frame=requestAnimationFrame(loop)
}
const hero=document.querySelector('.sky')
hero.onpointermove=e=>{mouse=e.clientX}
hero.onpointerleave=()=>mouse=-500
hero.onpointerdown=e=>{
 if(still.matches||e.target.closest('a,button'))return
 for(let i=0;i<12;i++)pollen.push({x:e.clientX,y:e.clientY-hero.getBoundingClientRect().top,vx:(rand()-.5)*200,vy:rand()*170+45,born:performance.now(),color:['#fff9ed','#ff9586','#ffcd5a'][i%3]})
}
document.querySelectorAll('.art').forEach(el=>{
 el.onpointermove=e=>{
  if(still.matches)return
  const b=el.getBoundingClientRect()
  el.style.setProperty('--rx',(0.5-(e.clientY-b.top)/b.height)*30+'deg')
  el.style.setProperty('--ry',((e.clientX-b.left)/b.width-.5)*30+'deg')
 }
 el.onpointerleave=()=>el.removeAttribute('style')
})
new ResizeObserver(setup).observe(hero);setup();loop(0)
const themeButton=document.querySelector('.theme')
function setNight(isNight){
 document.documentElement.dataset.theme=isNight?'night':'day'
 themeButton.setAttribute('aria-pressed',String(isNight))
 themeButton.title=isNight?'Switch to day':'Switch to night'
 document.querySelector('meta[name=theme-color]').content=isNight?'#101630':'#a9d9ff'
}
themeButton.onclick=()=>{
 setNight(document.documentElement.dataset.theme!=='night')
 try{localStorage.setItem('simar-theme',document.documentElement.dataset.theme)}catch{}
}
setNight(document.documentElement.dataset.theme==='night')
const stars=document.querySelector('.stars')
for(let i=0;i<128;i++){
 const star=document.createElement('b'),size=1+Math.random()**3*2.6
 Object.assign(star.style,{left:Math.random()*100+'%',top:Math.random()*100+'%',width:size+'px',height:size+'px',animationDelay:-Math.random()*6+'s'})
 stars.append(star)
}
document.querySelectorAll('.art').forEach(el=>el.addEventListener('pointermove',e=>{
 if(still.matches)return
 const r=el.getBoundingClientRect()
 el.style.setProperty('--gx',e.clientX-r.left+'px')
 el.style.setProperty('--gy',e.clientY-r.top+'px')
}))
const entrance=new IntersectionObserver(events=>events.forEach(event=>{
 if(event.isIntersecting){event.target.classList.add('in');entrance.unobserve(event.target)}
}))
document.querySelectorAll('article,#about>div,footer h2').forEach(el=>entrance.observe(el))
