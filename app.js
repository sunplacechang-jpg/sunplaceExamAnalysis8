"use strict";
const SUB=["國文","數學","英語","社會","自然"],G=["A++","A+","A","B++","B+","B","C"];
const PT={"A++":7,"A+":6,"A":5,"B++":4,"B+":3,"B":2,"C":1};
const SCHOOLS=[["武陵高中",33,32],["中壢高中",31,27],["中大壢中",31,28],["桃園高中",31,25],["內壢高中",29,23],["復旦高中(私)",27,24],["陽明高中",27,24],["平鎮高中",27,19],["永豐高中",25,20],["中壢高商(綜高)",25,17],["南崁高中",25,15],["大園高中",25,18],["壽山高中",23,17],["振聲高中(私)",23,15],["楊梅高中",23,14],["觀音高中",23,11],["新屋高中",19,0],["大溪高中",19,0]];
const TIPS={國文:["先顧字詞、修辭與文意主旨，每天1篇短文","練跨文本與圖表閱讀，寫出每個選項錯在哪","加強文言文推論與長文限時作答"],
數學:["從計算、一元一次方程、比例、基本幾何圖形補起","整理函數、相似形、圓的錯題，每週重做一次","練多步驟素養題與非選擇題的完整說明"],
英語:["每天20個基本單字，聽力每天10分鐘","補文法句型，每天1到2篇閱讀與聽力","限時做長篇閱讀，整理易混淆用法"],
社會:["用時間軸和地圖整理課本主幹","史地公跨科比較，多做圖表題","練資料判讀題，訂正時寫下推論依據"],
自然:["先掌握定義、單位、基本實驗","理化計算與實驗變因分類練習","練情境題與多變因圖表判讀"]};
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let S={cls:"",exams:[[],[]],schools:SCHOOLS.map(a=>[...a]),bump:0};
try{const s=JSON.parse(localStorage.getItem("tl1"));if(s&&s.exams)S=s}catch(e){}
function save(){try{localStorage.setItem("tl1",JSON.stringify(S))}catch(e){say("這個瀏覽器無法保存資料，請用「備份」下載。")}}
function say(t){$("#msg").textContent=t}
let tab=0,ex=0,cur=0,busy=false,pending=null,progress=null,code="";
const BACKEND=String((window.APP_CONFIG||{}).BACKEND_URL||"").trim();
let useCloud=false;

function clean(r){const o={no:String(r.no??"").trim().slice(0,6),name:String(r.name??"").trim().slice(0,20),g:[],w:null};
 for(let i=0;i<5;i++){let v=String((r.g||[])[i]??"").toUpperCase().replace(/\s/g,"").replace(/＋/g,"+");o.g.push(G.includes(v)?v:"")}
 const w=Number(r.w);if(r.w!==null&&r.w!==""&&r.w!==undefined&&Number.isInteger(w)&&w>=0&&w<=6)o.w=w;return o}
function score(r){if(!r||r.g.some(x=>!x))return null;
 const base=r.g.reduce((a,x)=>a+(x[0]=="A"?6:x[0]=="B"?4:2),0),pts=r.g.reduce((a,x)=>a+PT[x],0);
 const w=r.w==null?4:r.w,ws=w>=4?3:w>=2?2:w>=1?1:0;
 const n={A:0,B:0,C:0};r.g.forEach(x=>n[x[0]]++);
 return{total:base+ws,pts,label:(n.A?n.A+"A":"")+(n.B?n.B+"B":"")+(n.C?n.C+"C":""),assumed:r.w==null}}
function place(sc){const out={衝:[],穩:[],保:[]};
 for(const [name,t,p0] of S.schools){const p=p0?p0+Number(S.bump):0,d=sc.total-t,e=sc.pts-p;let k=null;
  if(d>0)k=(d>=2)?"保":(e>=0?"保":"穩");
  else if(d==0)k=e>=2?"保":e>=0?"穩":e>=-2?"衝":null;
  else if(d>=-2)k="衝";
  if(k)out[k].push({name,t,p})}
 const hi=(a,b)=>b.t-a.t||b.p-a.p,lo=(a,b)=>a.t-b.t||a.p-b.p;
 out.衝.sort(lo);out.穩.sort(hi);out.保.sort(hi);return out}
