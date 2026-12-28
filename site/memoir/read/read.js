(() => {
 'use strict'
 const panel=document.querySelector('#player'),audio=panel.querySelector('audio'),status=panel.querySelector('.readout')
 const source='../audio/awaiting-other-participants.mp3'
 const all=[...document.querySelectorAll('a[data-sec]')]
 const chapters=[...document.querySelectorAll('.chapter .chapter-link')]
 let chosen=null, start=0, revision=0, lastChapter=null, timeLink=null
 function title(t){return new Date(t*1000).toISOString().slice(t<3600?14:11,19).replace(/^0/,'')}
 function announce(name, seconds) {
  const a=document.createElement('a')
  a.href='../#t='+seconds
  a.textContent='Open in player'
  const label=document.createElement('span')
  label.textContent=name+' · '+title(seconds)
  label.setAttribute('data-at','')
  status.replaceChildren(label,' · ',a)
  timeLink=a
 }
 function unmark(){
  chosen?.closest('blockquote')?.classList.remove('active')
 }
 function hide(){
  if(panel.hidden)return
  ++revision
  audio.pause()
  panel.hidden=true
  const last=chosen
  unmark()
  chosen=null
  lastChapter=null
  if(last&&panel.contains(document.activeElement))last.focus({preventScroll:true})
 }
 function seek(target){
  const id=++revision
  const t=Number(target.dataset.sec)
  unmark()
  chosen=target
  start=t
  lastChapter=null
  panel.hidden=false
  const box=target.closest('blockquote')
  if(box)box.classList.add('active')
  announce(target.dataset.name,t)
  if(!audio.getAttribute('src')||audio.error)audio.src=source
  if(audio.readyState<1)audio.addEventListener('loadedmetadata',()=>{
   if(id===revision&&chosen===target&&Math.abs(audio.currentTime-t)>.7)audio.currentTime=t
  },{once:true})
  try{audio.currentTime=t}catch{}
  audio.play().catch(err=>{
   if(id===revision&&chosen===target&&err.name!=='AbortError')announce(err.name==='NotAllowedError'?'Press Play to listen':'Audio unavailable',t)
  })
  const element=box||target
  if(element.getBoundingClientRect().bottom>=panel.getBoundingClientRect().top-14)element.scrollIntoView({block:'center'})
 }
 all.forEach(a=>a.addEventListener('click',e=>{
  if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.button!==0)return
  e.preventDefault()
  if(chosen===a&&!audio.paused){audio.pause();return}
  seek(a)
 }))
 panel.querySelector('button').addEventListener('click',hide)
 document.addEventListener('keydown',e=>{if(e.key==='Escape')hide()})
 audio.addEventListener('ended',hide)
 audio.addEventListener('error',()=>{if(chosen)announce('Audio unavailable',start)})
 audio.addEventListener('timeupdate',()=>{
  if(!chosen||audio.seeking||audio.readyState<1)return
  const t=audio.currentTime
  if(t<start-1.2||t>start+12){
   unmark()
   const active=chapters.filter(a=>Number(a.dataset.sec)<=t).pop()
   if(active&&active!==lastChapter){lastChapter=active;announce(active.dataset.name,Number(active.dataset.sec))}
  }
  if(timeLink)timeLink.href='../#t='+t.toFixed(2)
 })
})()
