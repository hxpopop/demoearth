import { ASSETS } from './assets.js';
import { AUDIO } from './audio.js';
import { exportMP4, saveBlob } from './export.js';
import { timeline, formatTime, createRenderer } from './submission-content.js';

const $=id=>document.getElementById(id);
const canvas=$('cv'),ctx=canvas.getContext('2d',{alpha:false});
const video=document.createElement('video');video.preload='auto';video.playsInline=true;
const media={demo:null,travel:null,learning:null,photo:null};
let TL=timeline(),t=0,playing=false,working=false,ready=false,zero=0,revision=0,drawing=Promise.resolve();
let audioCtx,videoSource;let musicNodes=[];
let recordingAudio=null,recordingHasSound=false;
const defaults={demo:'assets/submission/demo-recording.mp4',travel:'assets/submission/skill-travel.png',learning:'assets/submission/skill-learning.png',photo:'assets/submission/skill-photo.png'};
let currentStage='';

async function seekVideo(time){
  const target=Math.min(Math.max(0,time),video.duration-0.04);
  if(Math.abs(video.currentTime-target)<0.001&&video.readyState>=2)return;
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>finish(new Error('录屏定位超时，请使用 H.264 MP4 文件。')),15000);
    function finish(e){clearTimeout(timer);video.removeEventListener('seeked',done);video.removeEventListener('error',fail);e?reject(e):resolve();}
    const done=()=>finish(),fail=()=>finish(new Error('录屏解码失败。'));
    video.addEventListener('seeked',done,{once:true});video.addEventListener('error',fail,{once:true});video.currentTime=target;
  });
}
const frame=createRenderer({media,video,getTimeline:()=>TL,seekVideo});
function stage(){return TL.segments.find(s=>t>=s.start&&t<s.end)||TL.segments.at(-1);}
function buildNavigation(){
  $('total').textContent=formatTime(TL.duration)+' / 1080p · 30fps';$('scrub').max=TL.duration-1/30;
  const nav=$('chapters');nav.replaceChildren();
  for(const s of TL.segments){const b=document.createElement('button');b.textContent=formatTime(s.start)+' '+s.label;b.onclick=()=>jump(s.start);nav.append(b);}
}
function update(){ $('scrub').value=t;$('clock').textContent=formatTime(t)+' / '+formatTime(TL.duration);$('chapter').textContent=stage().label; }
function exportReason(){
  if(!ready)return '素材尚未准备完成。';
  if(!media.demo)return '请接入真实 Demo 录屏。';
  if(!media.travel||!media.learning||!media.photo)return '请接入旅行、错题讲练与照片修复三张截图。';
  if(TL.duration>180)return '全片超过 3 分钟，请缩短录屏。';
  return '';
}
function updateHint(){ $('exportHint').textContent=exportReason()||`素材已齐，可导出 ${formatTime(TL.duration)} 参赛版。`; }
function bgmGainAt(time){
  if(time<0.35)return 0.8*time/0.35;
  if(time<29)return 0.8;
  if(time<TL.demoStart)return 0.8-(time-29)/(TL.demoStart-29)*0.42;
  if(time<TL.demoEnd)return recordingHasSound?0.09:0.38;
  if(time<TL.ending)return 0.42;
  return 0.42+Math.min(1,(time-TL.ending)/1.5)*0.22;
}
// Reprise the existing music at the start of the Skill section with a two-second crossfade.
function addMusic(context,destination,from=0){
  if(!AUDIO.buffer)return[];
  const now=context.currentTime||0,nodes=[];
  const spans=[{start:0,end:TL.demoEnd+1,offset:AUDIO.trimStart,fadeIn:0,fadeOut:TL.demoEnd},
    {start:TL.demoEnd-1,end:TL.duration,offset:36,fadeIn:2,fadeOut:null}];
  for(const s of spans){
    const begin=Math.max(from,s.start);if(begin>=s.end)continue;
    const source=context.createBufferSource(),gain=context.createGain();source.buffer=AUDIO.buffer;source.connect(gain);gain.connect(destination);
    const value=global=>{
      const fadeIn=s.fadeIn?Math.min(1,Math.max(0,(global-s.start)/s.fadeIn)):1;
      const fadeOut=s.fadeOut===null?1:Math.min(1,Math.max(0,(s.end-global)/2));
      return bgmGainAt(global)*fadeIn*fadeOut*Math.min(1,Math.max(0,(TL.duration-global)/1.8));
    };
    gain.gain.setValueAtTime(value(begin),now+begin-from);
    for(let g=begin+0.1;g<s.end;g+=0.1)gain.gain.linearRampToValueAtTime(value(g),now+g-from);
    gain.gain.linearRampToValueAtTime(0,now+s.end-from);
    source.start(now+begin-from,s.offset+begin-s.start,s.end-begin);nodes.push(source);
  }
  return nodes;
}
function stopAudio(){for(const source of musicNodes){try{source.stop();}catch{}source.disconnect();}musicNodes=[];video.pause();}
function pause(){playing=false;stopAudio();$('play').textContent='播放';}
async function play(){
  if(!ready||working)return;
  if(t>=TL.duration-0.04)t=0;
  try{
    if(!audioCtx)audioCtx=new AudioContext();await audioCtx.resume();
    if(!videoSource){videoSource=audioCtx.createMediaElementSource(video);videoSource.connect(audioCtx.destination);}
    video.muted=!$('keepAudio').checked;
    if(t>=TL.demoStart&&t<TL.demoEnd){await seekVideo(t-TL.demoStart);await video.play();}
    musicNodes=addMusic(audioCtx,audioCtx.destination,t);zero=performance.now()/1000-t;playing=true;$('play').textContent='暂停';
  }catch(e){pause();$('status').textContent=e.message;}
}
async function jump(value){
  if(working||!ready)return;
  pause();t=Math.max(0,Math.min(TL.duration-1/30,value));const r=++revision;
  drawing=drawing.catch(()=>{}).then(async()=>{if(r===revision){await frame(ctx,t,{exact:true});update();}});
  try{await drawing;}catch(e){$('status').textContent=e.message;}
}
async function tick(){
  if(playing&&!working){
    t=Math.min(TL.duration-1/30,performance.now()/1000-zero);
    if(t>=TL.demoStart&&t<TL.demoEnd){if(video.paused){await seekVideo(t-TL.demoStart);await video.play();}}
    else if(!video.paused)video.pause();
    await frame(ctx,t);update();if(t>=TL.duration-1/30)pause();
  }
  requestAnimationFrame(tick);
}
async function loadVideo(file,{refresh=true}={}){
  pause();await drawing.catch(()=>{});const previous=media.demo,url=URL.createObjectURL(file);
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>finish(new Error('录屏载入超时。')),30000);
    function finish(e){clearTimeout(timer);video.removeEventListener('loadeddata',done);video.removeEventListener('error',fail);e?reject(e):resolve();}
    const done=()=>finish(),fail=()=>finish(new Error('请使用浏览器可解码的 H.264 MP4。'));
    video.addEventListener('loadeddata',done,{once:true});video.addEventListener('error',fail,{once:true});video.src=url;video.load();
  });
  const duration=Math.floor(video.duration*30+1e-5)/30;
  if(!Number.isFinite(duration)||duration<=0)throw new Error('录屏时长无效。');
  media.demo={file,url};TL=timeline(duration);recordingAudio=null;recordingHasSound=false;
  if(previous)URL.revokeObjectURL(previous.url);
  $('demoName').textContent=`${file.name} · ${video.duration.toFixed(2)} 秒（全段接入）`;
  // Detect a silent source so that the final soundtrack remains comfortably audible.
  const ac=new AudioContext();try{
    recordingAudio=await ac.decodeAudioData(await file.arrayBuffer());
    const d=recordingAudio.getChannelData(0);let peak=0;for(let i=0;i<d.length;i+=8)peak=Math.max(peak,Math.abs(d[i]));recordingHasSound=peak>0.00001;
  }catch{$('keepAudio').checked=false;}finally{await ac.close();}
  buildNavigation();if(refresh){updateHint();await jump(t);}
}
async function loadImage(key,file,{refresh=true}={}){
  pause();const url=URL.createObjectURL(file),img=new Image();img.src=url;await img.decode();
  const old=media[key];media[key]={file,url,element:img};if(old)URL.revokeObjectURL(old.url);
  $(key+'Name').textContent=`${file.name} · ${img.naturalWidth}×${img.naturalHeight}`;
  if(refresh){updateHint();await jump(t);}
}
async function mixedAudio(){
  const mix=new OfflineAudioContext(2,Math.ceil(TL.duration*48000),48000);addMusic(mix,mix.destination);
  if($('keepAudio').checked&&recordingHasSound){
    if(!recordingAudio)recordingAudio=await mix.decodeAudioData(await media.demo.file.arrayBuffer());
    const source=mix.createBufferSource(),gain=mix.createGain();source.buffer=recordingAudio;source.connect(gain);gain.connect(mix.destination);
    gain.gain.setValueAtTime(0,TL.demoStart);gain.gain.linearRampToValueAtTime(0.95,TL.demoStart+0.04);
    gain.gain.setValueAtTime(0.95,TL.demoEnd-0.04);gain.gain.linearRampToValueAtTime(0,TL.demoEnd);
    source.start(TL.demoStart,0,TL.demoDuration);
  }
  return mix.startRendering();
}
async function exportFilm(){
  const reason=exportReason();if(reason){$('status').textContent=reason;return{error:reason};}
  pause();await drawing;working=true;revision++;document.querySelectorAll('input,button').forEach(el=>el.disabled=true);
  $('progress').hidden=false;$('progress').value=0;const oldW=canvas.width,oldH=canvas.height;
  try{
    $('status').textContent='正在合成配乐与原声…';
    const audio=await mixedAudio();const exportCanvas=document.createElement('canvas');
    const result=await exportMP4({canvas:exportCanvas,scale:1,fps:30,dur:TL.duration,videoBitrate:8_000_000,audioBuffer:audio,audioGain:1,audioFadeIn:0,audioFadeOut:0,
      renderFrame:(c,time,opts)=>frame(c,time,{...opts,exact:true}),
      onProgress:({frame:f,total})=>{currentStage=`${f} / ${total}`;$('progress').value=f/total;$('status').textContent=`正在导出 ${Math.round(f/total*100)}% · ${currentStage}`;
        if(f%300===1||f===total)console.log('RENDER '+Math.round(f/total*100)+'% '+currentStage);}
    });
    if(result.bytes>300_000_000)throw new Error('成片超过 300 MB，请降低码率后重试。');
    const saved=await saveBlob(result.blob,'DemoEarth_submission_v7_1080p30.mp4');
    const info={path:saved.path,bytes:result.bytes,duration:TL.duration,frames:result.frames,width:result.width,height:result.height,hasAudio:result.hasAudio,sourceDuration:video.duration};
    $('status').textContent=`导出完成 · ${(result.bytes/1048576).toFixed(1)} MiB\n${saved.path}`;return info;
  }catch(e){$('status').textContent='导出未完成：'+e.message;return{error:e.message};}
  finally{canvas.width=oldW;canvas.height=oldH;working=false;document.querySelectorAll('input,button').forEach(el=>el.disabled=false);await jump(t);}
}
$('play').onclick=()=>playing?pause():play();$('scrub').oninput=e=>jump(Number(e.target.value));
$('fullscreen').onclick=()=>canvas.requestFullscreen();$('export').onclick=exportFilm;
$('demoFile').onchange=e=>{if(e.target.files[0])loadVideo(e.target.files[0]).catch(e=>$('status').textContent=e.message);};
for(const key of ['travel','learning','photo'])$(key+'File').onchange=e=>{if(e.target.files[0])loadImage(key,e.target.files[0]).catch(e=>$('status').textContent=e.message);};
$('keepAudio').onchange=()=>{pause();updateHint();};
window.addEventListener('keydown',e=>{if(e.code==='Space'&&!['INPUT','BUTTON','TEXTAREA','SELECT'].includes(e.target.tagName)){e.preventDefault();playing?pause():play();}});
async function boot(){
  $('status').textContent='正在载入已接入的录屏与三张截图…';
  await ASSETS.preload();
  await Promise.all(Object.entries(defaults).map(async([key,url])=>{
    const response=await fetch(url);if(!response.ok)throw new Error('素材载入失败：'+url);
    const file=new File([await response.blob()],url.split('/').at(-1));
    if(key==='demo')await loadVideo(file,{refresh:false});else await loadImage(key,file,{refresh:false});
  }));
  ready=true;const q=Number(new URLSearchParams(location.search).get('t'));await jump(Number.isFinite(q)?q:0);updateHint();
  $('status').textContent=recordingHasSound?'素材已接入，保留录屏原声。':'素材已接入。原录屏音轨无声，成片使用配乐与画面说明。';requestAnimationFrame(tick);
}
const readyPromise=boot().catch(e=>{$('status').textContent=e.message;throw e;});
window.SUBMISSION={get duration(){return TL.duration;},get timeline(){return TL;},media,seek:jump,frame,exportReason,export:exportFilm,ready:readyPromise,get time(){return t;},get working(){return working;}};