function wishes(pl){const first=[pl.衝[0]&&["衝",pl.衝[0]],pl.穩[0]&&["穩",pl.穩[0]],pl.保[0]&&["保",pl.保[0]]].filter(Boolean);
 const used=new Set(first.map(x=>x[1].name));
 const rest=[...pl.穩.map(s=>["穩",s]),...pl.保.map(s=>["保",s])].filter(x=>!used.has(x[1].name));
 return[...first,...rest].slice(0,6)}
function advice(r){const list=r.g.map((v,i)=>{let pri,why;
  if(v=="C"){pri=1;why="先升到B，積分可加2分"}
  else if(v=="B++"){pri=2;why="差一步到A，積分可加2分"}
  else if(v=="B+"){pri=3;why="先穩住B++，再挑戰A"}
  else if(v=="B"){pri=4;why="補基本概念，往B+、B++推進"}
  else if(v=="A"){pri=5;why="爭取A+，增加積點"}
  else if(v=="A+"){pri=6;why="爭取A++，增加積點"}
  else{pri=9;why="維持手感"}
  return{s:SUB[i],v,pri,why,tip:TIPS[SUB[i]][v=="C"?0:v[0]=="B"?1:2]}}).filter(x=>x.pri<9).sort((a,b)=>a.pri-b.pri).slice(0,3);
 if(r.w!=null&&r.w<4)list.unshift({s:"寫作",v:r.w+"級",why:"達4級分即可拿滿3分",tip:"每週寫1篇，先求切題、分段清楚、有具體事例"});
 return list}
const key=r=>r.no?"n"+Number(r.no):"m"+r.name;
function students(){const m=new Map();S.exams.forEach((e,i)=>e.forEach(r=>{const k=key(r);if(!m.has(k))m.set(k,{no:r.no,name:r.name,r:[null,null]});const s=m.get(k);s.r[i]=r;s.name=s.name||r.name}));
 return[...m.values()].sort((a,b)=>(Number(a.no)||999)-(Number(b.no)||999))}
function compare(st){const[a,b]=st.r;if(!a||!b)return null;
 if(a.name&&b.name&&a.name!==b.name)return{mismatch:true,lines:["兩次的姓名不同（"+a.name+"／"+b.name+"），請先核對座號。"]};
 const up=[],down=[];SUB.forEach((s,i)=>{const x=a.g[i],y=b.g[i];if(!x||!y)return;const d=PT[y]-PT[x];if(d>0)up.push(s+" "+x+"→"+y);if(d<0)down.push(s+" "+x+"→"+y)});
 if(a.w!=null&&b.w!=null&&a.w!=b.w)(b.w>a.w?up:down).push("寫作 "+a.w+"→"+b.w+"級");
 const A=score(a),B=score(b),lines=[];let dt=null,dp=null;
 if(A&&B){dt=B.total-A.total;dp=B.pts-A.pts;const f=n=>(n>0?"+":"")+n;lines.push("積分 "+A.total+"→"+B.total+"（"+f(dt)+"），積點 "+A.pts+"→"+B.pts+"（"+f(dp)+"）")}
 if(up.length)lines.push("進步："+up.join("、"));if(down.length)lines.push("待找回："+down.join("、"));
 let msg;
 if(dt==null)msg="資料補齊後就能完整比較。你願意再考一次、看見自己的位置，就是往前的一步。";
 else if(dt>0||(dt==0&&dp>0))msg="你的努力看得到成果！"+(up.length?"特別是"+up[0].split(" ")[0]+"。":"")+"把這次有效的讀法記下來，繼續用。";
 else if(dt==0&&dp==0)msg=up.length?"總成績持平，但有科目往上了。下一步把退步那科補回來，總分就會動。":"成績穩住了。挑一個最有機會升級的科目，每天多練20分鐘。";
 else msg="一次模考的起伏不代表你的實力上限。"+(up.length?up[0].split(" ")[0]+"有進步，這點值得肯定。":"")+"先找出失分最多的單元，一次補一個。";
 lines.push(msg);return{lines,dt,dp}}
function latest(st){return st.r[1]||st.r[0]}

