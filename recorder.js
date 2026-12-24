// Keep a single local recognizer warm between answers. Aborted jobs never return to the pool.
let spareRecognizer,releaseTimer
function releaseRecognizer(w){
 clearTimeout(releaseTimer)
 if(spareRecognizer&&spareRecognizer!==w)spareRecognizer.terminate()
 spareRecognizer=w
 w.onmessage=null
 w.onerror=()=>{if(spareRecognizer===w){w.terminate();spareRecognizer=null}}
 releaseTimer=setTimeout(()=>{if(spareRecognizer===w){w.terminate();spareRecognizer=null}},300000)
}
function getRecognizer(){
 clearTimeout(releaseTimer)
 const w=spareRecognizer||new Worker('speech/worker.js?v=warm8',{type:'module'})
 spareRecognizer=null
 return w
}
function warmRecognizer(){
 try{
   const w=getRecognizer()
   releaseRecognizer(w)
   w.postMessage({warm:true})
 }catch{}
}
let currentTake
const takeCache=new Map()
function storeTake(id,value){
 return new Promise((resolve,reject)=>{
   const open=indexedDB.open('yiyi-speech',1)
   open.onupgradeneeded=()=>open.result.createObjectStore('answers')
   open.onerror=()=>reject(open.error)
   open.onsuccess=()=>{
     const db=open.result,tx=db.transaction('answers',value===undefined?'readonly':'readwrite')
     const table=tx.objectStore('answers')
     const req=value===undefined?table.get(id):value===null?table.delete(id):table.put(value,id)
     tx.oncomplete=()=>{db.close();resolve(req.result)}
     tx.onabort=()=>{db.close();reject(tx.error)}
   }
 })
}
function mountRecorder(state){
 const {stepId:index,page:screen,task}=state
 const practice=screen===18,set=page.set
 const id=[screen,set,index].join('-')
 if(currentTake?.id!==id){currentTake?.destroy();currentTake=null}
 if(!practice&&screen!==17)return
 currentTake ||= makeRecorder(id,set,index,practice)
 const panel=root.querySelector('.panel')
 panel.insertBefore(currentTake.box,panel.querySelector('[data-a=advance]'))
 if(state.playing||(!practice&&state.phase==='作答结束'))currentTake.stop()
 if(state.playing)currentTake.pause()
}
function makeRecorder(id,set,index,practice){
 const box=document.createElement('section')
 box.className='voiceBox'
 box.innerHTML=`<div class="line"><button class="recordAnswer">开始录音</button><time hidden>00:00</time></div>
 <audio playsinline hidden></audio>
 <div class="voiceState" role="status"></div>
 <details class="voiceEdit"><summary>文字作答</summary>
 <textarea lang="en" rows="3" aria-label="我的回答"></textarea>
 <button class="remark">批改</button>
 <div class="voiceLinks"><button class="retryVoice" hidden>重新识别</button><button class="removeVoice" hidden>删除作答</button></div></details>
 <div class="feedback" hidden aria-live="polite"><b></b><div></div><details><summary>参考答案</summary><p></p></details></div>`
 const el=q=>box.querySelector(q)
 const record=el('.recordAnswer'),audio=el('audio'),status=el('.voiceState'),field=el('textarea'),feedback=el('.feedback'),remove=el('.removeVoice'),retry=el('.retryVoice'),time=el('time')
 const player=playbackBar(audio,"我的录音")
 audio.after(player);player.hidden=true
 let take={},rec,tick,worker,url,dead=false,version=0,pending=false
 const clock=n=>time.textContent=[Math.floor(n/60),n%60].map(k=>String(k).padStart(2,'0')).join(':')
 function save(){
   takeCache.set(id,take)
   storeTake(id,take).catch(()=>status.textContent+=' 浏览器未能保存，刷新后可能丢失。')
 }
 function grade(){
   el('.voiceEdit summary').textContent=take.blob?'录音与文字选项':take.text?'修改回答':'文字作答'
   el('.voiceEdit').open=false
   el('.feedback details').open=false
   feedback.hidden=!take.text
   if(!take.text)return
   const [label,comment,ref]=evaluateSpeech(set,index,practice,take.text)
   el('.feedback b').textContent=label
   el('.feedback div').textContent=comment
   el('.feedback p').textContent=ref||''
   el('.feedback details').hidden=!ref
   feedback.dataset.good=String(label==='回答正确'||label==='要点匹配')
 }
 function render(){
   time.hidden=true;el('.voiceEdit').hidden=false
   if(url)URL.revokeObjectURL(url)
   player.hidden=retry.hidden=!take.blob
   if(take.blob)audio.src=url=URL.createObjectURL(take.blob)
   else audio.removeAttribute('src')
   remove.hidden=!take.blob&&!take.text
   field.value=take.text||''
   record.textContent=take.blob?'重新录音':'开始录音'
   player.setSeconds(take.seconds||0)
   clock(take.seconds||0)
   grade()
 }
 function cancel(){
   version++
   worker?.terminate();worker=null
   retry.disabled=false
 }
 function load(saved){
   if(dead||version||!saved||field.value)return
   take=saved;render()
   if(!take.text&&take.blob)el('.voiceEdit').open=true
 }
 if(takeCache.has(id))load(takeCache.get(id))
 else storeTake(id).then(load).catch(()=>status.textContent='浏览器存储不可用，可在本次练习中回听。')
 function pause(){audio.pause()}
 function stop(){
   if(rec?.state==='recording'){
     clearInterval(tick)
     record.disabled=true
     rec.stop()
     rec.stream.getTracks().forEach(t=>t.stop())
   }
 }
 function destroy(){dead=true;cancel();stop();pause();if(url)URL.revokeObjectURL(url)}
 function resetButtons(){
   record.disabled=false
   remove.disabled=retry.disabled=field.disabled=el('.remark').disabled=false
 }
 async function recognize(){
   cancel()
   const run=version
   retry.disabled=true
   status.textContent='批改中…'
   const fail=message=>{
     if(run!==version)return
     cancel()
     status.textContent=message
     el('details').open=true
   }
   try{
     const ctx=new OfflineAudioContext(1,1,16000)
     const buf=await ctx.decodeAudioData(await take.blob.arrayBuffer())
     if(dead||run!==version)return
     const samples=buf.getChannelData(0).slice()
     let power=0
     for(const v of samples)power+=v*v
     if(samples.length<4800||Math.sqrt(power/samples.length)<0.002)return fail('没听清，请重录。')
     status.textContent='批改中…'
     worker=getRecognizer()
     const onError=()=>fail('识别失败，请重试。')
     worker.onerror=onError
     worker.onmessage=({data})=>{
       if(dead||version!==run)return
       if(data.busy){status.textContent='批改中…';return}
       if(data.error)return onError()
       if(!data.text||/^\s*[[(].*[\])]\s*$/.test(data.text))return fail('没听清，请重录。')
       releaseRecognizer(worker);worker=null
       cancel()
       take.text=field.value=data.text;take.manual=false
       save();grade()
       status.textContent=''
     }
     worker.postMessage({samples},[samples.buffer])
     setTimeout(()=>{if(version===run)onError()},180000)
   }catch{fail('识别失败，请重试。')}
 }
 retry.onclick=recognize
 audio.onplay=()=>{if(page.data.playing)page.play('')}
 field.oninput=()=>{cancel();feedback.hidden=true;status.textContent=''}
 el('.remark').onclick=()=>{
   if(!speechWords(field.value).length){status.textContent='请输入回答。';return}
   cancel();take.manual=true;take.text=field.value.trim();remove.hidden=false;save();grade()
   status.textContent=''
 }
 remove.onclick=()=>{
   if(!confirm('删除这道题在本机保存的录音和作答？'))return
   cancel();pause();take={};takeCache.delete(id);render();status.textContent=''
   storeTake(id,null).catch(()=>status.textContent='删除失败，请检查浏览器存储权限。')
 }
 record.onclick=async()=>{
   if(rec?.state==='recording')return stop()
   if(pending)return
   if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){
     status.textContent='当前浏览器不支持录音。'
     el('details').open=true;return
   }
   pause()
   if(page.data.playing)page.play('')
   let stream
   pending=record.disabled=true
   status.textContent='请允许使用麦克风…'
   try{
     stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})
     if(dead||document.hidden||page.data.playing){stream.getTracks().forEach(t=>t.stop());status.textContent='请先停止示范播放。';return}
     cancel()
     const chunks=[],start=Date.now()
     rec=new MediaRecorder(stream)
     rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
     rec.onstop=()=>{
       clearInterval(tick);stream.getTracks().forEach(t=>t.stop())
       resetButtons()
       const blob=new Blob(chunks,{type:rec.mimeType||chunks[0]?.type})
       if(!blob.size){record.classList.remove('live');render();status.textContent='没有录到声音，请重试。';return}
       take={blob,seconds:(Date.now()-start)/1000}
       save()
       if(dead)return
       render();record.classList.remove('live');recognize()
     }
     rec.start()
     warmRecognizer()
     time.hidden=false;el('.voiceEdit').hidden=true
     player.hidden=feedback.hidden=true
     retry.disabled=remove.disabled=field.disabled=el('.remark').disabled=true
     record.classList.add('live')
     record.textContent='停止录音'
     status.textContent=''
     clock(0)
     tick=setInterval(()=>{const n=Math.floor((Date.now()-start)/1000);clock(n);if(n>=180)stop()},250)
   }catch{
     stream?.getTracks().forEach(t=>t.stop())
     status.textContent='请开启麦克风权限。'
     el('details').open=true
   }finally{pending=record.disabled=false}
 }
 return {box,id,stop,pause,destroy}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){currentTake?.stop();currentTake?.pause()}})
