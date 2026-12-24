function renderBackup(){
 const box=document.createElement('section')
 box.className='panel savePanel'
 box.innerHTML=`<div class="title">学习存档</div>
 <div class="small">已背 ${known().length} 词 · 收藏 ${d.stars.length} 词 · 学习 ${Object.keys(d.days).length} 天</div>
 <p>换设备或转到小程序前，请先导出最新存档。含复习计划、学习日历和小猪成长记录，不含头像、听说录音和作答。</p>
 <div class="line"><button>导出存档</button><button>导入存档</button></div>
 <input type="file" accept=".json,application/json" hidden>
 <p role="status">当前仅保存在此浏览器，尚未开启微信云同步。</p>`
 const [out,load]=box.querySelectorAll('button'),file=box.querySelector('input'),msg=box.querySelector('[role=status]')
 out.onclick=()=>{
   try{
     const raw=studyTransfer.encode(d,words)
     const a=document.createElement('a')
     a.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}))
     a.download='壹壹学习存档-'+day()+'-'+Date.now()+'.json'
     a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
     msg.textContent='请在下载中确认文件已保存。存档含个人学习记录，请妥善保管。'
   }catch{msg.textContent='现有记录无法导出。请保留浏览器数据，勿清理缓存。'}
 }
 load.onclick=()=>file.click()
 file.onchange=async()=>{
   const f=file.files[0];if(!f)return
   file.value=''
   try{
     if(f.size>6*1024*1024)throw Error()
     const next=studyTransfer.decode(await f.text(),words)
     if(!confirm('导入「'+next.nick+'」的 '+Object.keys(next.records).length+' 词，替换当前 '+known().length+' 词的学习记录？不会合并。请先导出当前存档。'))return
     localStorage.setItem(key+'-before-import',localStorage.getItem(key)||JSON.stringify(d))
     localStorage.setItem(key,JSON.stringify({...next,avatar:d.avatar}))
     location.reload()
   }catch{msg.textContent='无法导入，请检查存档格式和剩余存储空间。原记录未替换。'}
 }
 root.querySelector('.panel').after(box)
}