/* ---------- 畫面 ---------- */
const TABS=["1 上傳","2 核對","3 個人分析","4 全班與下載","門檻設定"];
function render(){$("#nav").innerHTML=TABS.map((t,i)=>`<button data-tab="${i}" aria-selected="${i==tab}">${t}</button>`).join("");
 $("#view").innerHTML=[vUpload,vCheck,vOne,vClass,vSet][tab]();paintProgress()}
const examPick=()=>`<div class="row">${[0,1].map(i=>`<button data-ex="${i}" class="${ex==i?"pri":""}">第${i+1}次模考（${S.exams[i].length}人）</button>`).join("")}</div>`;
function vUpload(){const dis=busy?"disabled":"";return`<section><h2>班級與考次</h2><p><input id="cls" placeholder="班級，例如 903" value="${esc(S.cls)}"></p>${examPick()}</section>
<section><h2>拍照或上傳檔案</h2><p>辨識結果會先到「2 核對」，確認後才加入<b>第${ex+1}次</b>模考。</p>
<div class="row"><label class="btn pri">拍照<input type="file" class="up-file" accept="image/*" capture="environment" hidden ${dis}></label>
<label class="btn pri">上傳照片／圖片<input type="file" class="up-file" accept="image/*" multiple hidden ${dis}></label>
<label class="btn">上傳 PDF／Excel／CSV<input type="file" class="up-file" accept=".pdf,.xlsx,.xls,.csv,.txt" multiple hidden ${dis}></label>
<button data-act="template">下載 CSV 範本</button></div>
${BACKEND?`<p><label><input type="checkbox" id="cloud" ${useCloud?"checked":""}> 照片改用雲端 AI 辨識（照片會傳到您設定的後端與 AI 服務商）</label></p>${useCloud?`<p><input type="password" id="code" placeholder="存取碼" value="${esc(code)}"></p>`:""}`:""}
<p class="mute">照片與掃描 PDF 在這台裝置上辨識，不會上傳。第一次使用需連網下載辨識模型，請稍候。正面、平整、光線均勻、全班總表的效果最好。</p></section>
<section><h2>或貼上文字</h2><p class="mute">每行一人：座號,姓名,國,數,英,社,自,寫作級分</p><textarea id="paste" placeholder="1,王小明,A,B++,B+,A+,B,4"></textarea><button data-act="paste" ${dis}>送到核對</button></section>
<section><div class="row"><button data-act="demo">載入示範資料</button><button data-act="backup">下載備份</button><label class="btn">還原備份<input type="file" id="restore" accept=".json" hidden></label><button data-act="clear">清除全部</button></div></section>`}
function editTable(rows,src){const sel=(v,i,j,low)=>`<select data-src="${src}" data-row="${i}" data-g="${j}" class="${!v||low?"low":""}" aria-label="${SUB[j]}"><option value="">？</option>${G.map(x=>`<option ${x==v?"selected":""}>${x}</option>`).join("")}</select>`;
 return rows.map((r,i)=>`<div class="stu">${r.img?`<div class="scroll"><img class="strip" src="${r.img}" alt="原始成績列"></div>`:""}
<div class="grid"><label>座號<input inputmode="numeric" data-src="${src}" data-row="${i}" data-f="no" value="${esc(r.no)}" class="${r.low&&r.low.no?"low":""}"></label><label class="wide">姓名<input data-src="${src}" data-row="${i}" data-f="name" value="${esc(r.name)}" class="${r.low&&r.low.name?"low":""}"></label>
${r.g.map((v,j)=>`<label>${SUB[j]}${sel(v,i,j,r.low&&r.low.g&&r.low.g[j])}</label>`).join("")}<label>寫作<select data-src="${src}" data-row="${i}" data-f="w" class="${r.low&&r.low.w?"low":""}"><option value="">—</option>${[0,1,2,3,4,5,6].map(n=>`<option ${r.w===n?"selected":""}>${n}</option>`).join("")}</select></label></div>
<button data-src="${src}" data-del="${i}">刪除這筆</button></div>`).join("")}
function vCheck(){const pend=pending?`<section class="pend"><h2>待確認：第${pending.exam+1}次模考（${pending.rows.length}筆）</h2><p class="mute">請對照原始成績單。黃色欄位代表看不清楚或把握度低，其他欄位也請檢查。尚未按確認前不會加入。</p>
${editTable(pending.rows,"p")}<p><button data-act="addp">新增一筆</button></p>
${pending.shots.map((u,i)=>`<details><summary>查看原始頁面 ${i+1}</summary><img src="${u}" alt="原始頁面 ${i+1}"></details>`).join("")}
<div class="row"><button class="pri" data-act="confirm">確認無誤，加入第${pending.exam+1}次</button><button data-act="discard">放棄這批</button></div></section>`:"";
 return pend+`<section><h2>已確認的成績</h2>${examPick()}${editTable(S.exams[ex],"s")||'<p class="mute">這次模考還沒有資料。</p>'}<p><button data-act="add">新增一位</button></p>${dupes()}</section>`}
