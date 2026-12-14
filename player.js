'use strict';
const $=id=>document.getElementById(id);
const root=document.documentElement,stage=$('stage'),slides=Array.from(stage.querySelectorAll('.slide'));
const toc=$('toc'), controls=$('controls'), motion=matchMedia('(prefers-reduced-motion: reduce)');
let index=0, step=0, presenting=false, idleTimer=0, touch=null;
const limit=n=>Math.max(0,Math.min(slides.length-1,n));
const readHash=()=>limit(Number(location.hash.match(/^#(?:slide-)?([0-9]+)$/)?.[1]||1)-1);
const topicNames=new Map(slides.filter(s=>s.querySelector('.title')).map(s=>[s.dataset.topic,s.querySelector('.title').textContent]));
const slideTitle=i=>topicNames.get(slides[i].dataset.topic);
const cues=slides.map((slide,i)=>{
  const groups=slide.dataset.cues.split('|').filter(Boolean).map(group=>group.split(',').map($));
  groups.forEach((group,j)=>group.forEach(item=>item.dataset.step=j+1));

  const first=slide.dataset.part==='1',li=first?document.createElement('li'):$('list').lastElementChild;
  const button=document.createElement('button'),number=document.createElement('span');
  number.textContent=i+1;
  button.setAttribute('aria-label','Slide '+(i+1)+'. '+slideTitle(i));
  button.append(number,first?slideTitle(i):'');
  button.addEventListener('click',()=>{toc.close();show(i);});
  li.append(button);if(first)$('list').append(li);
  return groups;
});
$('total').textContent=slides.length;
const items=Array.from($('list').querySelectorAll('button'));
function announce(message){$('status').textContent=message}
function paint(animate=false){
  const slide=slides[index],total=cues[index].length;
  const done=step>=total;
  // Changes to the slide or playback mode reset its layers without an entrance animation.
  if(!animate)slide.classList.add('instant');
  cues[index].forEach((group,n)=>group.forEach(node=>{
    node.classList.toggle('unrevealed',n>=step);
    node.setAttribute('aria-hidden',String(n>=step));
  }));
  if(!animate){void slide.offsetWidth;slide.classList.remove('instant')}
  $('number').textContent=index+1;
  $('count').setAttribute('aria-label','Slide '+(index+1)+' of '+slides.length+'. Go to slide');
  $('back').disabled=index===0;
  const last=index===slides.length-1 && done;
  $('demo').hidden=!last;
  $('next').hidden=last;
  $('next').setAttribute('aria-label',done?'Next slide':'Reveal step '+(step+1)+' of '+total);
  $('next').title=(done?'Next slide':'Reveal step '+(step+1)+' of '+total)+' (→)';
  $('step').hidden=!presenting||!total||motion.matches;
  $('step').textContent=done?'Complete':'Next reveal '+(step+1)+' / '+total;
  $('present').setAttribute('aria-pressed',String(presenting));
  $('present').querySelector('span').textContent=presenting?'End':'Present';
  $('present').title=presenting?'Show complete slides (P)':'Present with reveals (P)';
  $('present').setAttribute('aria-label',presenting?'End step-by-step reveals':'Present with step-by-step reveals');
  controls.style.setProperty('--progress',((index+1)/slides.length*100)+'%');
  document.body.classList.toggle('presenting',presenting);
  announce('Slide '+(index+1)+' of '+slides.length+'. '+slideTitle(index)+(presenting&&total&&!motion.matches?'. Step '+step+' of '+total:''));
  window.dispatchEvent(new Event('slidechange'));
}
function show(i,complete=false,route=true){
  index=limit(i);
  step=complete||!presenting||motion.matches?cues[index].length:0;
  slides.forEach((s,j)=>{
    s.hidden=index!==j;
    if(index===j)items[j].setAttribute('aria-current','page');
    else items[j].removeAttribute('aria-current');
  });
  stage.scrollTop=0;
  paint();
  if(route && readHash()!==index)history.replaceState(null,'','#slide-'+(index+1));
  document.title=(index?slideTitle(index)+' · ':'')+'Ethics and Capstone · AAOT Module 8';
}
function forward(){
  if(step<cues[index].length){step++;paint(true)}
  else if(index<slides.length-1)show(index+1);
  else {wake();$('demo').focus({preventScroll:true})}
}
function back(){if(index>0)show(index-1,true)}
function toggle(){presenting=!presenting;show(index)}
function overview(){
  if(toc.open){toc.close();return}
  toc.showModal();items[index].focus();items[index].scrollIntoView({block:'nearest'});
}
function wake(){
  root.classList.remove('quiet');
  clearTimeout(idleTimer);
  if(root.classList.contains('full') && !toc.open){
    idleTimer=setTimeout(()=>{if(!controls.matches(':hover'))root.classList.add('quiet')},2400);
  }
}
async function fullscreen(){
  try {
    if(document.fullscreenElement)await document.exitFullscreen();
    else await root.requestFullscreen();
  } catch {announce('Full screen is unavailable in this browser.')}
}
document.addEventListener('fullscreenchange',()=>{
  const full=!!document.fullscreenElement;
  root.classList.toggle('full',full);
  $('expand').setAttribute('aria-label',full?'Exit full screen':'Full screen');
  $('expand').title=(full?'Exit full screen':'Full screen')+' (F)';
  wake();
});
if(!document.fullscreenEnabled)$('expand').hidden=true;
$('expand').onclick=fullscreen;
$('back').onclick=back;$('next').onclick=forward;$('present').onclick=toggle;
$('overview').onclick=overview;$('count').onclick=overview;$('close').onclick=()=>toc.close();
toc.addEventListener('click',e=>{if(e.target===toc)toc.close()});
toc.addEventListener('close',wake);
controls.addEventListener('click',e=>{
  if(e.detail>0 && document.activeElement instanceof HTMLElement && controls.contains(document.activeElement))document.activeElement.blur();
  wake();
});
function shortcut(event){
  if(event.altKey||event.ctrlKey||event.metaKey||event.defaultPrevented)return;
  const k=event.key.toLowerCase();
  if(toc.open){if(k==='g')toc.close();return}
  if((k===' '||k==='enter')&&event.target.closest('button,a,summary,input,textarea'))return;
  const map={arrowright:forward,pagedown:forward,' ':forward,enter:forward,arrowleft:back,pageup:back,home:()=>show(0),end:()=>show(slides.length-1,true),p:toggle,g:overview,f:fullscreen,escape:()=>{if(presenting)toggle()},r:()=>{if(presenting)show(index)},n:()=>{if(!$('notes').hidden)$('notes').click()}};
  if(stage.scrollHeight<=stage.clientHeight+2){map.arrowdown=forward;map.arrowup=back}
  if(Object.hasOwn(map,k)){event.preventDefault();if(!event.repeat)map[k]()}
}
document.addEventListener('keydown',shortcut);
window.addEventListener('hashchange',()=>show(readHash(),false,false));
motion.addEventListener('change',()=>show(index,true));
stage.addEventListener('touchstart',ev=>{
  touch=ev.touches.length===1?[ev.touches[0].clientX,ev.touches[0].clientY]:null;
},{passive:true});
stage.addEventListener('touchend',ev=>{
  if(!touch||ev.touches.length||window.visualViewport?.scale>1.01)return;
  const dx=ev.changedTouches[0].clientX-touch[0],dy=ev.changedTouches[0].clientY-touch[1];touch=null;
  if(Math.abs(dx)>55 && Math.abs(dx)>2*Math.abs(dy)){if(dx<0)forward();else back()}
  else wake();
},{passive:true});
stage.addEventListener('touchcancel',()=>{touch=null});
stage.addEventListener('click',e=>{
  if(!presenting||e.pointerType==='touch'||getSelection().toString()||e.detail>1)return;
  if(e.clientX<innerWidth*0.2)back();else forward();
});
document.addEventListener('pointermove',wake,{passive:true});
document.addEventListener('pointerdown',wake,{passive:true});
show(readHash(),true,false);
