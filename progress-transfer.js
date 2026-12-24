// Shared by the web app and WeChat. Only local study data is portable.
const studyTransfer=(()=>{
 const format='yiyi-study-v1'
 function check(ok){if(!ok)throw Error('文件格式或词库版本不匹配，请重新导出。')}
 function checkMap(m){check(m&&typeof m==='object'&&!Array.isArray(m))}
 function num(n,max=1e8){check(Number.isSafeInteger(n)&&n>=0&&n<=max);return n}
 function decode(text,words){
   const pack=JSON.parse(text)
   check(pack.format===format)
   const x=pack.progress
   checkMap(x);checkMap(x.records);checkMap(x.days);checkMap(pack.dictionary)
   function id(i){
     const n=num(Number(i),words.length-1)
     check(String(n)===String(i)&&words[n].word===pack.dictionary[i])
     return n
   }
   const records={},days={}
   for(const [i,r] of Object.entries(x.records)){
     checkMap(r);check(typeof r.due==='string'&&/^\d{4}-\d\d-\d\d$/.test(r.due))
     records[id(i)]={rank:num(r.rank,2),stage:num(r.stage,4),due:r.due,tries:num(r.tries),pending:num(r.pending),mastered:r.mastered===true,wrong:r.wrong===true}
   }
   for(const [k,day] of Object.entries(x.days)){
     check(/^\d{4}-\d\d-\d\d$/.test(k));checkMap(day);checkMap(day.log)
     const log={}
     for(const [i,r] of Object.entries(day.log)){
       checkMap(r);check(Array.isArray(r.attempts)&&records[id(i)])
       log[i]={fresh:r.fresh===true,attempts:r.attempts.map(n=>num(n,3)),rank:num(r.rank,2)}
     }
     days[k]={n:num(day.n),r:num(day.r),m:num(day.m),log}
   }
   check(typeof x.nick==='string'&&typeof x.name==='string'&&x.goal>0)
   return {nick:x.nick.slice(0,8),name:x.name.slice(0,10),goal:num(x.goal,words.length),full:30,
     wear:num(x.wear,39),legacyWear:num(x.legacyWear||0,39),food:num(x.food),fed:num(x.fed||0),
     appleStep:num(x.appleStep||0,4),records,days,stars:[...new Set(x.stars.map(id))],
     gifts:x.gifts.map(n=>num(n,600)),previousGifts:x.previousGifts.map(n=>num(n,195))}
 }
 function encode(d,words){
   const dictionary={}
   for(const i of [...Object.keys(d.records),...d.stars])dictionary[i]=words[i].word
   const {avatar,...progress}=d
   const pack={format,created:new Date().toISOString(),dictionary,progress}
   pack.progress=decode(JSON.stringify(pack),words)
   return JSON.stringify(pack)
 }
 return {encode,decode}
})()
if(typeof module!=='undefined')module.exports=studyTransfer