function dupes(){const s=S.exams[ex].map(key),d=S.exams[ex].filter((r,i)=>s.indexOf(s[i])!=i);return d.length?`<p class="warn">座號重複：${esc(d.map(r=>r.no||r.name||"（空白）").join("、"))}，分析時只會取最後一筆。</p>`:""}
function empty(){return`<section><p>還沒有資料。先到「1 上傳」拍照、貼上，或載入示範資料。</p></section>`}
function vOne(){const L=students();if(!L.length)return empty();cur=Math.min(cur,L.length-1);const st=L[cur],r=latest(st),sc=score(r),c=compare(st);
 let body="";
 if(!sc)body=`<p class="warn">五科等級不完整，請到「2 核對」補齊。</p>`;
 else{const pl=place(sc),w=wishes(pl),ad=advice(r);
  body=`<p><b style="font-size:24px">${sc.label}</b>　積分 <b>${sc.total}</b>/33　積點 <b>${sc.pts}</b>/35</p>${sc.assumed?`<p class="mute">沒有寫作成績，暫以4級分估算。</p>`:""}
<h3>志願建議（依序填寫）</h3>${w.length?`<ol>${w.map(([k,s])=>`<li><span class="tag">${k}</span> ${esc(s.name)} <span class="mute">參考 ${s.t}分${s.p?" "+s.p+"點":""}</span></li>`).join("")}</ol>`:`<p>目前成績低於清單中的普高門檻。建議和導師討論技術型高中、五專或優先免試。</p>`}
<p class="mute">前3志願同得15分，建議衝、穩、保各一。想讀技高或五專，請依興趣加入科別。</p>
<h3>會考加強方向</h3><ul>${ad.map(a=>`<li><b>${a.s}（${a.v}）</b>${a.why}。${a.tip}。</li>`).join("")||"<li>各科已達頂標，維持限時練習與作息。</li>"}</ul>`}
 return`<section><div class="row"><select id="who" aria-label="學生">${L.map((s,i)=>`<option value="${i}" ${i==cur?"selected":""}>${esc(s.no)} ${esc(s.name)}</option>`).join("")}</select><button data-act="prev">上一位</button><button data-act="next">下一位</button></div>
<p class="mute">依第${st.r[1]?2:1}次模考分析</p>${body}
<h3>兩次比較與鼓勵</h3>${c?c.lines.map(l=>`<p>${esc(l)}</p>`).join(""):`<p class="mute">兩次模考都有資料才能比較。</p>`}
<p><button class="pri" data-act="pdf1" >下載這位的 PDF</button></p></section>`}
function vClass(){const L=students();if(!L.length)return empty();
 const rows=L.map(s=>{const sc=score(latest(s)),c=compare(s),w=sc?wishes(place(sc)):[],t=w.find(x=>x[0]=="穩")||w.find(x=>x[0]=="保")||w[0];
  const d=c&&c.dt!=null?(c.dt||c.dp):null;
  return`<tr><td>${esc(s.no)}</td><td>${esc(s.name)}</td><td>${sc?sc.label:"資料不全"}</td><td>${sc?sc.total:"—"}</td><td>${sc?sc.pts:"—"}</td><td>${d==null?"—":`<span class="${d>0?"up":d<0?"down":""}">${d>0?"▲ 進步":d<0?"▼ 退步":"持平"}</span>`}</td><td>${t?esc(t[1].name):"—"}</td></tr>`}).join("");
 const need=SUB.map((s,i)=>[s,L.filter(x=>{const r=latest(x);return r.g[i]&&r.g[i][0]!="A"}).length,L.filter(x=>latest(x).g[i]=="C").length]).sort((a,b)=>b[1]-a[1]);
 return`<section><h2>${esc(S.cls)} 全班總覽（${L.length}人）</h2><div class="scroll"><table><tr><th>座號</th><th>姓名</th><th>成績</th><th>積分</th><th>積點</th><th>兩次變化</th><th>落點</th></tr>${rows}</table></div>
<h3>全班加強順序</h3><ul>${need.map(n=>`<li>${n[0]}：${n[1]}人未達A，其中${n[2]}人為C</li>`).join("")}</ul></section>
<section><h2>下載個人成績單</h2><div class="row"><button class="pri" data-act="zip">每人一個 PDF（zip）</button><button data-act="all">全班合併成一個 PDF</button></div><p class="mute">每份只含該生自己的資料。</p></section>`}
function vSet(){return`<section><h2>落點門檻</h2><p>這些是補教機構整理的115學年度參考值，<b>不是官方錄取標準</b>。請以輔導室資料修正。</p>
<p>116年考生人數預估增加，可提高積點門檻做保守估計：<select id="bump">${[0,1,2,3].map(n=>`<option value="${n}" ${S.bump==n?"selected":""}>+${n}點</option>`).join("")}</select></p>
<div class="scroll"><table><tr><th>學校</th><th>積分</th><th>積點</th></tr>${S.schools.map((s,i)=>`<tr><td>${esc(s[0])}</td><td><input type="number" size="4" style="width:5em" data-sch="${i}" data-c="1" value="${s[1]}"></td><td><input type="number" style="width:5em" data-sch="${i}" data-c="2" value="${s[2]}"></td></tr>`).join("")}</table></div>
<p><button data-act="reset">還原預設值</button></p><h3>計算方式</h3><p class="mute">會考積分：每科A 6分、B 4分、C 2分，加寫作（4–6級3分、2–3級2分、1級1分），滿分33。積點：A++到C依序7到1，滿分35。假設適性輔導與多元學習表現都拿滿分；未滿分者實際落點會較低。模考難度與會考不同，結果僅供參考。</p></section>`}

