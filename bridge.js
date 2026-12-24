let page,timeout
const wx={
 getStorageSync:k=>JSON.parse(localStorage.getItem(k)||'null'),
 setStorageSync:(k,d)=>localStorage.setItem(k,JSON.stringify(d)),
 pageScrollTo:({scrollTop})=>scrollTo(0,scrollTop),
 showToast({title}){notice.textContent=title;clearTimeout(timeout);timeout=setTimeout(()=>notice.textContent='',1300)},
 showModal({title,content,editable,success,placeholderText}){if(editable){const t=prompt(title,placeholderText);if(t)success({confirm:true,content:t})}else wx.showToast({title})}
}
function draw(n){
 if(!n.tag)return document.createTextNode(String(n))
 const el=document.createElement(({'wx-text':'span','wx-image':'img','wx-input':'input'})[n.tag]||'div')
 for(const [k,v] of Object.entries(n.attr||{})){
  if(k==='bindtap'){el.tabIndex=0;el.setAttribute('role','button');el.onkeydown=e=>{if(e.target===el&&['Enter',' '].includes(e.key)){e.preventDefault();el.click()}};el.onclick=e=>{e.stopPropagation();page[v](e)}}
  else if(k==='bindinput')el.oninput=()=>page[v]({currentTarget:el,detail:{value:el.value}})
  else if(k==='style')el.style.cssText=String(v).replace(/([.\d]+)rpx/g,(_,n)=>n*390/750+'px')
  else if(k==='focus'&&v)el.autofocus=true
  else if(k==='disabled')el.disabled=!!v
  else if(k==='bindconfirm')el.onkeydown=e=>{if(e.key==='Enter')page[v]()}
  else if(k==='mode')el.style.objectFit=v==='aspectFill'?'cover':'contain'
  else if(k==='src')el.src=v.replace('../images/','images/')
  else el.setAttribute(k,v)
 }
 for(const ch of n.children||[])el.append(draw(ch))
 return el
}
function Page(config){
 page=config
 page.setData=function(patch){
  const focused=document.activeElement.tagName==='INPUT',pos=focused?document.activeElement.selectionStart:0
  Object.assign(page.data,patch)
  if(Object.keys(patch).every(k=>k==="phase"||k==="playing")&&patch.phase&&page.data.page===17&&root.querySelector(".title.pink")&&!root.querySelector("[data-a=play]")?.textContent.includes("停止播放")){root.querySelector(".title.pink").textContent=patch.phase;return}
  root.replaceChildren(draw(renderWxml(page.data)))
  prepareReading(page.data)
  mountRecorder(page.data)
  if(page.data.playing&&page.player?.bar)root.querySelector('[data-a=play]')?.after(page.player.bar)
  if(page.data.page===1)renderPig(page.data)
  if(page.data.page===4)renderBackup()
  if(focused||root.querySelector('[autofocus]')){let el=root.querySelector('input');if(el){el.focus({preventScroll:true});if(el.type!=='number')el.setSelectionRange(pos,pos)}}
 }
 page.onLoad()
}
function home(){page.go(0)}
wx.setClipboardData=({data})=>navigator.clipboard?navigator.clipboard.writeText(data).then(()=>wx.showToast({title:'已复制'})).catch(()=>prompt('原文链接',data)):prompt('原文链接',data)
wx.pickAvatar=cb=>{
 const f=document.createElement('input');f.type='file';f.accept='image/*'
 f.onchange=()=>{if(!f.files.length)return;const img=new Image();img.onload=()=>{let c=document.createElement('canvas'),w=Math.min(img.width,img.height);c.width=c.height=320;c.getContext('2d').drawImage(img,(img.width-w)/2,(img.height-w)/2,w,w,0,0,320,320);cb(c.toDataURL('image/jpeg',.9));URL.revokeObjectURL(img.src)};img.src=URL.createObjectURL(f.files[0])};f.click()
}
wx.createInnerAudioContext=()=>{
 const a=new Audio()
 const bar=playbackBar(a,'示范录音')
 return {bar,onEnded:f=>a.onended=f,onError:f=>a.onerror=f,seek:n=>a.currentTime=n,
   play:()=>a.play().catch(()=>a.onerror?.()),
   destroy:()=>{a.pause();a.onended=a.onerror=null;bar.remove()},
   set src(v){a.src=v.slice(1)}
 }
}
addEventListener('scroll',()=>page.onPageScroll({scrollTop:scrollY}))
