const $=s=>document.querySelector(s)
const menu=$('#menu'),eye=$('#eye')
function toggle(on){
 menu.setAttribute('aria-expanded',on)
 $('#nav').classList.toggle('open',on)
}
menu.onclick=()=>{toggle(!$('#nav').classList.contains('open'));if($('#nav').classList.contains('open')) $('#nav a').focus()}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#nav').classList.contains('open')){toggle(false);menu.focus()}})
function contrast(on){
 document.documentElement.classList.toggle('high',on)
 eye.setAttribute('aria-pressed',on)
 try{localStorage.setItem('contrast',String(on))}catch{}
}
try{contrast(localStorage.getItem('contrast')==='true')}catch{}
eye.onclick=()=>contrast(!document.documentElement.classList.contains('high'))
const list=$('[data-cat]')
if(!list&&$('form')) $('form').onsubmit=e=>{e.preventDefault();location.href='search.html#q='+encodeURIComponent($('input').value)}
if(list){
 const cat=list.dataset.cat, input=$('input'), buttons=[...list.querySelectorAll('.filters button')]
 const rows=records.filter(x=>cat==='search'||x.cat===cat)
 const cards=[...list.querySelectorAll('.card')]
 const clean=s=>s.toLowerCase().replaceAll('ё','е').replace(/[^а-яa-z0-9]+/g,' ').trim()
 let active=0
 input.value=new URLSearchParams(location.hash.slice(1)).get('q')||''
 function render(){
 const terms=clean(input.value).split(' ')
 let count=0
 rows.forEach((x,i)=>{
 const text=clean([x.t,x.date,x.b,x.tag,x.section,x.src].join(' '))
 const match=(!active||buttons[active].textContent===(cat==='search'?x.section:x.tag))&&terms.every(word=>text.includes(word))
 cards[i].hidden=!match
 if(match)count++
 })
 $('[role=status]').textContent=count?'Найдено материалов: '+count:'Ничего не найдено. Проверьте запрос или выберите «Все».'
 }
 buttons.forEach((b,i)=>b.onclick=()=>{active=i;buttons.forEach(t=>t.setAttribute('aria-pressed',t===b));render()})
 input.oninput=render
 $('form').onsubmit=e=>{e.preventDefault();render();list.scrollIntoView()}
 render()
}