/* ---------- PDF ---------- */
function page(st){const W=1240,H=1754,c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,W,H);
 const F=(n,b)=>x.font=(b?"700 ":"400 ")+n+'px "Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif';let y=100;
 const text=(t,n=26,b=false,col="#17241f",indent=0)=>{F(n,b);x.fillStyle=col;let line="";for(const ch of String(t)){if(x.measureText(line+ch).width>W-160-indent){x.fillText(line,80+indent,y);y+=n*1.5;line=ch}else line+=ch}x.fillText(line,80+indent,y);y+=n*1.5};
 const head=t=>{y+=14;x.fillStyle="#e4efea";x.fillRect(70,y-34,W-140,48);text(t,30,true,"#0e6b55");y+=6};
 text("桃連區模擬考個人分析單",44,true,"#0e6b55");
 text((S.cls?S.cls+"班　":"")+"座號 "+(st.no||"—")+"　"+(st.name||""),32,true);
 head("成績");const cols=[80,280,400,520,640,760,880,980,1080];
 const tr=(a,b)=>{F(25,b);x.fillStyle="#17241f";a.forEach((v,i)=>x.fillText(v,cols[i],y));y+=40};
 tr(["考次",...SUB,"寫作","積分","積點"],true);
 st.r.forEach((r,i)=>{if(!r)return;const s=score(r);tr(["第"+(i+1)+"次",...r.g.map(v=>v||"—"),r.w==null?"—":String(r.w),s?String(s.total):"—",s?String(s.pts):"—"])});
 const r=latest(st),sc=score(r);
 if(sc){const w=wishes(place(sc));head("落點與志願建議（"+sc.label+"）");
  if(sc.assumed)text("未提供寫作成績，以4級分估算。",22,false,"#5b6b64");
  if(!w.length)text("目前低於清單中的普高門檻，請和導師討論技高、五專或優先免試。");
  w.forEach(([k,s],i)=>text((i+1)+". 【"+k+"】"+s.name+"（參考 "+s.t+"分"+(s.p?" "+s.p+"點":"")+"）"));
  head("會考加強方向");const ad=advice(r);if(!ad.length)text("各科已達頂標，維持限時練習與作息。");
  ad.forEach(a=>{text(a.s+"（"+a.v+"）"+a.why,26,true);text(a.tip+"。",24,false,"#17241f",28)})}
 else{head("落點分析");text("五科等級不完整，暫不分析。")}
 const cm=compare(st);if(cm){head("兩次比較與鼓勵");cm.lines.forEach(l=>text(l,25))}
 y=H-90;text("落點為依參考門檻推估，非官方結果；假設非會考項目為滿分。請與導師、輔導老師討論後填志願。",20,false,"#5b6b64");
 return c}
