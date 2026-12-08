import { FONTS, BRAND } from './config.js';
import { render } from './render.js';
import { rr } from './lib/draw.js';
import { AUDIO, envAt, kickAt } from './audio.js';

export function timeline(duration = 2071 / 30) {
  const demoStart=35, demoEnd=demoStart+duration;
  const segments=[
    {id:'intro',start:0,end:30,label:'场景片头'},
    {id:'bridge',start:30,end:35,label:'从示例到个性化'},
    {id:'demo',start:demoStart,end:demoEnd,label:'三个 Demo 实录'},
    {id:'method',start:demoEnd,end:demoEnd+8,label:'TA + Skill + 个性化输入'},
    {id:'travel',start:demoEnd+8,end:demoEnd+18,label:'旅行规划 Skill'},
    {id:'learning',start:demoEnd+18,end:demoEnd+28,label:'错题讲练 Skill'},
    {id:'photo',start:demoEnd+28,end:demoEnd+38,label:'照片修复技能广场'},
    {id:'principles',start:demoEnd+38,end:demoEnd+46,label:'灵活性与真实性'},
    {id:'ending',start:demoEnd+46,end:demoEnd+56,label:'致谢与归属'},
  ];
  return {segments,demoStart,demoEnd,demoDuration:duration,ending:demoEnd+46,duration:demoEnd+56};
}
export const formatTime=n=>`${String(Math.floor(n/60)).padStart(2,'0')}:${String(Math.floor(n%60)).padStart(2,'0')}`;
function text(c,str,x,y,size=30,color='#eef6fa',align='left',weight=400){
  c.font=`${weight} ${size}px ${FONTS.sans}`;c.fillStyle=color;c.textAlign=align;c.textBaseline='alphabetic';c.fillText(str,x,y);
}
function box(c,x,y,w,h,color='#0f1c27',stroke='#28414c',r=18){c.fillStyle=color;rr(c,x,y,w,h,r);c.fill();c.strokeStyle=stroke;c.lineWidth=1;c.stroke();}
function background(c){
  c.fillStyle='#060c14';c.fillRect(0,0,1920,1080);
  const g=c.createRadialGradient(1600,60,0,1600,60,1000);g.addColorStop(0,'#11352f');g.addColorStop(1,'rgba(6,12,20,0)');c.fillStyle=g;c.fillRect(0,0,1920,1080);
  c.strokeStyle='#1f3541';c.lineWidth=1;c.beginPath();c.moveTo(70,211);c.lineTo(1850,211);c.stroke();
}
function header(c,title,sub,kicker='TA / 个性化使用'){
  background(c);text(c,kicker,70,64,23,BRAND.gold);text(c,title,70,131,45,'#f2f9f8', 'left',500);text(c,sub,70,181,27,'#aac0ce');
}
function eyebrow(c,str,x,y,color=BRAND.mint){text(c,str,x,y,24,color,'left',500);}
function wrap(c,str,x,y,width,size=28,color='#d3e3ed',lineHeight=44){
  c.font=`400 ${size}px ${FONTS.sans}`;let line='',row=0;
  for(const ch of str){if(c.measureText(line+ch).width>width){text(c,line,x,y+row*lineHeight,size,color);line=ch;row++;}else line+=ch;}
  if(line)text(c,line,x,y+row*lineHeight,size,color);return y+(row+1)*lineHeight;
}
function chip(c,str,x,y,w,color=BRAND.mint){box(c,x,y,w,48,'#112923','#346358',24);text(c,str,x+20,y+33,24,color);}
function card(c,x,y,w,h,index,title,lines,accent=BRAND.mint){
  box(c,x,y,w,h);text(c,index,x+32,y+48,23,accent);text(c,title,x+32,y+111,39,'#f0f8f7','left',500);
  let yy=y+175;for(const line of lines)yy=wrap(c,line,x+32,yy,w-64,28,'#b8ccd8',43)+10;
}
export function contain(c,source,x,y,w,h,crop=null){
  const sw=source.videoWidth||source.naturalWidth,sh=source.videoHeight||source.naturalHeight;if(!sw||!sh)return;
  const [sx,sy,cw,ch]=crop||[0,0,sw,sh],s=Math.min(w/cw,h/ch),dw=cw*s,dh=ch*s;
  c.drawImage(source,sx,sy,cw,ch,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
}
function screenshot(c,img,x,y,w,h,crop=null){
  box(c,x-1,y-1,w+2,h+2,'#e9edf0','#466068',14);c.save();rr(c,x,y,w,h,13);c.clip();contain(c,img,x,y,w,h,crop);c.restore();
}
function recordCaption(local){
  if(local<2.4)return ['统一入口，选择身边的需求','三个场景 Demo · 用户提供的实际操作录屏'];
  if(local<11.3)return ['短途旅行：选择路线，调整同行条件','Demo 使用示例路线与参考数据，便于厅店快速体验'];
  if(local<22.5)return ['查看行程与费用说明，带走旅行手记','真实出行可交给 TA + Skill 按日期、预算与偏好重新规划'];
  if(local<29)return ['试卷体检：从样卷进入学习辅导','用匿名示例呈现答题情况与知识点分布'];
  if(local<39.5)return ['定位薄弱点，再进入针对性练习','在 TA 中输入真实题目与学习情况，可继续讲练与调整'];
  if(local<48.5)return ['老照片修复：查看样例的修复过程','这里演示结果形态；个性化处理需要用户自己的照片'];
  if(local<58)return ['对照修复效果，选择更合适的呈现','照片损伤与修复偏好不同，实际结果也会不同'];
  if(local<66.6)return ['从 Demo 体验，走向 TA 中的个性化任务','复用 Skill 流程，替换为自己的需求与材料'];
  return ['三个入口，一条通向真实使用的路径','接下来：如何封装 Skill，并用个性化输入复现结果形态'];
}
function drawMethod(c){
  header(c,'TA + Skill + 个性化输入','把 Demo 的结果形态，变成可以按需生成的任务流程');
  card(c,70,305,530,450,'01 / 示例','先让能力看得见',['TA 可生成示例数据，放入 Demo 展示结果形态。','预置样例便于快速体验。']);
  card(c,695,305,530,450,'02 / 封装','再把流程封装为 Skill',['约定输入、步骤与交付格式。','保留核实与修改环节。'],BRAND.gold);
  card(c,1320,305,530,450,'03 / 按需生成','换成用户自己的输入',['TA 调用相应 Skill，依据需求生成相近形式的结果。','内容随个人条件变化。'],BRAND.violet);
  for(const x of [636,1261])text(c,'→',x,545,42,'#70988f','center');
  box(c,70,835,1780,145,'#0d2622','#33675b');text(c,'复用的是任务流程；个性化的是输入、内容与结果。',960,920,39,'#c8f3e8','center');
}
function drawTravel(c,img){
  header(c,'旅行规划：从示例路线，到你的出行条件','截图展示已封装的 Skill 说明与核实规则');
  screenshot(c,img,70,250,1060,740);
  eyebrow(c,'TA + 旅行规划 Skill',1200,298);
  text(c,'输入你的条件',1200,365,39,'#f1f8f7','left',500);
  wrap(c,'出发地、日期、同行人、预算、交通与偏好。',1200,426,620,31,'#c4d7e3',48);
  text(c,'输入示例：苏州出发，周末两天；',1200,517,25,BRAND.mint);
  text(c,'带爸妈、少走路，按人均预算安排。',1200,554,25,BRAND.mint);
  eyebrow(c,'保留真实约束',1200,604,BRAND.gold);
  wrap(c,'先核实开放、预约与费用；信息不明时追问或标注待确认。',1200,661,620,30,'#c4d7e3',46);
  eyebrow(c,'交付可继续修改',1200,803);
  wrap(c,'复用旅行手记的结果形态，按个人需求生成与调整。',1200,859,620,30,'#c4d7e3',46);
  text(c,'示例路线与离线费用不等于当前事实，真实出行需重新核实。',960,1040,27,BRAND.gold,'center');
}
function drawLearning(c,img){
  header(c,'学习辅导：从样卷体验，到具体错题讲练','截图展示“错题讲练”Skill：聚焦一道题，围绕反馈继续练习');
  screenshot(c,img,70,250,1060,740);
  eyebrow(c,'TA + 错题讲练 Skill',1200,298,BRAND.violet);
  text(c,'把真实题目交给 TA',1200,365,39,'#f1f8f7','left',500);
  wrap(c,'补充年级、已学内容与理解情况；只收集影响当前任务的信息。',1200,426,620,30,'#c4d7e3',46);
  text(c,'输入示例：六年级百分数题，',1200,534,25,BRAND.violet);
  text(c,'孩子还不理解单位“1”，先讲思路。',1200,573,25,BRAND.violet);
  eyebrow(c,'讲清 → 练习 → 按反馈调整',1200,644,BRAND.gold);
  wrap(c,'用真实作答与反馈决定下一步，不把样例诊断当作长期能力评价。',1200,702,620,30,'#c4d7e3',46);
  chip(c,'相近的结果形态',1200,857,280,BRAND.violet);chip(c,'不同的学习内容',1500,857,300,BRAND.violet);
  text(c,'样卷展示诊断思路；错题讲练承接具体辅导任务，二者各有范围。',960,1040,27,BRAND.gold,'center');
}
function drawPhoto(c,img){
  header(c,'照片修复：在技能广场选择合适的能力','截图展示 TA 技能广场中的修复能力；可按任务需求选择与使用');
  screenshot(c,img,70,242,1780,620,[0,0,img.naturalWidth,Math.min(920,img.naturalHeight)]);
  const rows=[['输入','自己的老照片与修复偏好'],['选择','匹配损伤类型与目标效果的 Skill'],['核对','对照原片，保留符合预期的结果']];
  rows.forEach((r,i)=>{const x=70+i*605;box(c,x,893,570,115);text(c,r[0],x+24,937,23,BRAND.gold);text(c,r[1],x+24,982,28,'#d5e6ef');});
  text(c,'不同照片、不同 Skill 的结果会有差异；保留对照、选择与调整空间。',960,1052,25,BRAND.gold,'center');
}
function drawPrinciples(c){
  header(c,'基本复现结果形态，保留灵活性与真实性','Demo 帮助理解能力，TA + Skill 把能力用于你的具体任务');
  card(c,70,300,855,455,'FLEXIBLE / 灵活','内容跟着需求走',['旅行日期与预算、题目与学习进度、照片与修复偏好，都可以替换。','复用流程与呈现方式，让结果随用户条件变化。']);
  card(c,995,300,855,455,'GROUNDED / 真实','事实与结果要核对',['区分预置示例、参考信息与当前事实；必要时核实、追问或说明不确定。','保留原始材料、前后对照和可修改的交付。'],BRAND.gold);
  box(c,70,825,1780,158,'#0d2622','#33675b');text(c,'少一点重复解释，多一次贴近个人需求的体验。',960,922,41,'#d4f4ea','center');
}
export function createRenderer({media,video,getTimeline,seekVideo}){
  return async function frame(c,time,{scale=1,exact=false}={}){
    const tl=getTimeline(),s=tl.segments.find(s=>time>=s.start&&time<s.end)||tl.segments.at(-1);
    const fx={env:envAt,kick:kickAt};
    if(s.id==='intro'){render(c,time,{scale,fx});return;}
    if(s.id==='ending'){render(c,Math.min(35.999,30+(time-tl.ending)*6/10),{scale,fx,endingOnly:true});return;}
    c.setTransform(scale,0,0,scale,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';
    c.clearRect(0,0,1920,1080);
    if(s.id==='bridge'){
      header(c,'先看示例，再把需求交给 TA','DemoEarth · 面向厅店讲解与个性化体验');
      text(c,'示例让人看懂，Skill 让人用起来。',960,396,61,'#f0f9f6','center',500);
      card(c,120,505,780,330,'DEMO / 快速体验','用示例看结果',['预置示例数据与交互，帮助理解能力。']);
      card(c,1020,505,780,330,'TA + SKILL / 按需生成','用真实输入做任务',['以个人需求、材料与约束生成结果。'],BRAND.gold);
      text(c,'下面是用户提供的实际操作录屏 · 约 69 秒',960,975,30,'#b3cbd7','center');
    }else if(s.id==='demo'){
      background(c);const local=time-tl.demoStart;const [caption,note]=recordCaption(local);
      text(c,'DEMOEARTH / 场景 Demo 实录',45,69,25,BRAND.gold);
      text(c,'示例体验 · 实际操作',1875,69,23,'#acc5d0','right');
      if(media.demo){
        if(exact)await seekVideo(local);
        // Only browser chrome and the desktop taskbar are cropped; all page interactions are retained.
        const vw=video.videoWidth,vh=video.videoHeight;
        contain(c,video,40,116,1840,814,[0,vh*0.12,vw,vh*0.827]);
      }
      text(c,caption,960,980,35,'#edf9f6','center',500);text(c,note,960,1030,27,'#b3cbd7','center');
    }else if(s.id==='method')drawMethod(c);
    else if(s.id==='travel')drawTravel(c,media.travel.element);
    else if(s.id==='learning')drawLearning(c,media.learning.element);
    else if(s.id==='photo')drawPhoto(c,media.photo.element);
    else drawPrinciples(c);
    // A short fade settles each new slide without hiding its actual screenshot contents.
    const entry=Math.min(1,(time-s.start)/0.32);
    if(entry<1){c.fillStyle=`rgba(4,9,15,${0.45*(1-entry)})`;c.fillRect(0,0,1920,1080);}
  };
}
