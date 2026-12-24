// One row per exam. Spaces separate required ideas, slashes mark alternatives.
const answerIdeas=[
 ['how get/go/travel/reach museum','why wear/use gloves','what visitors/people do/activities museum next month','three/3','butterflies/butterfly','bike/bicycle/cycle/cycles/cycling','oil damage/harm/protect/ruin/hurt photos/photographs/pictures','print/make postcards/postcard'],
 ['when/time water plants','why wear/need hat','what do/plan/plans next saturday','march','behind library','before breakfast','little/no/hardly shade/shadow','new tools'],
 ['how long stop/stay','what/which stories/books children/kids prefer/like/enjoy','how people/readers/we request/ask/order book','last winter','fishing village','forty/40 minutes/mins','adventure/adventurous','message/messaging/text/texting'],
 ['how record/write/note results/data','why move/relocate station','what science teacher teach/show','september','temperature','notebook','tall/high building','weather map'],
 ['why early sunday/sundays','what/which favourite/favorite/like/prefer sound','where share/post/show/publish map','market','check/checking/checked equipment','less/little/lighter/reduced traffic','bell bridge','visitors/people museum'],
 ['how long course last/take/run','why choose/take/join course','who/whom give/donate/send bikes/bicycles','opposite/across station','sort/sorting/sorted wheels size','every/each/weekly saturday/saturdays','repair/fix/maintain bike/bicycle','families/family need/needy'],
 ['why work pairs/twos','why bring/take/carry camera','how visitors/people/we join/attend/sign walk','may','plastic bottles/bottle','help/support each/one','camera','sign/signing/register/registering/registration online/internet']
]
function speechWords(text){
 return text.toLowerCase().replace(/’/g,"'").replace(/can't/g,'can not').replace(/n't/g,' not').match(/[a-z]+(?:'[a-z]+)?|\d+/g)||[]
}
function compareReading(expected,actual){
 const a=speechWords(expected),b=speechWords(actual).slice(0,1000)
 const m=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1))
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)
   m[i][j]=a[i-1]===b[j-1]?m[i-1][j-1]+1:Math.max(m[i-1][j],m[i][j-1])
 const missed=[]
 let i=a.length,j=b.length
 while(i){
   if(j&&a[i-1]===b[j-1]){i--;j--}
   else if(j&&m[i][j-1]>m[i-1][j])j--
   else missed.unshift(a[--i])
 }
 return {missed,percent:Math.round(100*m[a.length][b.length]/Math.max(a.length,b.length,1))}
}
function evaluateSpeech(set,index,practice,text){
 const task=sets[set][index], tokens=speechWords(text)
 if(!tokens.length)return ['未识别到英文','请重新录音或输入实际说出的英文。']
 const script=task.script||task.text
 if(practice||index<=1){
   const expected=index===1&&!practice?task.text.split('\n').filter(s=>/^[A-Z]/.test(s)).join(' '):script.replace(/(?:Tom|Mary):/g,'')
   const {missed,percent}=compareReading(expected,text)
   return ['跟读匹配度 '+percent+'%',missed.length?'可能漏读或读错：'+missed.slice(0,12).join(' · ')+(missed.length>12?' …':''):'原文词序已覆盖。请回听检查语音语调。',expected]
 }
 if(index===10){
   const keywords=task.text.split('关键词')[1].split('\n')[0].split('·').map(k=>k.match(/[a-z ]+/i)[0].trim())
   const missing=keywords.filter(k=>!speechWords(k).every(w=>tokens.some(t=>t===w||t===w+'s'||t+'s'===w)))
   return ['复述关键词 '+(keywords.length-missing.length)+' / '+keywords.length,missing.length?'未识别到：'+missing.join(' · '):'关键词已覆盖，请对照情节顺序。',task.ref]
 }
 const ideas=answerIdeas[set][index-2].split(' ')
 const missing=ideas.filter(group=>!group.split('/').some(w=>tokens.includes(w)))
 const exact=tokens.join(' ')===speechWords(task.ref).join(' ')
 const numbers=tokens.filter(w=>/^(one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|sixty|[0-9]+)$/.test(w))
 const numeric=set===0&&index===5?['3','three']:set===2&&index===7?['40','forty']:null
 if(numeric&&numbers.length===1&&!numeric.includes(numbers[0]))return ['回答错误','数字不对。正确答案是 '+task.ref,task.ref]
 if(numeric&&numbers.length>1)return ['需核对','出现多个数字，请核对实际回答。',task.ref]
 if(set===0&&index===5&&tokens.some(w=>['evenings','afternoons','nights'].includes(w)))return ['回答错误','题目问的是上午的次数。',task.ref]
 const conflict=tokens.some(w=>['not','never','wrong','instead'].includes(w)) || (set===0&&index===5&&tokens.some(w=>/^(one|two|four|five|six|seven|eight|nine|ten|\d+)$/.test(w)&&w!=='3'))
 if(exact)return ['回答正确','与参考答案一致。',task.ref]
 if(conflict)return ['需核对','检测到否定或冲突信息，请对照参考答案。',task.ref]
 if(!missing.length&&index>=5&&tokens.every(w=>ideas.some(g=>g.split('/').includes(w))))return ['回答正确','匹配参考答案的关键内容。',task.ref]
 if(!missing.length)return ['要点匹配','主要信息已覆盖，请核对语序和语法。',task.ref]
 return [missing.length===ideas.length?'答案不匹配':'回答不完整','未匹配：'+missing.map(s=>s.split('/')[0]).join(' · '),task.ref]
}