async function makePdf(list){await document.fonts.ready;const doc=new jspdf.jsPDF({unit:"mm",format:"a4"});
 for(let i=0;i<list.length;i++){if(i)doc.addPage();doc.addImage(page(list[i]).toDataURL("image/jpeg",.9),"JPEG",0,0,210,297);say("製作中 "+(i+1)+"/"+list.length);await new Promise(r=>setTimeout(r))}
 return doc.output("blob")}
const safe=s=>String(s).replace(/[^\p{L}\p{N} _.-]/gu,"");
const fname=s=>safe((S.cls?S.cls+"-":"")+String(s.no||"").padStart(2,"0")+"-"+(s.name||"學生"))+".pdf";
function offer(filename,data){const blob=data instanceof Blob?data:new Blob([data],{type:"text/plain;charset=utf-8"});
 const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);say("已下載 "+filename)}
async function download(kind){if(busy)return;busy=true;try{const L=students();
  if(kind=="pdf1"){const s=L[cur];offer(fname(s),await makePdf([s]))}
  else if(kind=="all")offer(safe(S.cls||"全班")+"-個人分析單.pdf",await makePdf(L));
  else{const z=new JSZip(),used=new Set();for(let i=0;i<L.length;i++){let n=fname(L[i]);if(used.has(n))n=i+"-"+n;used.add(n);z.file(n,await makePdf([L[i]]));say("製作中 "+(i+1)+"/"+L.length)}
   offer(safe(S.cls||"全班")+"-個人成績單.zip",await z.generateAsync({type:"blob"}))}
 }catch(e){say("無法製作 PDF，請重新整理後再試。")}busy=false}

/* ---------- 檔案 ---------- */
const norm=v=>String(v??"").toUpperCase().replace(/\s/g,"").replace(/＋/g,"+").replace(/Ａ/g,"A").replace(/Ｂ/g,"B").replace(/Ｃ/g,"C");
function parseRows(rows){rows=rows.map(r=>Array.from(r,v=>String(v??"").trim()));
 const h=rows.findIndex(r=>r.some(c=>c.includes("姓名"))&&r.some(c=>c.includes("國")));
 let cols,body;
 if(h<0){cols=[0,1,2,3,4,5,6,7];body=rows}
 else{const head=rows[h].map(c=>c.replace(/\s/g,""));body=rows.slice(h+1);
  const pick=(re,ok)=>{const c=head.map((t,i)=>re.test(t)?i:-1).filter(i=>i>=0);const n=i=>body.filter(r=>ok(r[i]??"")).length;return c.sort((a,b)=>n(b)-n(a))[0]??-1};
  const isG=v=>G.includes(norm(v));
  cols=[pick(/座號|^號$|號碼/,v=>v!==""),pick(/姓名/,v=>v!==""),...[/國/,/數/,/英/,/社/,/自/].map(re=>pick(re,isG)),pick(/寫|作文/,v=>/^[0-6]/.test(v))]}
 return body.map(r=>{const c=i=>i<0?"":r[cols[i]]??"";const w=String(c(7)).match(/^([0-6])(級|級分)?$/);
  return{no:c(0),name:c(1),g:[2,3,4,5,6].map(i=>norm(c(i))),w:w?+w[1]:null}}).filter(o=>(o.no||o.name)&&o.g.some(v=>G.includes(v)))}
function merge(i,list){for(const raw of list){const r=clean(raw);if(!r.no&&!r.name)continue;const k=key(r),at=S.exams[i].findIndex(o=>key(o)==k);
  if(at<0)S.exams[i].push(r);else{const o=S.exams[i][at];S.exams[i][at]={no:r.no||o.no,name:r.name||o.name,g:r.g.map((v,j)=>v||o.g[j]),w:r.w??o.w}}}
 S.exams[i].sort((a,b)=>(Number(a.no)||999)-(Number(b.no)||999));save()}
