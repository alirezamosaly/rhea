'use strict';
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const appear = (el) => {
  if (!motion.matches && el.animate) el.animate([
    {opacity:.25, transform:'translateY(6px)'}, {opacity:1,transform:'translateY(0)'}
  ],{duration:320,easing:'cubic-bezier(.16,1,.3,1)'});
};

const header = $('#site-header');
const nav = $('#navigation');
const links = $$('a',nav);
const hashLinks = links.filter(link => Boolean(link.hash));
const menu = $('#menu-button');
const sections = hashLinks.map(link => $(link.hash)).filter(Boolean);
const tech = $('#technik');
let section = 0;
let scheduled = false;
function updateHeader(){
  scheduled = false;
  const height = header.offsetHeight;
  const current = sections.reduce((match, el, i) =>
    el.getBoundingClientRect().top <= height + innerHeight * .24 ? i : match, 0);
  const atBottom = Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight-4;
  const next = atBottom ? sections.length - 1 : current;
  if (next !== section && hashLinks[next]) {
    hashLinks[section]?.removeAttribute('aria-current');
    hashLinks[next].setAttribute('aria-current','location');
    section = next;
  }
  header.classList.toggle('light', false);
}
function schedule(){
  if(!scheduled){ scheduled=true; requestAnimationFrame(updateHeader); }
}
addEventListener('scroll', schedule, {passive:true});
addEventListener('resize', schedule);
addEventListener('pageshow', schedule);
updateHeader();
function openMenu(open){
  nav.classList.toggle('open',open);
  menu.setAttribute('aria-expanded',String(open));
  menu.setAttribute('aria-label',open?'Menü schließen':'Menü öffnen');
}
menu.addEventListener('click',e=>{
  const opening=!nav.classList.contains('open');
  openMenu(opening);
  if(opening && e.detail===0)links[0].focus();
});
document.addEventListener('click', e=>{
  if(nav.classList.contains('open') && !menu.contains(e.target))openMenu(false);
});
header.addEventListener('focusout',e=>{if(!header.contains(e.relatedTarget))openMenu(false)});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(nav.classList.contains('open')){openMenu(false);menu.focus()}
    $('.notice').classList.remove('on');
  }
});
/* Each selection has its own illustration. Small electronics are grouped on
   the board in the exploded overview and isolated in the parts browser. */
const parts = [
  {id:'ring',name:'LED-Ring',text:'Ein sanfter Lichtimpuls am Fuß der Flasche erinnert dich daran, einen Schluck zu trinken.'},
  {id:'controller',name:'Mikrocontroller',text:'Der Mikrochip verarbeitet die Signale der Sensoren und steuert den LED-Ring.'},
  {id:'sensor',name:'Bewegungssensor',text:'Wenn du die Flasche bewegst, erfasst der Sensor die Bewegung und gibt ein Signal an den Mikrocontroller weiter.'},
  {id:'battery',name:'Akku und Akkuhalter',label:'Akkuhalter',text:'Der Akku liefert die Energie für Licht und Elektronik. Der Halter fixiert ihn im Sockel.'},
  {id:'cover',name:'Docking-Verschluss',text:'Der Verschluss bildet den unteren Abschluss des Sockels und deckt die Elektronik ab.'},
  {id:'dock',name:'Docking-Aufnahme',text:'Die Aufnahme verbindet das Docking-Modul mit dem Flaschenkörper.'},
  {id:'coupler',name:'Lichtkopplung',text:'Die Lichtkopplung liegt zwischen LED-Ring und Flasche. Sie leitet das Licht in den Flaschenkörper.'},
  {id:'body',name:'Flaschenkörper',text:'Die lichtdurchlässige Wand verteilt den Schein des LED-Rings über die Flasche.'},
  {id:'board',name:'Leiterplatte',group:1,text:'Die Leiterplatte trägt die elektronischen Bauteile. Ihre Leiterbahnen verbinden die Komponenten miteinander.'},
  {id:'contacts',name:'Elektroden',group:1,text:'Die Elektroden bilden die Kontaktflächen der Berührungserkennung.'},
  {id:'diode',name:'LED',group:0,text:'Eine Leuchtdiode erzeugt einen Lichtpunkt. Mehrere dieser Lichtpunkte bilden den LED-Ring.'},
  {id:'touch',name:'Touch-Controller',group:1,text:'Der Touch-Controller wertet die Signale der Elektroden aus und meldet Berührungen an den Mikrocontroller.'},
  {id:'resistor',name:'Widerstand',group:1,text:'Ein Widerstand begrenzt den Strom in einem Teil der Schaltung.'}
];
const selectors=$('.selectors');
const buttons=$$('button',selectors);
const elements=$$('[data-piece]');
const toggle=$('#toggle');
const detail=$('#detail');
const detailImage=$('#magnify');
const srcFor=part=>'assets/rhea-landing/assets/parts/'+part.id+'.webp';
function drawPart(frame,part){
  const photo=$('image',frame);
  const isBody=part.id==='body';
  if(!isBody)photo.setAttribute('href',srcFor(part));
  photo.toggleAttribute('hidden',isBody);
  $('use',frame).toggleAttribute('hidden',!isBody);
}
let currentPart=0;
function selectPart(index){
  if(currentPart===index)return;
  currentPart=index;
  const part=parts[index];
  const group=part.group??index;
  buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
  elements.forEach(el=>el.classList.toggle('selected',Number(el.dataset.piece)===group));
  drawPart(detailImage,part);
  $('h3',detail).textContent=part.name;
  $('p',detail).textContent=part.text;
  $('.closeup',detail).setAttribute('aria-label',part.name+' vergrößern');
  appear(detail);
}
function choose(index){
  if(tech.classList.contains('compact'))return;
  selectPart(index);
  const edge=detail.parentElement.getBoundingClientRect().bottom+10;
  if(edge>innerHeight && innerHeight>=490){
    const keep=buttons[0].getBoundingClientRect().top-header.offsetHeight-8;
    const shift=Math.min(edge-innerHeight,keep);
    if(shift>0)window.scrollBy({top:shift,behavior:motion.matches?'instant':'smooth'});
  }
}
elements.forEach(element=>element.addEventListener('click',()=>choose(Number(element.dataset.piece))));
buttons.forEach((button,index)=>{
  const area=button.parentElement;
  const piece=elements.find(el=>Number(el.dataset.piece)===index);
  area.addEventListener('click',()=>choose(index));
  area.addEventListener('pointerenter',()=>piece.classList.add('preview'));
  area.addEventListener('pointerleave',()=>piece.classList.remove('preview'));
  button.addEventListener('keydown',e=>{
    const jump={ArrowRight:index+1,ArrowDown:index+1,ArrowLeft:index-1,ArrowUp:index-1,Home:0,End:buttons.length-1};
    if(!Object.hasOwn(jump,e.key))return;
    e.preventDefault();
    const next=(jump[e.key]+buttons.length)%buttons.length;
    choose(next);
    buttons[next].focus({preventScroll:true});
  });
});
function showPieces(expand){
  selectors.inert=!expand;
  tech.classList.toggle('compact',!expand);
  toggle.setAttribute('aria-expanded',String(expand));
  $('span',toggle).textContent=expand?'Zusammenfügen':'Zerlegen';
  $('use',toggle).setAttribute('href', expand?'#cube':'#layers');
}
let visited=false;
function openParts(){
  visited=true;
  showPieces(true);
}
toggle.addEventListener('click',()=>{
  visited=true;
  showPieces(tech.classList.contains('compact'));
});
$$('a[href="#technik"]').forEach(a=>a.addEventListener('click',openParts));
if('IntersectionObserver' in window){
  const observer = new IntersectionObserver(entries=>{
    if(entries.some(entry=>entry.isIntersecting)){
      if(!visited)openParts();
      observer.disconnect();
    }
  },{rootMargin:'0px 0px -15% 0px'});
  observer.observe($('#parts'));
}else openParts();

