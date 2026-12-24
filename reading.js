const card = document.createElement('aside')
card.className = 'lookupCard'
card.setAttribute('aria-label','单词释义')
card.hidden = true
card.innerHTML = `<div class="line"><button class="definition" aria-expanded="false" title="展开或收起释义"><strong></strong><small></small><span class="translation"></span></button>
<button aria-label="播放发音" title="播放发音"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14"/></svg></button>
<button aria-label="收藏"></button><button aria-label="关闭">×</button></div>
<div class="audioError" role="status"></div>`
document.body.append(card)
const [definition,speak,star,closeCard] = card.querySelectorAll('button')
definition.onclick=()=>{
  definition.setAttribute('aria-expanded',String(card.classList.toggle('expanded')))
  positionWord()
}
let selectedWord, recording
function dismissWord(){
  recording?.pause()
  recording = null
  selectedWord?.classList.remove('selectedWord')
  selectedWord = null
  card.hidden = true
}
closeCard.onclick = dismissWord
document.addEventListener('click',e=>{
  if(!card.contains(e.target) && !e.target.closest('.lookupWord')) dismissWord()
},true)
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){selectedWord?.focus({preventScroll:true});dismissWord()}
})
function positionWord(){
  if(!selectedWord)return
  const r=selectedWord.getBoundingClientRect()
  if(r.bottom<0 || r.top>innerHeight)return dismissWord()
  card.classList.remove("tight")
  const meaning=definition.querySelector(".translation")
  if(meaning.clientWidth<Math.min(84,meaning.scrollWidth))card.classList.add("tight")
  const w=card.offsetWidth,h=card.offsetHeight
  card.style.left=Math.max(10,Math.min(innerWidth-w-10,r.left+(r.width-w)/2))+'px'
  card.style.top=(r.bottom+h+18<innerHeight?r.bottom+8:Math.max(8,r.top-h-8))+'px'
}
addEventListener('scroll',positionWord)
addEventListener('resize',positionWord)
function showWord(el,term,id,gloss){
  const same=selectedWord===el
  dismissWord()
  if(same)return
  card.classList.remove('expanded')
  definition.setAttribute('aria-expanded','false')
  selectedWord=el
  el.classList.add('selectedWord')
  const entry=words[id]
  card.querySelector('strong').textContent=term
  card.querySelector('small').textContent=entry?.phonetic?'/'+entry.phonetic+'/':''
  card.querySelector('.translation').textContent=gloss || [entry.pos,entry.meaning].filter(Boolean).join('  ')
  const error=card.querySelector('.audioError')
  error.textContent=''
  star.hidden=!entry
  function paintStar(){
    const fav=d.stars.includes(id)
    star.textContent=fav?'★':'☆'
    star.setAttribute('aria-label',fav?'取消收藏':'收藏')
  }
  paintStar()
  star.onclick=()=>{
    d.stars=d.stars.includes(id)?d.stars.filter(i=>i!==id):[...d.stars,id]
    save()
    paintStar()
  }
  speak.classList.remove('playing')
  speak.onclick=()=>{
    recording?.pause()
    const local=entry && Object.hasOwn(voices,entry.word)
    const sound=recording=new Audio(local?'audio/dictation/'+id+'.m4a':
      'https://dict.youdao.com/dictvoice?audio='+encodeURIComponent(term.toLowerCase())+'&type=2')
    error.textContent=''
    speak.classList.add('playing')
    sound.onended=()=>{if(recording===sound)speak.classList.remove('playing')}
    sound.play().catch(()=>{
      if(recording!==sound)return
      speak.classList.remove('playing')
      error.textContent='暂时无法播放，请检查网络后重试'
      positionWord()
    })
  }
  card.hidden=false
  positionWord()
}
function prepareReading(state){
  dismissWord()
  if(state.page!==16)return
  const glossary=new Map()
  const notes=root.querySelector('.notes')
  if(notes){
    for(const row of notes.children){
      const match=row.textContent.match(/^([a-zA-Z'-]+)\s+(.+)$/)
      if(match)glossary.set(match[1].toLowerCase(),match[2])
    }
    const title=document.createElement('b')
    title.textContent='重点词语'
    notes.prepend(title)
    notes.parentElement.append(notes)
  }
  for(const paragraph of root.querySelectorAll('.reading')){
    const fragments=paragraph.textContent.split(/([A-Za-z]+(?:['’][A-Za-z]+)*)/g)
    paragraph.replaceChildren(...fragments.map((term,i)=>{
      if(i%2===0)return term
      const id=wordId(term), gloss=glossary.get(term.toLowerCase())
      if(id<0&&!gloss)return term
      const el=document.createElement('button')
      el.className='lookupWord'+(term.length>4||gloss?' pink':'')
      el.textContent=term
      el.onclick=()=>showWord(el,term,id,gloss)
      return el
    }))
  }
}