async function sheetRows(f){const buf=await f.arrayBuffer();let wb;
 if(/\.(csv|txt)$/i.test(f.name)){let t;try{t=new TextDecoder("utf-8",{fatal:true}).decode(buf)}catch(e){t=new TextDecoder("big5").decode(buf)}
  wb=XLSX.read(t,{type:"string",raw:true})}
 else wb=XLSX.read(buf,{type:"array"});
 return wb.SheetNames.flatMap(n=>parseRows(XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:false,defval:""})))}
function toPending(exam,rows,shots){if(!pending||pending.exam!==exam)pending={exam,rows:[],shots:[]};
 for(const raw of rows){const r=clean(raw);r.img=raw.img||"";r.low=raw.low||null;pending.rows.push(r)}
 pending.shots.push(...(shots||[]))}
function paintProgress(){const el=$("#prog");el.hidden=!progress;if(!progress)return;el.querySelector("span").textContent=progress.text;el.querySelector("progress").value=progress.value}
function setProgress(text,value){progress={text,value};paintProgress()}
async function cloudRead(canvas){const res=await fetch(BACKEND,{method:"POST",headers:{"content-type":"application/json","x-access-code":code},body:JSON.stringify({image:canvas.toDataURL("image/jpeg",.9).split(",")[1]})});
 if(!res.ok)throw new Error(res.status==401?"存取碼錯誤":res.status==429?"雲端用量已達上限":"雲端辨識失敗（"+res.status+"）");
 const data=await res.json();if(!Array.isArray(data.students))throw new Error("雲端回傳格式錯誤");return data.students}
async function upload(files){if(busy||!files.length)return;
 if(pending&&pending.exam!==ex){say("第"+(pending.exam+1)+"次還有待確認資料，請先到「2 核對」確認或放棄。");return}
 busy=true;const target=ex,notes=[];let added=0;say("");setProgress("讀取檔案…",0);render();
 for(let i=0;i<files.length;i++){const f=files[i],label="("+(i+1)+"/"+files.length+") ";
  const report=(t,v)=>setProgress(label+t,(i+(v||0))/files.length);
  try{
   if(/\.(xlsx|xls|csv|txt)$/i.test(f.name)){const L=await sheetRows(f);if(!L.length)throw new Error("找不到成績欄位");toPending(target,L);added+=L.length;continue}
   const isPdf=/\.pdf$/i.test(f.name)||f.type=="application/pdf";
   if(!isPdf&&!(f.type.startsWith("image/")||/\.(jpe?g|png|webp|gif|heic|heif|bmp)$/i.test(f.name)))throw new Error("格式不支援");
   const pages=isPdf?await OCR.openPdf(f):[{canvas:await OCR.loadImage(f)}];
   if(pages.cut)notes.push(f.name+" 只讀前20頁");
   for(let p=0;p<pages.length;p++){const pg=pages[p],rep=(t,v)=>report("第"+(p+1)+"/"+pages.length+"頁："+t,(p+(v||0))/pages.length);
    let rows=pg.words?OCR.fromWords(pg.words):[];
    const canvas=pg.canvas||await pg.render();
    if(!rows.length){if(useCloud){rep("雲端辨識中…",.3);rows=await cloudRead(canvas)}else rows=await OCR.recognize(canvas,rep)}
    const shot=OCR.thumb(canvas);
    if(!rows.length)notes.push(f.name+" 第"+(p+1)+"頁找不到成績，請看原圖手動新增");
    toPending(target,rows,[shot]);added+=rows.length}
  }catch(e){const m=String(e&&e.message||e);notes.push(f.name+"："+(/decode/i.test(m)||e.name=="EncodingError"?"瀏覽器無法開啟這張圖，HEIC 請改存成 JPG":/fetch|network|load/i.test(m)?"無法下載辨識元件，請檢查網路":m))}}
 busy=false;progress=null;if(pending)tab=1;say((added?"讀到 "+added+" 筆，請核對後按確認。":"")+notes.join("；"));render()}