const movie=$('#movie');
const video=$('video',movie);
const film=$('#film');
if(film){
  film.addEventListener('click',()=>{
    movie.showModal();
    video.play().catch(()=>{ /* The browser may require its native play control. */ });
  });
}
movie.addEventListener('close',()=>{video.pause();video.currentTime=0});
$$('dialog').forEach(dialog=>{
  $('.close',dialog).addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
});
const scenes=$$('.scene');
const gallery=$('#lightbox');
const large=$('#large-photo');
let displayed=0;
const thumbnails=scenes.map((scene,i)=>{
  const source=$('img',scene);
  const preview=document.createElement('button');
  preview.type='button';
  preview.setAttribute('aria-label',$('span',scene).textContent+' anzeigen');
  const img=new Image();
  img.src=source.getAttribute('src');
  img.alt='';
  preview.append(img);
  $('.thumbs').append(preview);
  preview.addEventListener('click',()=>showPhoto(i));
  scene.addEventListener('click',()=>{
    showPhoto(i);
    gallery.showModal();
  });
  return preview;
});
function showPhoto(index){
  displayed=(index+scenes.length)%scenes.length;
  const selected=scenes[displayed];
  const photo=$('img',selected);
  large.src=photo.src;
  large.alt=photo.alt;
  $('figcaption',gallery).textContent=$('span',selected).textContent;
  thumbnails.forEach((item,i)=>item.setAttribute('aria-pressed',String(displayed===i)));
  appear(large);
}
gallery.addEventListener('keydown',e=>{
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault();
    showPhoto(displayed+(e.key==='ArrowRight'?1:-1));
    if(thumbnails.includes(document.activeElement))thumbnails[displayed].focus();
  }
});
let start;
large.addEventListener('touchstart',e=>{
  start=e.touches.length===1?e.touches[0]:null;
},{passive:true});
large.addEventListener('touchend',e=>{
  if(!start)return;
  const dx=e.changedTouches[0].clientX-start.clientX;
  const dy=e.changedTouches[0].clientY-start.clientY;
  if(Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.5)showPhoto(displayed+(dx<0?1:-1));
  start=null;
},{passive:true});

const partView=$('#part-view');
const macro=$('.macro',partView);
const switcher=$('.switch',partView);
function focusPart(index){
  selectPart(index);
  drawPart(macro,parts[index]);
  $('#part-title').textContent=parts[index].name;
  $('#part-text').textContent=parts[index].text;
  $$('.switch button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));
  appear(macro);
}
parts.forEach((part,index)=>{
  const btn=document.createElement('button');
  btn.type='button';
  btn.textContent=part.label||part.name;
  btn.addEventListener('click',()=>focusPart(index));
  switcher.append(btn);
});
function showDetail(){
  openParts();
  focusPart(currentPart);
  partView.showModal();
  partView.scrollTop=0;
}
$('#all-parts').addEventListener('click',showDetail);
$('.closeup').addEventListener('click',showDetail);
partView.addEventListener('keydown',e=>{
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault();
    focusPart((currentPart+(e.key==='ArrowRight'?1:-1)+parts.length)%parts.length);
    if(switcher.contains(document.activeElement))switcher.children[currentPart].focus();
  }
});
