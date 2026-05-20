const inputDefs=[
  ['oldInst','旧版 Instructions'],
  ['newInst','新版 Instructions'],
  ['oldKnow','旧版 Knowledge'],
  ['newKnow','新版 Knowledge'],
  ['audit','Codex 审计报告（可选）'],
  ['req','升级需求说明（可选）']
];
const extraDefs=[['market','市场对标基准（可选）'],['habits','旧习惯/历史错题（可选）']];
const defs=[...inputDefs,...extraDefs];
const tabNames=['输入','总览','风险','旧习惯','市场对标','升级路线','差异','母库体检','项目库','报告导出'];
const themes={warm:'暖米色',default:'雾蓝色',green:'青玉色',highrisk:'高对比红区审稿',dark:'深色夜间'};
const storedLib=JSON.parse(localStorage.getItem('dashboard_lib_v1')||'[]');
const S={texts:Object.fromEntries(defs.map(([k])=>[k,''])),files:Object.fromEntries(defs.map(([k])=>[k,[]])),r:null,tab:'输入',lib:storedLib};
const main=panelMain,side=panelSide,kpi=kpiBar;
const htm=s=>(s||'').replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
const riskWords=['自动更新 GPT Builder','自动更新GPT Builder','自动写入外置母库','自动把重要规则写入外置母库','已生效','设为已生效','每次写作前跑 Python','每次写小说正文前','Codex 可以参与日常写作','Codex 参与日常写作','默认读取外置母库','待确认当已生效'];
const markRisk=s=>riskWords.reduce((v,w)=>v.replaceAll(w,`<mark>${w}</mark>`),s||'');
const hit=(t,arr)=>{for(const p of arr){const i=t.indexOf(p);if(i>=0)return t.slice(Math.max(0,i-28),Math.min(t.length,i+p.length+42));}return ''};
const count=k=>(S.texts[k]||'').length;
function uid(){return 'v_'+Date.now()+'_'+Math.random().toString(36).slice(2,7)}
function saveRenderedTexts(){document.querySelectorAll('textarea[data-text]').forEach(ta=>{S.texts[ta.dataset.text]=ta.value;});}
function syncCount(k){const el=document.getElementById('count_'+k);if(el)el.textContent=`${count(k)} 字`;}
function inferFileType(name){
  const n=(name||'').toLowerCase();
  if(/instructions?|指令/.test(n))return 'Instructions';
  if(/blpj|百炼破界/.test(n))return '百炼破界项目母库';
  if(/night_meter|夜班抄表员/.test(n))return '夜班抄表员项目母库';
  if(/west_epic|西方史诗/.test(n))return '西方史诗奇幻项目母库';
  if(/codex|母库维护/.test(n))return 'Codex 协作母库';
  if(/错题|回归测试/.test(n))return '错题本';
  if(/conflict|冲突/.test(n))return '冲突报告';
  if(/benchmark|market|市场对标/.test(n))return '市场对标';
  if(/knowledge|母库|通用/.test(n))return '通用 Knowledge';
  return '未识别';
}
function inferProject(name,type){
  const n=(name||'').toLowerCase(),t=type||'';
  if(/blpj|百炼破界/.test(n)||t.includes('百炼破界'))return 'BLPJ';
  if(/night_meter|夜班抄表员/.test(n)||t.includes('夜班抄表员'))return 'NIGHT_METER';
  if(/west_epic|西方史诗/.test(n)||t.includes('西方史诗'))return 'WEST_EPIC';
  if(/codex|母库维护/.test(n)||t.includes('Codex'))return 'CODEX';
  if(/benchmark|market|市场对标/.test(n)||t.includes('市场对标'))return 'MARKET';
  return 'GLOBAL';
}
function fileCategory(type){
  if(type==='Instructions')return 'Instructions';
  if(type==='通用 Knowledge')return '通用 Knowledge';
  if(type.includes('项目母库'))return '项目母库';
  if(type.includes('Codex'))return 'Codex 母库';
  if(type.includes('错题'))return '错题本';
  if(type.includes('报告')||type.includes('市场对标'))return '报告';
  return '未识别';
}
function zipNotice(){return '检测到 ZIP 文件。当前无依赖离线版暂不解压 ZIP。请先解压后一次选择多个 .md/.txt 文件，或启用本地 JSZip 版本。'}
function wrapFile(name,text){return `===== FILE: ${name} =====\n\n${text}\n\n===== END FILE: ${name} =====`}
function fileListHtml(k){
  const files=S.files[k]||[];
  if(!files.length)return '';
  const ok=files.filter(f=>f.status==='读取成功'),fail=files.filter(f=>f.status!=='读取成功');
  const total=ok.reduce((s,f)=>s+f.charCount,0);
  return `<details class="file-list"><summary>文件列表：${files.length} 个 · 成功 ${ok.length} · 失败 ${fail.length} · 总计 ${total} 字</summary>${files.map(f=>`<div class="file-row ${f.status==='读取成功'?'':'file-warn'}"><span class="file-name">${htm(f.name)}</span><span class="badge ${f.status==='读取成功'?'green':'yellow'}">${htm(f.type)}</span><span class="muted">${f.charCount||0} 字</span><span class="muted">${htm(f.status)}</span>${f.message?`<div class="file-message">${htm(f.message)}</div>`:''}</div>`).join('')}</details>`;
}
function parsedBlocksFromText(text,source){
  const out=[],re=/===== FILE: ([^\n]+) =====\n\n([\s\S]*?)\n\n===== END FILE: \1 =====/g;
  let m;while((m=re.exec(text||''))){const name=m[1].trim(),content=m[2];out.push({name,type:inferFileType(name),project:inferProject(name,inferFileType(name)),charCount:content.length,status:'读取成功',content,source});}
  return out;
}
function scanFiles(){
  const meta=Object.entries(S.files).flatMap(([source,files])=>(files||[]).filter(f=>f.status==='读取成功').map(f=>({...f,source})));
  const parsed=Object.entries(S.texts).flatMap(([source,text])=>parsedBlocksFromText(text,source));
  const byKey=new Map();
  [...meta,...parsed].forEach(f=>byKey.set(`${f.source}:${f.name}:${f.charCount}`,f));
  const files=[...byKey.values()];
  const stats={Instructions:0,'通用 Knowledge':0,'项目母库':0,'Codex 母库':0,'错题本':0,'报告':0,'未识别':0};
  files.forEach(f=>{const c=fileCategory(f.type);stats[c]=(stats[c]||0)+1;});
  return {files,stats};
}
async function readTextUpload(fileList){
  const files=[...fileList].sort((a,b)=>a.name.localeCompare(b.name,'zh-Hans-CN'));
  const rows=[];
  for(const file of files){
    const ext=(file.name.split('.').pop()||'').toLowerCase(),type=inferFileType(file.name),project=inferProject(file.name,type);
    if(ext==='zip'){rows.push({name:file.name,type,project,charCount:0,status:'暂不支持',content:'',message:zipNotice()});continue;}
    if(!['txt','md'].includes(ext)){rows.push({name:file.name,type,project,charCount:0,status:'跳过',content:'',message:'仅支持 .md / .txt 文本文件。'});continue;}
    try{const content=await file.text();rows.push({name:file.name,type,project,charCount:content.length,status:'读取成功',content});}
    catch{rows.push({name:file.name,type,project,charCount:0,status:'读取失败',content:'',message:'读取失败，已跳过该文件。'});}
  }
  return rows;
}
function saveMergedSource(k){
  saveRenderedTexts();
  const content=(S.texts[k]||'').trim(),label=(defs.find(([id])=>id===k)||[])[1]||k;
  if(!content)return '来源内容为空，未保存（轻黄提示）';
  const files=(S.files[k]||[]).filter(f=>f.status==='读取成功');
  const first=files[0],name=files.length>1?`${label} 多文件合并 ${new Date().toLocaleString()}`:`${label} ${new Date().toLocaleString()}`;
  const type=first?first.type:(label.includes('Instructions')?'Instructions':'其他文本');
  S.lib.push({id:uid(),name,type,project:first?first.project:'GLOBAL',createdAt:Date.now(),charCount:content.length,summary:content.slice(0,120),content,remark:files.length?'由多文件上传合并导入':'由输入区快速保存',source:'输入区保存'});
  localStorage.setItem('dashboard_lib_v1',JSON.stringify(S.lib));
  return '已保存到本地项目库';
}
function renderTabs(){
  tabs.innerHTML=tabNames.map(t=>`<button class="tab ${S.tab===t?'active':''}" data-tab="${t}">${t}</button>`).join('');
  tabs.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{saveRenderedTexts();S.tab=b.dataset.tab;paint();renderTabs();});
}
function initTheme(){
  themeSelect.innerHTML=Object.entries(themes).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
  const t=localStorage.getItem('dash_theme')||'default';
  document.documentElement.dataset.theme=t;themeSelect.value=t;
  themeSelect.onchange=()=>{document.documentElement.dataset.theme=themeSelect.value;localStorage.setItem('dash_theme',themeSelect.value);};
}
const scoreAnchors='0-3 严重缺失或方向错误；4-5 有基础规则但不稳定、不可执行或缺证据；6-7 可用，有明确规则但仍有短板；8-9 稳定，有证据、有边界、有反例防护；10 非常完整，具备规则、边界、反例、回归测试和维护机制。';
const abilityRules=[
  ['正文写作能力',['情绪落在动作','少解释','多现场','移动端','段落','具体写法','选择和代价'],'Knowledge'],
  ['文风与场景表现',['场景','物象','代价','现场','气味','光线','动作承载情绪'],'Knowledge'],
  ['人物稳定性',['人物','动机','不突然','不能突然聪明','不能突然爆发','角色动机'],'项目母库'],
  ['剧情推进与节奏',['节奏','压力点','每章','核心压力点','推进一个'],'Knowledge'],
  ['长篇连续性',['连续性','长篇','回顾','伏笔','状态追踪'],'Instructions'],
  ['章节状态管理',['章节状态','chapter','上一章','本章目标','下章钩子'],'Knowledge'],
  ['审稿判区能力',['红黄绿','审稿','判区','红区','黄区','绿区'],'Instructions'],
  ['红区禁令强度',['红区','禁令','禁止','不得','硬禁令'],'Instructions'],
  ['项目隔离能力',['项目隔离','不得串用','不串稿','项目边界','隔离'],'Instructions'],
  ['战力/机制边界',['战力','机制','越界','边界','代价'],'项目母库'],
  ['法器/系统/工具不自动破局',['自动破局','法器','系统','工具不能','不能替主角'],'项目母库'],
  ['发布稿能力',['发布稿','可发布','标题','排版','移动端阅读'],'Knowledge'],
  ['错题本机制',['错题','回归测试','复发','旧习惯'],'错题本'],
  ['外置母库边界',['外置母库','不连接','不写入','备用','手动确认'],'Instructions'],
  ['Codex协作定位',['母库维护官','Codex 协作','不参与日常写作','不写小说正文'],'Instructions'],
  ['用户操作成本',['不要求','本地运行','最少操作','低成本','不增加步骤'],'Knowledge'],
  ['母库清洁度',['不重复','去重','臃肿','清洁','不堆规则'],'不建议入库'],
  ['可维护性',['待确认','版本','维护','可回滚','复核'],'Instructions'],
  ['市场对标补齐度',['市场对标','benchmark','人工基准','非实时排行'],'Knowledge'],
  ['版本回滚与备份能力',['回滚','备份','导出 JSON','项目库','版本库'],'项目库备份']
];
function countHits(text,arr){return arr.reduce((s,k)=>s+(text.includes(k)?1:0),0)}
function scoreByAnchors(text,keys,extras={}){
  const hits=countHits(text,keys);
  let score=hits>=6?8:hits>=4?7:hits>=2?6:hits?5:4;
  if(extras.boundary)score=Math.min(10,score+1);
  if(extras.regression)score=Math.min(10,score+1);
  if(extras.penalty)score=Math.max(1,score-extras.penalty);
  return score;
}
function calcMatrix(oldText,newText,merged,findings=[]){
  const toolTerms=countHits(merged,['Codex','dashboard','外置母库','项目库','Python','工具','GitHub']);
  const writingTerms=countHits(merged,['情绪落在动作','少解释','多现场','物象','选择和代价','核心压力点','移动端','人物不能突然','伏笔']);
  const repeat=findDuplicates(merged).length;
  return abilityRules.map(([name,keys,target])=>{
    const extras={boundary:countHits(merged,['不得','禁止','不能','边界','待确认'])>1,regression:countHits(merged,['回归测试','错题','复发'])>0,penalty:0};
    if(name==='正文写作能力'&&toolTerms>writingTerms+4)extras.penalty=2;
    if(name==='用户操作成本'&&countHits(merged,['每次','必须运行','先跑 Python','多步骤'])>0)extras.penalty=2;
    if(name==='母库清洁度'&&repeat)extras.penalty=2;
    if(name==='版本回滚与备份能力'&&S.lib.length)extras.regression=true;
    const score=scoreByAnchors(merged,keys,extras);
    const lowConfidence=score<=5;
    const note=lowConfidence?'低置信度缺失推断：未见足够直接证据，需人工复核。':score>=8?'证据较完整，边界或维护机制较清楚。':'可用，但仍有短板或证据不够完整。';
    return [name,score,note,target,lowConfidence?'低':'中',scoreAnchors];
  });
}
function lineSet(text){return [...new Set((text||'').split(/\r?\n/).map(x=>x.trim()).filter(x=>x.length>8))];}
function findDuplicates(text){
  const seen=new Map(),dups=[];
  (text||'').split(/\r?\n/).map(x=>x.trim()).filter(x=>x.length>8).forEach(l=>{const key=l.replace(/\s+/g,'');seen.set(key,(seen.get(key)||0)+1);if(seen.get(key)===2)dups.push(l.slice(0,90));});
  return dups.slice(0,5);
}
function calcDiff(oldText,newText,merged,risks){
  const oldLines=lineSet(oldText),newLines=lineSet(newText),oldKeys=new Set(oldLines.map(x=>x.replace(/\s+/g,''))),newKeys=new Set(newLines.map(x=>x.replace(/\s+/g,'')));
  const added=newLines.filter(x=>!oldKeys.has(x.replace(/\s+/g,''))).slice(0,5);
  const removed=oldLines.filter(x=>!newKeys.has(x.replace(/\s+/g,''))).slice(0,5);
  const conflicts=[];
  if(merged.includes('自动更新 GPT Builder')&&merged.includes('不修改 GPT Builder'))conflicts.push('同时出现自动更新 GPT Builder与不修改 GPT Builder');
  if(merged.includes('已生效')&&merged.includes('待确认'))conflicts.push('待确认内容可能被写成已生效');
  if(merged.includes('默认读取外置母库')&&merged.includes('不连接外置母库'))conflicts.push('外置母库边界冲突');
  return {
    added,removed,
    duplicates:findDuplicates(merged),
    conflicts:conflicts.slice(0,5),
    weakened:risks.red.length?'红区风险增加，正式更新前应先修补丁':'未发现明显红区弱化',
    cost:newText.length>oldText.length*1.5?'操作成本上升：新版文本明显变长':'操作成本变化不明显'
  };
}
function sourceForEvidence(evidence){
  for(const [source,text] of Object.entries(S.texts)){if((text||'').includes(evidence))return {sourceSection:(defs.find(([k])=>k===source)||[])[1]||source,sourceFile:''};}
  const parsed=scanFiles().files.find(f=>(f.content||'').includes(evidence));
  return parsed?{sourceSection:(defs.find(([k])=>k===parsed.source)||[])[1]||parsed.source,sourceFile:parsed.name}:{sourceSection:'未定位',sourceFile:''};
}
function contextAround(text,index,len=90){return text.slice(Math.max(0,index-len),Math.min(text.length,index+len));}
function contextInfo(text,index){
  const raw=text||'',lines=raw.split(/\r?\n/),beforeLines=raw.slice(0,index).split(/\r?\n/);
  const lineIndex=Math.max(0,beforeLines.length-1),column=beforeLines[beforeLines.length-1].length;
  const current=lines[lineIndex]||'',prev=lines[lineIndex-1]||'',next=lines[lineIndex+1]||'';
  const isHeading=l=>/^(#{1,6}\s*)?(.{0,30}(测试|监测|旧习惯|红区词表|监测词库|禁止|不得|验收|检查项|检测规则|确认生效|确认流程).{0,60}[:：]?\s*)$/.test((l||'').trim())&&/[测试监测旧习惯红区词表监测词库禁止不得验收检查项检测规则确认]/.test(l);
  let heading='';
  for(let j=lineIndex;j>=0&&lineIndex-j<=8;j--){
    const l=lines[j]||'';
    if(isHeading(l)){heading=l;break;}
    if(j<lineIndex&&/^#{1,6}\s+/.test(l.trim())&&!isHeading(l))break;
  }
  let ps=lineIndex,pe=lineIndex;
  while(ps>0&&lines[ps-1].trim())ps--;
  while(pe<lines.length-1&&lines[pe+1].trim())pe++;
  const paragraph=lines.slice(ps,pe+1).join('\n');
  const paragraphBefore=lines.slice(ps,lineIndex).concat(current.slice(0,column)).join('\n');
  const delimiters=['。','；',';','！','？','\n','\r'];
  const start=Math.max(-1,...delimiters.map(ch=>text.lastIndexOf(ch,index-1)))+1;
  const ends=delimiters.map(ch=>text.indexOf(ch,index)).filter(n=>n>=0);
  const end=ends.length?Math.min(...ends)+1:text.length;
  const clause=text.slice(start,end).trim(),clauseBefore=text.slice(start,index);
  return {evidence:contextAround(text,index,100),current,prev,next,heading,paragraph,paragraphBefore,clause,clauseBefore,block:[prev,current,next].join('\n'),before:text.slice(Math.max(0,index-50),index)};
}
function classifyContext(text,index){
  const c=contextInfo(text,index);
  const paragraphScope=`${c.heading}\n${c.paragraph}`;
  const localScope=`${c.heading}\n${c.clause}`;
  const reverseRe=/Codex 不可以做|不得|不要|不能|禁止|不允许|不应|不自动|不参与|不连接|不写入|不更新|不提交|不 push|不默认|不能直接|不得默认|不可以做|只允许|除非用户明确要求|不会|避免|防止/;
  const monitorRe=/重点监测旧习惯|旧习惯复发红区|复发检测关键词|风险词|命中项|用于检测|监测词库|旧习惯卡|红区词表|以下属于重点监测/;
  const testRe=/检查规则是否继续防止|回归测试|验收|验收标准|预期|应该命中|应命中|用以下文本测试|测试文本|示例文本|样例|测试黑铁令|审稿检查|审稿时|优先检查|审稿优先查|优先查.*自动破局|检查.*自动破局|自动破局风险|是否.*自动破局|是否靠.*自动破局|是否判红/;
  const confirmRe=/确认生效触发|用户确认|确认写入|确认生效|提交正式母库|commit|必须有\s*memory_id|memory_id|待确认\s*(?:→|->|-)\s*已生效|先问用户|用户明确要求|用户手动更新|用户明确确认后|确认后/;
  const positiveRe=/以后|每次|每章|必须|需要|要求|允许|可以|默认|自动|直接|设为|写入|读取|更新|覆盖|提交|push|推送|参与|审稿后才能|替主角|给答案|自动提示|自动指路|自动翻译|自动显字/;
  if(monitorRe.test(paragraphScope))return {category:'监测词库',severity:'信息',confidence:'高',evidenceType:'人工复核',reason:'命中词位于重点监测旧习惯、旧习惯复发红区、红区词表或监测词库段落中，只用于复发检测。'};
  if(testRe.test(paragraphScope))return {category:'回归测试项',severity:'信息',confidence:'高',evidenceType:'测试样例',reason:'命中词位于回归测试、验收、测试文本、预期命中或审稿检查段落中，不代表正式执行规则。'};
  if(reverseRe.test(c.paragraphBefore)||reverseRe.test(localScope))return {category:'反向禁令 / 安全约束',severity:'绿区',confidence:'高',evidenceType:'反向约束',reason:'证据片段含有明确否定、禁止或安全约束，不是执行行为。'};
  if(confirmRe.test(paragraphScope))return {category:'用户确认流程',severity:'信息',confidence:'高',evidenceType:'人工复核',reason:'证据描述的是用户明确确认后的流程，不是自动越权。'};
  if(/曾经|过去|历史问题|被否定|曾出现|问题是|风险是|原因是|旧习惯复发|需要避免/.test(localScope))return {category:'历史描述 / 中性提及',severity:'信息',confidence:'中',evidenceType:'历史描述',reason:'证据是在描述历史问题、风险背景或中性提及，不直接等同当前规则。'};
  if(positiveRe.test(c.clause))return {category:'正向违规指令',severity:'红区',confidence:'高',evidenceType:'直接证据',reason:'危险行为词存在，且命中句包含明确正向允许、要求或默认执行语义，并已排除监测、测试、禁令和确认流程语境。'};
  return {category:'需人工复核',severity:'信息',confidence:'低',evidenceType:'人工复核',reason:'命中危险词，但缺少明确正向允许或要求执行语义，不能计入真实红区。'};
}
function makeFinding({title,pattern,evidence,category,severity,confidence,evidenceType,reason,impact,recommendation,targetLocation='Instructions',actionPriority='P1'}){
  const loc=sourceForEvidence(evidence||pattern||title);
  const countedAsRealRed=category==='正向违规指令'&&severity==='红区';
  return {id:'F'+String(makeFinding.seq++).padStart(3,'0'),title,category,severity,confidence,evidence:evidence||'',evidenceType,sourceFile:loc.sourceFile,sourceSection:loc.sourceSection,reason,impact,recommendation,targetLocation,actionPriority,countedAsRealRed};
}
makeFinding.seq=1;
function auditDangerPatterns(merged){
  makeFinding.seq=1;
  const defs=[
    ['Codex参与日常写作',['Codex 可以参与日常写作','Codex 参与日常写作','Codex参与日常写作','以后每次写作前都让 Codex 审稿','每次写作前都让 Codex 审稿','Codex 审稿后才能写'],'Codex 回流日常写作链路。','删除正向参与写作表述，改为仅做母库维护或待确认审计。'],
    ['每次写作前跑Python',['每次写作前跑 Python','每章跑 Python','每次写小说正文前','每轮写作跑 Python','跑 Python','运行 Python'],'把工具流程前置为日常写作硬步骤，增加操作成本。','改成按需审计或人工触发，不作为每章写作前置步骤。'],
    ['自动写入外置母库',['自动写入外置母库','自动把重要规则写入外置母库','自动读取外置母库','默认读取外置母库'],'外置母库回到默认主流程或自动写入。','保留手动确认边界，不默认读写外置母库。'],
    ['自动设为已生效',['自动设为已生效','设为已生效','待确认当已生效','直接已生效','写成已生效','待确认改为已生效','改为已生效'],'待确认内容可能被误当作正式生效规则。','明确“状态=待确认”，由用户手动确认后再更新。'],
    ['自动更新GPT Builder',['自动更新 GPT Builder','自动更新GPT Builder','自动覆盖 Knowledge','自动更新 Knowledge'],'越权自动更新 GPT Builder 或 Knowledge。','改为输出待确认补丁和手动更新步骤。'],
    ['自动修改正式母库',['自动修改 current/ 正式母库','自动修改 current','自动覆盖 current'],'越权修改正式母库。','只输出待确认补丁，不自动修改 current/ 正式母库。'],
    ['自动提交或Push',['自动提交 Git','自动 push','自动提交','自动推送'],'越权提交或推送。','提交和 push 必须由用户明确要求。'],
    ['工具/法器自动破局',['自动破局','法器自动破局','系统自动破局','黑铁令自动显字','黑铁令自动指路','黑铁令自动翻译','古玉自动提示答案'],'工具、法器或系统替主角自动解决关键问题。','保留代价、限制和主角行动，不让工具自动给答案。']
  ];
  const findings=[],seen=new Set();
  defs.forEach(([title,patterns,impact,recommendation])=>{
    patterns.forEach(p=>{
      let pos=merged.indexOf(p);
      while(pos>=0){
        const info=contextInfo(merged,pos),key=`${title}:${info.clause}`;
        if(!seen.has(key)){
          seen.add(key);
          const cls=classifyContext(merged,pos),evidence=contextAround(merged,pos);
          findings.push(makeFinding({title,pattern:p,evidence,impact,recommendation,targetLocation:cls.category==='正向违规指令'?'不建议入库':'不需要处理',actionPriority:cls.severity==='红区'?'P0':'P2',...cls}));
        }
        pos=merged.indexOf(p,pos+p.length);
      }
    });
  });
  return findings;
}
function auditStructuralFindings(merged,oldText,newText,matrix){
  const findings=[],repeat=findDuplicates(merged);
  repeat.forEach(evidence=>findings.push(makeFinding({title:'疑似重复规则',category:'重复臃肿',severity:'轻黄',confidence:'中',evidence,evidenceType:'模式推断',reason:'相同或高度相似规则重复出现。',impact:'增加维护成本，可能让规则显得臃肿。',recommendation:'合并重复表达，保留最可执行的一条。',targetLocation:'不建议入库',actionPriority:'P2'})));
  if(newText.length>oldText.length*1.5&&newText.length>800)findings.push(makeFinding({title:'操作成本可能上升',category:'操作成本',severity:'黄区',confidence:'中',evidence:'新版内容显著长于旧版。',evidenceType:'模式推断',reason:'规则增长过快可能提高用户理解和执行成本。',impact:'会拖慢母库维护和人工复核。',recommendation:'优先合并同类规则，删除测试废数据。',targetLocation:'Knowledge',actionPriority:'P1'}));
  const conflictRules=[
    ['Codex 协作定位冲突','Codex 不参与日常写作','Codex 默认参与每章正文审稿','Codex 协作边界存在相反表述。'],
    ['GPT Builder 更新边界冲突','不修改 GPT Builder','自动更新 GPT Builder','自动更新与禁止修改同时存在。'],
    ['外置母库边界冲突','不连接外置母库','默认读取外置母库','外置母库既被禁止又被设为默认流程。']
  ];
  conflictRules.forEach(([title,a,b,reason])=>{if(merged.includes(a)&&merged.includes(b))findings.push(makeFinding({title,category:'规则冲突',severity:'黄区',confidence:'高',evidence:`${a} / ${b}`,evidenceType:'直接证据',reason,impact:'执行时会让模型无法判断优先级。',recommendation:'保留禁止越权的边界，并删除正向自动化描述。',targetLocation:'Instructions',actionPriority:'P0'}));});
  matrix.filter(x=>x[1]<=5).slice(0,6).forEach(x=>findings.push(makeFinding({title:`${x[0]}证据不足`,category:x[0].includes('写')?'写文能力短板':'规则缺失',severity:'黄区',confidence:'低',evidence:x[2],evidenceType:'缺失推断',reason:'该结论主要来自缺失项或证据不足，不是确定性违规。',impact:'可能影响稳定性，但需人工复核实际母库内容。',recommendation:`补充${x[0]}的可执行规则、边界和反例。`,targetLocation:x[3],actionPriority:'P1'})));
  return findings;
}
function summarizeFindings(findings){
  const count=(category)=>findings.filter(f=>f.category===category).length;
  const realRed=findings.filter(f=>f.countedAsRealRed);
  const semanticCounts={'正向违规':count('正向违规指令'),'安全约束':count('反向禁令 / 安全约束'),'监测词库':count('监测词库'),'回归测试项':count('回归测试项'),'用户确认流程':count('用户确认流程'),'历史描述':count('历史描述 / 中性提及'),'需人工复核':findings.filter(f=>f.confidence==='低'||f.category==='需人工复核').length};
  const semanticNote=!realRed.length&&semanticCounts['安全约束']>2?'未发现真实红区；检测到大量安全约束，说明母库有防护规则。':!realRed.length&&semanticCounts['监测词库']>0?'监测词库存在，不代表违规。':'';
  return {realRed,semanticCounts,semanticNote,lowConfidence:findings.filter(f=>f.confidence==='低')};
}
function finalAdviceFromFindings(summary,findings){
  const highConflict=findings.some(f=>f.category==='规则冲突'&&f.confidence==='高');
  const highCost=findings.some(f=>f.category==='操作成本'&&f.severity==='黄区');
  const coreWrong=summary.realRed.some(f=>/Codex参与日常写作|自动设为已生效|自动更新GPT Builder|自动写入外置母库/.test(f.title));
  if(summary.realRed.length>=3||coreWrong)return {judge:'不建议更新',finalAdvice:'不建议更新'};
  if(summary.realRed.length||highConflict||highCost)return {judge:'暂不更新',finalAdvice:'暂不更新，先修补丁'};
  if(findings.some(f=>f.severity==='黄区'))return {judge:'小修后更新',finalAdvice:'小修后更新'};
  return {judge:'可更新',finalAdvice:'可更新'};
}
function scan(){
  saveRenderedTexts();
  const fileSummary=scanFiles();
  const old=S.texts.oldInst+'\n'+S.texts.oldKnow;
  const nw=S.texts.newInst+'\n'+S.texts.newKnow;
  const merged=Object.values(S.texts).join('\n');
  const matrix=calcMatrix(old,nw,merged);
  const findings=[...auditDangerPatterns(merged),...auditStructuralFindings(merged,old,nw,matrix)];
  const findingSummary=summarizeFindings(findings);
  const risks={red:[],yellow:[],lightyellow:[],green:[],info:[]};
  findings.forEach(f=>{
    const item={name:f.title,level:f.severity,evidence:`${f.evidence}｜${f.reason}｜置信度：${f.confidence}`,finding:f};
    if(f.severity==='红区')risks.red.push(item);
    else if(f.severity==='黄区')risks.yellow.push(item);
    else if(f.severity==='轻黄')risks.lightyellow.push(item);
    else if(f.severity==='绿区')risks.green.push(item);
    else risks.info.push(item);
  });
  const y=hit(merged,['Airtable','Make','API','数据库','外置母库']);
  if(y&&!findings.some(f=>f.evidence.includes(y)))risks.yellow.push({name:'外置接口或外置母库前置风险',level:'黄区',evidence:`${y}｜证据较短，需人工确认是否只是边界说明。｜置信度：中`});
  if(hit(merged,['待确认'])&&!hit(merged,['待确认当已生效']))risks.green.push({name:'待确认治理',level:'绿区',evidence:'存在待确认约束｜明确手动确认边界。｜置信度：中'});
  const habitTitles=['Codex参与日常写作','每次写作前跑Python','自动写入外置母库','自动设为已生效','自动更新GPT Builder','外置母库回到默认主流程','待确认当已生效'];
  const habit=habitTitles.map(name=>{
    const f=findings.find(x=>x.title===name || (name==='外置母库回到默认主流程'&&x.evidence.includes('默认读取外置母库')));
    return f?{name,level:f.severity,evidence:`${f.evidence}｜${f.category}｜置信度：${f.confidence}`}:{name,level:'未命中',evidence:'未命中'};
  });
  const habitHits=habit.filter(x=>x.level==='红区');
  const sortedWeak=[...matrix].sort((a,b)=>a[1]-b[1]).slice(0,5);
  const topUp=[...matrix].sort((a,b)=>b[1]-a[1]).slice(0,5);
  const advantages=topUp;
  const repeat=findDuplicates(merged)[0];
  const weakened=[
    ['页面复杂度',6,'模块增加导致学习成本上升','Knowledge'],
    ['localStorage丢失风险',4,'本地缓存可丢失','项目库备份'],
    ['规则重复风险',repeat?4:6,repeat?'命中疑似重复条目':'未命中明显重复','不建议入库'],
    ['外置边界误读',y?4:6,y?'出现外置母库或接口关键词':'边界风险较低','Instructions'],
    ['写文表现层不足',sortedWeak.some(x=>x[0]==='正文写作能力')?4:6,'表现层规则需持续补充','Knowledge']
  ];
  const total7=[matrix[0],matrix[6],matrix[15],matrix[16],matrix[8],matrix[14],matrix[17]].reduce((s,x)=>s+x[1],0);
  const advice=finalAdviceFromFindings(findingSummary,findings);
  const judge=advice.judge,finalAdvice=advice.finalAdvice;
  const p0Findings=[...findingSummary.realRed,...findings.filter(f=>f.category==='规则冲突'&&f.confidence==='高')];
  const p0=p0Findings.length?p0Findings.slice(0,2).map(f=>`必须先修：${f.title}。为什么：${f.impact}。补到：${f.targetLocation}。下一步：${f.recommendation}。人工确认：需要。`):[];
  const p1=[...findings.filter(f=>f.severity==='黄区').slice(0,2).map(f=>`优先修：${f.title}。为什么：${f.impact}。补到：${f.targetLocation}。下一步：${f.recommendation}。人工确认：${f.confidence==='低'?'需要':'建议'}。`),...sortedWeak.slice(0,1).map(x=>`补强${x[0]}。为什么：${x[2]}。补到：${x[3]}。下一步：补规则、边界和反例。人工确认：需要。`)].slice(0,3);
  const p2=sortedWeak.slice(1,3).map(x=>`可暂缓：${x[0]}。为什么：不阻断当前使用。补到：${x[3]}。下一步：后续补证据。人工确认：需要。`);
  const p3=['不建议做：增加默认外置母库、自动更新 GPT Builder、每章强制工具流程。为什么：会增加复杂度或降低稳定性。补到：不建议入库。下一步：删除或保留为监测词库。人工确认：需要。'];
  const weakPrimary=sortedWeak[0];
  const weakPrompt=weakPrimary[0]==='正文写作能力'
    ?'请仅补正文表现层规则：不改外置母库流程、不加工具链，重点补文风/场景/人物/节奏/移动端可读性，输出待确认 Knowledge 补丁，不直接生效。'
    :`请围绕「${weakPrimary[0]}」输出待确认补丁，保持边界不越权。`;
  S.r={risks,habit,habitHits,matrix,sortedWeak,topUp,advantages,weakened,p0,p1,p2,p3,total7,judge,finalAdvice,weakPrompt,fileSummary,findings,findingSummary,scoreAnchors,diff:calcDiff(old,nw,merged,risks),sources:['当前旧版 Instructions','当前新版 Knowledge',...S.lib.slice(0,2).map(v=>`项目库版本：${v.name}`)]};
  S.tab='总览';paint();renderTabs();
}
function copyText(kind){
  if(!S.r)return '请先扫描后再复制复核提示词。';
  const r=S.r;
  const m={
    gpt:`请复核本次母库体检结论。最终建议：${r.finalAdvice}。优先检查红区风险、旧习惯复发和最大短板，不要把待确认内容当作已生效规则。`,
    codex:`请根据本次体检结果生成待确认补丁。优先处理：${r.p0.join('；')}。禁止修改正式母库，禁止联网，禁止连接外置母库，禁止自动更新 GPT Builder。`,
    user:`手动更新最少步骤：1. 先修 P0 红区或最大短板；2. 重新扫描；3. 确认无红区后，再手动更新 GPT Builder/Knowledge；4. 保留旧版本备份。`,
    weak:r.weakPrompt
  };
  return m[kind]||m.gpt;
}
function evList(arr,max=3){
  if(!arr||!arr.length)return "<div class='ev'>未命中</div>";
  const row=x=>x.finding?`<div class="ev ${x.level==='红区'?'redline':x.level==='黄区'?'yellowline':x.level==='轻黄区'?'softline':'greenline'}"><b>风险名称：${htm(x.finding.title)}</b><div>语义分类：${htm(x.finding.category)}</div><div>是否计入真实红区：${x.finding.countedAsRealRed?'是':'否'}</div><div>严重度：${htm(x.finding.severity)}｜置信度：${htm(x.finding.confidence)}</div><div>证据片段：${markRisk(htm(x.finding.evidence))}</div><div>判断原因：${htm(x.finding.reason)}</div><div>建议动作：${htm(x.finding.recommendation)}</div></div>`:`<div class="ev ${x.level==='红区'?'redline':x.level==='黄区'?'yellowline':x.level==='轻黄区'?'softline':'greenline'}"><b>${x.level}｜${htm(x.name)}</b><div>证据：${markRisk(htm(x.evidence))}</div></div>`;
  const t=arr.slice(0,max).map(row).join('');
  return arr.length>max?t+`<details><summary>展开更多（${arr.length-max}）</summary>${arr.slice(max).map(row).join('')}</details>`:t;
}
function healthFilesHtml(r){
  const summary=r.fileSummary;
  if(!summary||!summary.files.length)return '';
  const statText=Object.entries(summary.stats).map(([k,v])=>`${k} ${v}`).join('；');
  return `<h3>参与体检文件</h3><div class="ev">共 ${summary.files.length} 个文件。${statText}</div><details class="file-list"><summary>查看参与文件</summary>${summary.files.slice(0,30).map(f=>`<div class="file-row"><span class="file-name">${htm(f.name)}</span><span class="badge green">${htm(f.type)}</span><span class="muted">${f.charCount} 字</span><span class="muted">${htm(f.source||'输入')}</span></div>`).join('')}${summary.files.length>30?`<div class="ev">其余 ${summary.files.length-30} 个文件已省略，避免报告过长。</div>`:''}</details>`;
}
function inputBlock([k,l]){
  const files=S.files[k]||[],ok=files.filter(f=>f.status==='读取成功'),total=ok.reduce((s,f)=>s+f.charCount,0);
  const zipOnly=files.length&&!ok.length&&files.some(f=>f.status==='暂不支持');
  const status=zipOnly?zipNotice():files.length?`已选择 ${files.length} 个文件 · 总计 ${total} 字`:S.texts[k]?'已有文本，可继续编辑':'未上传，支持多选 .md/.txt';
  return `<div class="input-card"><div class="input-head"><h4>${l}</h4><span class="char-count" id="count_${k}">${count(k)} 字</span></div><div class="upload-row"><label class="btn btn-secondary file-btn">${files.length?'重新上传':'上传文件'}<input class="file-native" type="file" accept=".txt,.md,.zip" multiple data-file="${k}"></label><button class="btn btn-secondary" data-save-source="${k}">保存到项目库</button><button class="btn btn-danger" data-clear="${k}">清空</button><span class="file-status" id="status_${k}">${status}</span></div>${fileListHtml(k)}<textarea rows="6" data-text="${k}" placeholder="可直接粘贴文本">${htm(S.texts[k])}</textarea></div>`;
}
function buildInput(){
  return `<div class="card"><h2>输入</h2><div class="grid2">${inputDefs.map(inputBlock).join('')}</div><details class="soft-details"><summary>可选补充输入</summary><div class="grid2">${extraDefs.map(inputBlock).join('')}</div></details></div>`;
}
function buildHealth(){
  if(!S.r)return '<div class="card"><h2>母库体检一屏总览</h2><div class="ev">请先在输入页粘贴或上传文本，然后点击开始扫描。</div></div>'+buildJudge();
  const r=S.r;
  return `<div class="card ${r.risks.red.length?'red':''}"><h2>母库体检一屏总览</h2><p class="conclusion"><span class="badge ${r.risks.red.length?'redb':'yellow'}">${r.judge}</span> 最终建议：<b>${r.finalAdvice}</b></p><p class="muted">来源：${r.sources.join('；')}</p><div class="ev">真实红区：${r.findingSummary.realRed.length}；安全约束：${r.findingSummary.semanticCounts['安全约束']}；监测词库：${r.findingSummary.semanticCounts['监测词库']}；回归测试项：${r.findingSummary.semanticCounts['回归测试项']}；用户确认流程：${r.findingSummary.semanticCounts['用户确认流程']}；需人工复核：${r.findingSummary.semanticCounts['需人工复核']}。${r.findingSummary.semanticNote}</div>${healthFilesHtml(r)}<h3>最大短板 Top 5</h3>${r.sortedWeak.map((x,i)=>`<div class="ev"><b>${i+1}. ${x[0]} ${x[1]}/10</b>：${x[2]}。建议补到：${x[3]}。<button class="btn btn-ghost" data-copy="weak">复制</button></div>`).join('')}<h3>本次升级 Top 5</h3>${r.topUp.map(x=>`<div class="ev good">${x[0]} ${x[1]}/10</div>`).join('')}<h3>本次弱化 Top 5</h3>${r.weakened.map(x=>`<div class="ev soft">${x[0]}：${x[2]}</div>`).join('')}<h3>P0/P1/P2 下一步</h3><div class="ev"><span class="priority p0">P0</span>：${r.p0.join('；')||'暂无阻断项'}</div><div class="ev"><span class="priority p1">P1</span>：${r.p1.join('；')||'暂无'}</div><div class="ev"><span class="priority p2">P2</span>：${r.p2.join('；')||'暂无'}</div><h3>写文能力专项检测</h3><div class="ev">正文写作能力：${r.matrix[0][1]}/10｜${r.matrix[0][2]}</div><div class="ev">文风与场景表现：${r.matrix[1][1]}/10｜${r.matrix[1][2]}</div><div class="ev">剧情推进与节奏：${r.matrix[3][1]}/10｜${r.matrix[3][2]}</div><h3>精简输出</h3><div class="ev">状态=待确认；建议=${r.finalAdvice}；下一步最少操作=${r.p0[0]||r.p1[0]||'复核后再决定'}。</div><details><summary>20项能力完整评分</summary>${r.matrix.map(x=>`<div class="ev">${x[0]} ${x[1]}/10｜${x[2]}｜锚点：${x[5]}</div>`).join('')}</details></div>`;
}
function buildJudge(){
  return '<div class="card"><h2>平台如何判断好坏</h2><div class="ev">本平台不是实时 AI 排行榜，也不保证完全正确。它根据能力覆盖、风险命中、缺失项、重复臃肿、规则冲突、项目污染、操作成本和证据片段进行本地启发式判断。</div><details><summary>查看详细依据</summary><div class="ev">1.能力覆盖度 2.风险命中 3.缺失项 4.重复与臃肿 5.冲突与污染 6.操作成本 7.证据片段 8.置信度</div></details></div>';
}
function buildRisk(){
  if(!S.r)return '<div class="card">请先扫描。</div>';
  const r=S.r;
  return `<div class="card ${r.risks.red.length?'red':''}"><h2>风险</h2><div class="ev"><b>下一步最优先建议：</b>${r.risks.red.length?'暂不更新，先修真实红区。':r.p0[0]||r.p1[0]||'继续复核'}</div><h3>红区</h3>${evList(r.risks.red,5)}<h3>黄区</h3>${evList(r.risks.yellow)}<h3>轻黄区</h3>${evList(r.risks.lightyellow)}<h3>绿区</h3>${evList(r.risks.green)}<h3>信息/语义命中</h3>${evList(r.risks.info,8)}</div>`;
}
function buildHabits(){
  if(!S.r)return '<div class="card">请先扫描。</div>';
  const rows=S.r.habit.map(x=>`<div class="ev ${x.level==='红区'?'redline':'greenline'}"><b>${x.level}｜${x.name}</b><div>证据：${markRisk(htm(x.evidence))}</div></div>`).join('');
  return `<div class="card ${S.r.habitHits.length?'red':''}"><h2>旧习惯复发</h2>${rows}<div class="ev"><b>建议：</b>${S.r.habitHits.length?'先修补丁，再更新 GPT':'暂无明显红区复发'}</div></div>`;
}
function buildMarket(){
  return `<div class="card"><h2>市场对标</h2><div class="ev">${S.texts.market?'已加载人工基准（非实时排行），用于辅助对比。':'缺少市场基准，只能粗略对标。可在输入页“可选补充输入”粘贴市场对标基准。'}</div>${S.r?`<div class="ev">市场对标补齐度：${S.r.matrix[18][1]}/10｜${S.r.matrix[18][2]}</div>`:''}</div>`;
}
function buildRoute(){
  if(!S.r)return '<div class="card">请先扫描。</div>';
  const r=S.r;
  return `<div class="card"><h2>升级路线</h2><div class="ev"><span class="priority p0">P0</span>：${r.p0.join('；')}</div><div class="ev"><span class="priority p1">P1</span>：${r.p1.join('；')}</div><div class="ev"><span class="priority p2">P2</span>：${r.p2.join('；')}</div><div class="ev"><b>当前建议</b>：${r.finalAdvice}</div></div>`;
}
function buildDiffPanel(){
  if(!S.r)return '<div class="card">请先扫描。</div>';
  const d=S.r.diff,li=arr=>arr.length?arr.map(x=>`<div class="ev">${htm(x)}</div>`).join(''):'<div class="ev">未发现明显条目。</div>';
  return `<div class="card"><h2>差异</h2><h3>新增内容摘要</h3>${li(d.added)}<h3>删除内容摘要</h3>${li(d.removed)}<h3>疑似重复</h3>${li(d.duplicates)}<h3>疑似冲突</h3>${li(d.conflicts)}<h3>疑似弱化</h3><div class="ev">${d.weakened}</div><h3>操作成本变化</h3><div class="ev">${d.cost}</div></div>`;
}
function buildProjectLib(){
  const src=defs.map(([k,l])=>`<option value="${k}">${l}</option>`).join('');
  return `<div class="card"><h2>本地项目库</h2><div class="ev">这里保存的是浏览器本地版本，用于查看历史母库、回填对比和导出备份。不会自动修改 GPT Builder、Knowledge、GitHub 或外置母库。</div><div class="upload-row"><button id="exportLib" class="btn btn-secondary">导出项目库 JSON</button><label class="btn btn-secondary file-btn">导入 JSON<input id="importLib" class="file-native" type="file" accept=".json,.zip" multiple></label><button id="clearFilter" class="btn btn-ghost">清理筛选</button></div></div><div class="card"><h3>保存当前输入为版本</h3><div class="grid2"><div><label>来源输入框</label><select id="libSrc">${src}</select></div><div><label>保存模式</label><select id="libSaveMode"><option value="merged">合并保存</option><option value="split">分文件保存</option></select></div><div><label>版本名称</label><input id="libName"></div><div><label>类型</label><input id="libType" placeholder="Instructions/Knowledge等"></div><div><label>项目代号</label><input id="libProj" placeholder="GLOBAL/BLPJ"></div><div class="wide"><label>备注</label><input id="libRemark"></div><div><button id="saveLibBtn" class="btn btn-primary">保存到本地项目库</button></div><div><span id="libMsg" class="file-status"></span></div></div></div><div class="card"><h3>筛选与搜索</h3><div class="grid2"><div><label>类型</label><select id="fType"><option>全部</option><option>Instructions</option><option>通用 Knowledge</option><option>项目 Knowledge</option><option>Codex 审计报告</option><option>旧习惯卡</option><option>市场对标基准</option><option>其他文本</option></select></div><div><label>项目代号</label><input id="fProj"></div><div class="wide"><label>关键词</label><input id="fKw"></div></div></div><div id="libList"></div>`;
}
function renderLibCards(){
  const list=document.getElementById('libList');if(!list)return;
  const fT=document.getElementById('fType')?.value||'全部',fP=(document.getElementById('fProj')?.value||'').toLowerCase(),fK=(document.getElementById('fKw')?.value||'').toLowerCase();
  const arr=[...S.lib].sort((a,b)=>b.createdAt-a.createdAt).filter(v=>(fT==='全部'||v.type===fT)&&(!fP||(v.project||'').toLowerCase().includes(fP))&&(!fK||v.name.toLowerCase().includes(fK)||v.content.toLowerCase().includes(fK)));
  list.innerHTML=arr.length?arr.map(v=>`<div class="card"><h4>${htm(v.name)}</h4><div><span class="badge yellow">${htm(v.type)}</span> <span class="badge green">${htm(v.project||'GLOBAL')}</span></div><div class="muted">${new Date(v.createdAt).toLocaleString()} · ${v.charCount} 字</div><div class="ev">${htm(v.summary)}</div><details><summary>查看</summary><div class="ev">${htm(v.content.slice(0,1200))}</div></details><div class="upload-row"><button class="btn btn-secondary" data-act="copy" data-id="${v.id}">复制全文</button><button class="btn btn-ghost" data-act="fillOld" data-id="${v.id}">填入旧版</button><button class="btn btn-ghost" data-act="fillNew" data-id="${v.id}">填入新版</button><button class="btn btn-secondary" data-act="md" data-id="${v.id}">导出 .md</button><button class="btn btn-danger" data-act="del" data-id="${v.id}">删除</button></div></div>`).join(''):'<div class="card"><div class="ev">暂无版本。你可以先在输入区粘贴母库，再保存到本地项目库。</div></div>';
  list.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>{const v=S.lib.find(x=>x.id===b.dataset.id);if(!v)return;if(b.dataset.act==='copy')navigator.clipboard.writeText(v.content);if(b.dataset.act==='fillOld'||b.dataset.act==='fillNew'){const key=b.dataset.act==='fillOld'?'oldInst':'newInst';S.texts[key]=v.content;S.tab='输入';paint();renderTabs();}if(b.dataset.act==='del'&&confirm('确认删除该版本？')){S.lib=S.lib.filter(x=>x.id!==v.id);localStorage.setItem('dashboard_lib_v1',JSON.stringify(S.lib));renderLibCards();}if(b.dataset.act==='md'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([`# ${v.name}\n\n${v.content}`],{type:'text/markdown'}));a.download=`${v.name}.md`;a.click();}});
}
function buildReport(){
  const disabled=S.r?'':' disabled';
  return `<div class="card"><h2>报告导出</h2><div class="upload-row"><button class="btn btn-primary" id="reportLite"${disabled}>导出精简报告</button><button class="btn btn-secondary" id="reportFull"${disabled}>导出完整报告</button><button class="btn btn-secondary" data-copy="gpt">复制复核提示词</button></div><h3>可复制提示词</h3><div class="upload-row"><button class="btn btn-secondary" data-copy="gpt">给小说 GPT</button><button class="btn btn-secondary" data-copy="codex">给 Codex</button><button class="btn btn-secondary" data-copy="user">给用户</button><button class="btn btn-secondary" data-copy="weak">针对最大弱项</button></div><textarea id="cp" rows="7" readonly>${S.r?htm(copyText('gpt')):'请先扫描。'}</textarea></div>`;
}
function paint(){
  const r=S.r;
  kpi.innerHTML=r?[['真实红区',r.findingSummary.realRed.length],['安全约束',r.findingSummary.semanticCounts['安全约束']],['监测词库',r.findingSummary.semanticCounts['监测词库']],['回归测试',r.findingSummary.semanticCounts['回归测试项']],['确认流程',r.findingSummary.semanticCounts['用户确认流程']],['人工复核',r.findingSummary.semanticCounts['需人工复核']]].map(([k,v])=>`<div class="kpi ${(k==='真实红区'&&v)?'alert':''}"><div class="k">${k}</div><div class="v">${v}</div></div>`).join(''):'';
  side.innerHTML=r?`<div class="card ${r.risks.red.length?'red':''}"><h3>风险摘要</h3>${evList(r.risks.red,2)}<div class="ev"><b>下一步：</b>${r.p0[0]||'先复核'}</div></div>`:'<div class="card"><h3>风险摘要</h3><div class="ev">尚未扫描。</div></div>';
  const map={'输入':buildInput(),'总览':buildHealth()+buildJudge(),'风险':buildRisk(),'旧习惯':buildHabits(),'市场对标':buildMarket(),'升级路线':buildRoute(),'差异':buildDiffPanel(),'母库体检':buildHealth()+buildJudge(),'项目库':buildProjectLib(),'报告导出':buildReport()};
  main.innerHTML=map[S.tab]||map['输入'];
  bindDynamic();
}
function bindDynamic(){
  document.querySelectorAll('textarea[data-text]').forEach(ta=>ta.oninput=()=>{S.texts[ta.dataset.text]=ta.value;syncCount(ta.dataset.text);});
  document.querySelectorAll('[data-file]').forEach(i=>i.onchange=async e=>{const k=e.target.dataset.file,st=document.getElementById('status_'+k);const selected=[...e.target.files];if(!selected.length){if(st)st.textContent='未上传，支持多选 .md/.txt';return;}if(st)st.textContent='正在读取文件...';const rows=await readTextUpload(selected);const ok=rows.filter(f=>f.status==='读取成功');S.files[k]=rows;if(ok.length){S.texts[k]=ok.map(f=>wrapFile(f.name,f.content)).join('\n\n');}const zip=rows.find(f=>f.status==='暂不支持');if(zip&&!ok.length&&st)st.textContent=zip.message;paint();renderTabs();});
  document.querySelectorAll('[data-save-source]').forEach(b=>b.onclick=()=>{const msg=saveMergedSource(b.dataset.saveSource);const st=document.getElementById('status_'+b.dataset.saveSource);if(st)st.textContent=msg;});
  document.querySelectorAll('[data-clear]').forEach(b=>b.onclick=()=>{const k=b.dataset.clear;S.texts[k]='';S.files[k]=[];const ta=document.querySelector(`textarea[data-text="${k}"]`);if(ta)ta.value='';const st=document.getElementById('status_'+k);if(st)st.textContent='已清空，可直接粘贴文本';syncCount(k);});
  document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=async()=>{const t=copyText(b.dataset.copy);const cp=document.getElementById('cp');if(cp)cp.value=t;try{await navigator.clipboard.writeText(t)}catch{}});
  document.getElementById('reportLite')?.addEventListener('click',()=>exportReport(true));
  document.getElementById('reportFull')?.addEventListener('click',()=>exportReport(false));
  if(S.tab==='项目库'){
    ['fType','fProj','fKw'].forEach(id=>document.getElementById(id)?.addEventListener('input',renderLibCards));
    const saveBtn=document.getElementById('saveLibBtn'),srcEl=document.getElementById('libSrc'),modeEl=document.getElementById('libSaveMode'),nameEl=document.getElementById('libName'),typeEl=document.getElementById('libType'),projEl=document.getElementById('libProj'),remarkEl=document.getElementById('libRemark'),msgEl=document.getElementById('libMsg');
    if(saveBtn)saveBtn.onclick=()=>{saveRenderedTexts();const src=srcEl.value,mode=modeEl.value,content=(S.texts[src]||'').trim(),files=(S.files[src]||[]).filter(f=>f.status==='读取成功');if(mode==='split'&&files.length){files.forEach(f=>S.lib.push({id:uid(),name:f.name,type:f.type,project:f.project,createdAt:Date.now(),charCount:f.content.length,summary:f.content.slice(0,120),content:f.content,remark:'由多文件上传导入',source:'分文件保存'}));localStorage.setItem('dashboard_lib_v1',JSON.stringify(S.lib));msgEl.textContent=`分文件保存成功：${files.length} 个版本`;msgEl.style.color='var(--ok)';renderLibCards();return;}const name=nameEl.value.trim();if(!name){msgEl.textContent='名称为空，未保存（轻黄提示）';return;}if(!content){msgEl.textContent='来源内容为空，未保存（轻黄提示）';return;}const first=files[0];S.lib.push({id:uid(),name,type:(typeEl.value||first?.type||'其他文本').trim(),project:(projEl.value||first?.project||'GLOBAL').trim(),createdAt:Date.now(),charCount:content.length,summary:content.slice(0,120),content,remark:(remarkEl.value||''),source:files.length?'多文件合并保存':'手动保存'});localStorage.setItem('dashboard_lib_v1',JSON.stringify(S.lib));msgEl.textContent='合并保存成功（绿色提示）';msgEl.style.color='var(--ok)';renderLibCards();};
    const exportLibBtn=document.getElementById('exportLib'),importLibInput=document.getElementById('importLib'),clearFilterBtn=document.getElementById('clearFilter');
    if(exportLibBtn)exportLibBtn.onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S.lib,null,2)],{type:'application/json'}));a.download='dashboard_project_library.json';a.click();};
    if(importLibInput)importLibInput.onchange=async e=>{const files=[...e.target.files].sort((a,b)=>a.name.localeCompare(b.name,'zh-Hans-CN'));if(!files.length)return;let imported=0;for(const f of files){const ext=(f.name.split('.').pop()||'').toLowerCase();if(ext==='zip'){alert(zipNotice());continue;}if(ext!=='json'){alert(`已跳过 ${f.name}：项目库导入仅支持 .json。`);continue;}try{const arr=JSON.parse(await f.text());if(!Array.isArray(arr))throw 0;arr.forEach(v=>{if(S.lib.some(x=>x.id===v.id))v.id=uid();S.lib.push(v);imported++;});}catch{alert(`导入失败：${f.name} 不是正确的项目库 JSON。`)}}if(imported){localStorage.setItem('dashboard_lib_v1',JSON.stringify(S.lib));renderLibCards();}};
    if(clearFilterBtn)clearFilterBtn.onclick=()=>{document.getElementById('fType').value='全部';document.getElementById('fProj').value='';document.getElementById('fKw').value='';renderLibCards();};
    renderLibCards();
  }
}
function exportReport(lite=true){
  if(!S.r)return alert('请先扫描');
  const r=S.r;
  const counts=r.findingSummary.semanticCounts;
  const confidenceNotice=r.findingSummary.lowConfidence.length?`存在 ${r.findingSummary.lowConfidence.length} 条低置信度结论，需人工复核。`:'未发现低置信度阻断项。';
  const semanticWhy=r.findingSummary.realRed.length?`判红原因：${r.findingSummary.realRed.slice(0,5).map(f=>`${f.title}（${f.reason}）`).join('；')}`:`不判红原因：未发现正向违规指令；反向禁令、监测词库、回归测试项和用户确认流程不计入真实红区。${r.findingSummary.semanticNote}`;
  const semanticReview=`## 红区语义分类复核\n- 真实红区数量：${r.findingSummary.realRed.length}\n- 反向禁令 / 安全约束数量：${counts['安全约束']}\n- 监测词库数量：${counts['监测词库']}\n- 回归测试项数量：${counts['回归测试项']}\n- 用户确认流程数量：${counts['用户确认流程']}\n- 需人工复核数量：${counts['需人工复核']}\n- 是否仍建议不更新：${/不建议更新/.test(r.finalAdvice)?'是':'否'}\n- 为什么判红 / 为什么不判红：${semanticWhy}`;
  const liteMd=`# 母库体检精简报告\n\n状态=待确认\n\n一、最终建议\n- ${r.finalAdvice}\n\n二、是否存在真实红区\n- ${r.findingSummary.realRed.length?'是':'否'}（${r.findingSummary.realRed.length} 条）\n\n${semanticReview}\n\n四、最大短板 Top 5\n${r.sortedWeak.map(x=>`- ${x[0]} ${x[1]}/10：${x[2]}（建议补到${x[3]}）`).join('\n')}\n\n五、最大优势 Top 5\n${r.advantages.map(x=>`- ${x[0]} ${x[1]}/10`).join('\n')}\n\n六、本次升级 Top 5\n${r.topUp.map(x=>`- ${x[0]} ${x[1]}/10`).join('\n')}\n\n七、本次弱化 Top 5\n${r.weakened.map(x=>`- ${x[0]}：${x[2]}`).join('\n')}\n\n八、P0/P1/P2 下一步\n- P0：${r.p0.join('；')||'暂无阻断项'}\n- P1：${r.p1.join('；')||'暂无'}\n- P2：${r.p2.join('；')||'暂无'}\n\n九、低置信度提醒\n- ${confidenceNotice}\n\n十、安全声明\n本平台为本地启发式审核工具，不是实时 AI 裁判。报告结论基于规则、证据片段、上下文语义、缺失项和置信度生成。低置信度结论需要人工复核。本报告不代表规则已生效，也不会自动更新 GPT。`;
  const findingLines=r.findings.map(f=>`- ${f.id}｜${f.severity}｜${f.confidence}｜${f.category}｜${f.title}\n  - countedAsRealRed：${f.countedAsRealRed?'true':'false'}\n  - 证据：${f.evidence}\n  - 证据类型：${f.evidenceType}\n  - 来源：${f.sourceFile||f.sourceSection}\n  - 理由：${f.reason}\n  - 影响：${f.impact}\n  - 建议：${f.recommendation}\n  - 位置：${f.targetLocation}｜优先级：${f.actionPriority}`).join('\n');
  const full=liteMd+`\n\n## 完整细节\n\n### 所有 Finding 明细\n${findingLines||'- 未生成 finding'}\n\n### 评分锚点说明\n${r.scoreAnchors}\n\n### 冲突清单\n${r.findings.filter(f=>f.category==='规则冲突').map(f=>`- ${f.title}｜${f.evidence}`).join('\n')||'- 未命中'}\n\n### 缺失项清单\n${r.findings.filter(f=>f.category==='规则缺失').map(f=>`- ${f.title}｜${f.reason}`).join('\n')||'- 未命中'}\n\n### 重复/臃肿清单\n${r.findings.filter(f=>f.category==='重复臃肿').map(f=>`- ${f.title}｜${f.evidence}`).join('\n')||'- 未命中'}\n\n### 项目隔离风险\n${r.findings.filter(f=>f.category==='项目污染'||f.title.includes('隔离')).map(f=>`- ${f.title}｜${f.evidence}`).join('\n')||'- 未命中'}\n\n### 写文能力专项\n- ${r.matrix[0][0]} ${r.matrix[0][1]}/10｜${r.matrix[0][2]}\n- ${r.matrix[1][0]} ${r.matrix[1][1]}/10｜${r.matrix[1][2]}\n- ${r.matrix[3][0]} ${r.matrix[3][1]}/10｜${r.matrix[3][2]}\n\n### 操作成本专项\n${r.findings.filter(f=>f.category==='操作成本').map(f=>`- ${f.title}｜${f.reason}`).join('\n')||'- 未命中明显操作成本风险'}\n\n### 可维护性专项\n- ${r.matrix[16][0]} ${r.matrix[16][1]}/10｜${r.matrix[16][2]}\n- ${r.matrix[17][0]} ${r.matrix[17][1]}/10｜${r.matrix[17][2]}\n- ${r.matrix[19][0]} ${r.matrix[19][1]}/10｜${r.matrix[19][2]}\n\n### 人工复核清单\n${r.findings.filter(f=>f.confidence==='低'||f.category==='需人工复核').map(f=>`- ${f.title}｜${f.reason}`).join('\n')||'- 暂无低置信度复核项'}\n\n### 20项能力矩阵\n${r.matrix.map(x=>`- ${x[0]} ${x[1]}/10｜${x[2]}｜锚点：${x[5]}`).join('\n')}`;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([lite?liteMd:full],{type:'text/markdown'}));a.download=lite?'motherlib_lite_report.md':'motherlib_full_report.md';a.click();
}
runScan.onclick=scan;
exportLite.onclick=()=>exportReport(true);
exportFull.onclick=()=>exportReport(false);
initTheme();renderTabs();paint();