let armed=false;
document.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset;
 if(d.tab!=null){tab=+d.tab;say("")}
 else if(d.ex!=null)ex=+d.ex;
 else if(d.del!=null){if(d.src=="p")pending.rows.splice(+d.del,1);else{S.exams[ex].splice(+d.del,1);save()}}
 else if(d.act=="addp")pending.rows.push(clean({}));
 else if(d.act=="discard"){pending=null;say("已放棄這批資料。")}
 else if(d.act=="confirm"){const ok=pending.rows.filter(r=>r.no||r.name);if(ok.length!=pending.rows.length){say("每一筆都需要座號或姓名。");return}
  merge(pending.exam,ok);ex=pending.exam;say("已加入第"+(ex+1)+"次，共 "+ok.length+" 筆。");pending=null;tab=2}
 else if(d.act=="add"){S.exams[ex].push(clean({}));save()}
 else if(d.act=="paste"){const L=$("#paste").value.split("\n").map(l=>l.split(/[,，\t]/).map(t=>t.trim())).filter(p=>p.length>=7).map(p=>({no:p[0],name:p[1],g:p.slice(2,7),w:p[7]??null}));
  if(!L.length){say("格式不符，每行需要座號、姓名與五科。");return}if(pending&&pending.exam!==ex){say("請先確認或放棄待核對的資料。");return}toPending(ex,L);tab=1;say("請核對後按確認。")}
 else if(d.act=="template"){offer("模考成績範本.csv","\ufeff座號,姓名,國文,數學,英語,社會,自然,寫作\n1,範例學生,A,B++,B+,A+,B,4\n");return}
 else if(d.act=="demo"){if(students().length){say("已有資料。要看示範請先備份並清除。");return}S.cls="示範";
  S.exams[0]=[["1","示範甲","A","B++","A","B++","A",4],["2","示範乙","B+","C","B","B+","B",3],["3","示範丙","A+","A++","A","A","A+",5]].map(a=>clean({no:a[0],name:a[1],g:a.slice(2,7),w:a[7]}));
  S.exams[1]=[["1","示範甲","A","A","A+","B++","A",5],["2","示範乙","B++","B","B","B+","B",4],["3","示範丙","A++","A++","A","A+","A",5]].map(a=>clean({no:a[0],name:a[1],g:a.slice(2,7),w:a[7]}));save();tab=2;say("這是虛構的示範資料。")}
 else if(d.act=="clear"){if(!armed){armed=true;say("再按一次「清除全部」即刪除，無法復原。");setTimeout(()=>armed=false,5000);return}armed=false;S.exams=[[],[]];S.cls="";save();say("已清除。")}
 else if(d.act=="backup"){offer("模考備份.json",JSON.stringify(S));return}
 else if(d.act=="reset"){S.schools=SCHOOLS.map(a=>[...a]);S.bump=0;save()}
 else if(d.act=="prev")cur=Math.max(0,cur-1);
 else if(d.act=="next")cur=Math.min(students().length-1,cur+1);
 else if(["pdf1","zip","all"].includes(d.act)){download(d.act);return}
 render()});
document.addEventListener("change",e=>{const t=e.target,d=t.dataset;
 if(t.classList.contains("up-file")){upload([...t.files]);return}
 if(t.id=="restore"){const f=t.files[0];if(f)f.text().then(x=>{const s=JSON.parse(x);S={cls:String(s.cls||""),bump:Number(s.bump)||0,exams:[0,1].map(i=>s.exams[i].map(clean)),schools:s.schools.map(a=>[String(a[0]),Number(a[1]),Number(a[2])])};save();say("已還原。");render()}).catch(()=>say("備份檔無法讀取。"));return}
 if(t.id=="cloud"){useCloud=t.checked;render();return}
 if(t.id=="code"){code=t.value;return}
 if(t.id=="cls"){S.cls=t.value.slice(0,20);save()}
 else if(t.id=="who"){cur=+t.value;render()}
 else if(t.id=="bump"){S.bump=+t.value;save()}
 else if(d.sch!=null){S.schools[d.sch][d.c]=Number(t.value)||0;save()}
 else if(d.row!=null){const r=d.src=="p"?pending.rows[d.row]:S.exams[ex][d.row];t.classList.remove("low");if(d.g!=null)r.g[d.g]=t.value;else if(d.f=="w")r.w=t.value===""?null:+t.value;else r[d.f]=t.value.trim();if(d.src!="p")save()}});
render();
window.addEventListener("beforeunload",e=>{if(pending||busy){e.preventDefault();e.returnValue=""}});
