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
  setupTranslation(state.book.id)
}

function setupTranslation(id){
  const source=books[id].paras
  const rows=articleChinese[id]
  const original=[...root.querySelectorAll('.reading')]
  const toolbar=document.createElement('div')
  toolbar.className='translateTools'
  toolbar.innerHTML='<button type="button" aria-pressed="false">全文翻译</button><button type="button" aria-pressed="false">逐句翻译</button>'
  const header=root.querySelector('.header')
  header.classList.add('readerHeader')
  header.lastElementChild.replaceWith(toolbar)
  const [full,each]=toolbar.children
  const hint=document.createElement('div')
  hint.className='translateHint'
  hint.hidden=true
  original[0].before(hint)
  let mode='original'
  const opened=new Set()
  let visible=original
  function change(next){
    dismissWord()
    const edge=header.getBoundingClientRect().bottom
    const anchor=visible.findIndex(p=>p.getBoundingClientRect().bottom>edge)
    const top=visible[anchor]?.getBoundingClientRect().top
    mode=mode===next?'original':next
    full.setAttribute('aria-pressed',mode==='full')
    each.setAttribute('aria-pressed',mode==='each')
    full.textContent=mode==='full'?'返回原文':'全文翻译'
    each.textContent=mode==='each'?'退出逐句':'逐句翻译'
    hint.hidden=mode==='original'
    hint.textContent=mode==='each'?'轻点英文句子，展开或收起中文译文 · 机器翻译仅供参考':'中文全文 · 机器翻译仅供参考'
    visible=visible.map((old,i)=>{
      let block=original[i]
      if(mode!=='original'){
        block=document.createElement('div')
        block.className='reading '+(mode==='each'?'sentenceList':'chineseText')
        if(mode==='full')block.textContent=rows[i].map(pair=>pair[1]).join('')
        else{
          let offset=0
          for(const [length,zh] of rows[i]){
            const key=i+'-'+offset
            const line=document.createElement('button')
            line.type='button'
            line.className='sentenceRow'
            const en=document.createElement('span')
            en.textContent=source[i].slice(offset,offset+length).trim()
            offset+=length
            const translation=document.createElement('span')
            translation.lang='zh-CN'
            translation.textContent=zh
            line.append(en,translation)
            function sync(){
              line.setAttribute('aria-expanded',opened.has(key))
              translation.hidden=!opened.has(key)
            }
            sync()
            line.onclick=()=>{
              if(opened.has(key))opened.delete(key)
              else opened.add(key)
              sync()
            }
            block.append(line)
          }
        }
      }
      if(old!==block)old.replaceWith(block)
      return block
    })
    if(anchor>=0&&scrollY>0&&top<edge+20){
      scrollBy(0,visible[anchor].getBoundingClientRect().top-edge-8)
    }
  }
  full.onclick=()=>change('full')
  each.onclick=()=>change('each')
}
