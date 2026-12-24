// Only the playhead moves per frame. Keep audio elements mounted during view updates.
function playbackBar(audio,label){
 const bar=document.createElement('div')
 bar.className='playback'
 bar.innerHTML='<button type="button">▶</button><input type="range" min="0" max="1" step="any" value="0"><output></output>'
 const [toggle,track,display]=bar.children
 track.setAttribute('aria-label',label+'进度')
 let frame,last='',fallback=0
 const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
 function paint(){
   const length=Number.isFinite(audio.duration)?audio.duration:fallback
   const time=audio.currentTime||0
   const progress=length?Math.min(time/length,1):0
   track.value=progress
   track.style.setProperty('--played',(progress*100)+'%')
   const shown=stamp(time)+' / '+stamp(length)
   if(last!==shown){display.textContent=shown;track.setAttribute('aria-valuetext',shown);last=shown}
 }
 function run(){
   paint()
   if(!audio.paused&&!audio.ended)frame=requestAnimationFrame(run)
 }
 function update(){
   cancelAnimationFrame(frame)
   toggle.textContent=audio.paused?'▶':'Ⅱ'
   toggle.setAttribute('aria-label',(audio.paused?'播放':'暂停')+label)
   run()
 }
 toggle.onclick=()=>audio.paused?audio.play().catch(()=>wx.showToast({title:'暂时无法播放'})):audio.pause()
 track.oninput=()=>{const n=Number.isFinite(audio.duration)?audio.duration:fallback;if(n)audio.currentTime=n*Number(track.value);paint()}
 for(const e of ['play','pause','ended','durationchange','loadedmetadata','seeked','emptied'])audio.addEventListener(e,update)
 update()
 bar.setSeconds=n=>{fallback=n;paint()}
 return bar
}
