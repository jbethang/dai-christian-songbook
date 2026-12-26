/* Local-only lyric exports, based exclusively on selected songs already in the app. */
(function(root){
'use strict';
const enc=new TextEncoder(),xml=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
function crc(bytes){let n=0xffffffff;for(const b of bytes)n=crcTable[(n^b)&255]^(n>>>8);return(n^0xffffffff)>>>0}
const block=n=>new Uint8Array(n);const w16=(b,i,n)=>new DataView(b.buffer).setUint16(i,n,true),w32=(b,i,n)=>new DataView(b.buffer).setUint32(i,n,true);
function zipStore(parts){
 const locals=[],central=[];let offset=0,centralSize=0;
 for(const [name,text] of Object.entries(parts)){
  const nameBytes=enc.encode(name),body=typeof text==="string"?enc.encode(text):text,sum=crc(body),lh=block(30),ch=block(46);
  w32(lh,0,0x04034b50);w16(lh,4,20);w16(lh,6,0x800);w16(lh,12,33);w32(lh,14,sum);w32(lh,18,body.length);w32(lh,22,body.length);w16(lh,26,nameBytes.length);
  w32(ch,0,0x02014b50);w16(ch,4,20);w16(ch,6,20);w16(ch,8,0x800);w16(ch,14,33);w32(ch,16,sum);w32(ch,20,body.length);w32(ch,24,body.length);w16(ch,28,nameBytes.length);w32(ch,42,offset);
  locals.push(lh,nameBytes,body);central.push(ch,nameBytes);offset+=lh.length+nameBytes.length+body.length;centralSize+=ch.length+nameBytes.length;
 }
 const end=block(22);w32(end,0,0x06054b50);const n=Object.keys(parts).length;w16(end,8,n);w16(end,10,n);w32(end,12,centralSize);w32(end,16,offset);
 const all=block(offset+centralSize+end.length);let at=0;for(const x of [...locals,...central,end]){all.set(x,at);at+=x.length}return all;
}
function slides(songs){
 const out=[];
 for(const song of songs){
  if(!song||!song.lyrics)continue;
  const lines=String(song.lyrics).split(/\r\n|\r|\n/);
  let chunk=[];
  const flush=()=>{if(chunk.length){out.push({title:(song.number?'No. '+song.number+' · ':'')+song.title,lines:chunk.slice()});chunk=[]}};
  for(const line of lines){if(chunk.length>=6)flush();chunk.push(line);if(!line.trim()&&chunk.some(x=>x.trim()))flush();}
  flush();
 }
 if(!out.length)throw Error('No lyrics available.');if(out.length>500)throw Error('Choose fewer songs (500 slide maximum).');
 return out;
}
function makePptx(items,template=root.DaiPptxTemplate,theme="cross-photo"){
 if(!template)throw Error('Presentation template not loaded.');
 if(!items.length||items.length>500)throw Error('Invalid slide count.');
 const parts={...template},art=root.DaiProjectionThemes?.[theme],bgRel='rIdWorshipBackground';if(art)parts['ppt/media/worship-background.png']=Uint8Array.from(atob(art.png),c=>c.charCodeAt(0));const relType='http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
 const sIDs=[],rels=[],types=[];
 const rootSlide=template['ppt/slides/slide1.xml'],slideRel=template['ppt/slides/_rels/slide1.xml.rels'],notes=template['ppt/notesSlides/notesSlide1.xml'],notesRel=template['ppt/notesSlides/_rels/notesSlide1.xml.rels'];
 for(const [i,item] of items.entries()){
  const num=i+1,rid=101+i;
  const lyricParagraph=rootSlide.match(/<a:p>(?:(?!<a:p>).)*?<a:t>LYRICS<\/a:t>.*?<\/a:p>/s)?.[0];
  if(!lyricParagraph)throw Error('Missing template paragraph.');
  const lyricXml=item.lines.map(line=>lyricParagraph.replace('<a:t>LYRICS</a:t>','<a:t xml:space="preserve">'+xml(line)+'</a:t>')).join('');
  parts['ppt/slides/slide'+num+'.xml']=rootSlide.replace(lyricParagraph,()=>lyricXml).replace('<a:t>TITLE</a:t>',()=>'<a:t>'+xml(item.title)+'</a:t>').replace('<a:t>FOOTER</a:t>',()=>'<a:t>DAI CHRISTIAN NG’ÄI CAUK   ·   '+num+' / '+items.length+(art?.credit?' · '+xml(art.credit)+' ('+xml(art.license)+')':'')+'</a:t>').replace('name="Slide 1"','name="Slide '+num+'"');
  parts['ppt/slides/_rels/slide'+num+'.xml.rels']=slideRel.replace('notesSlide1.xml','notesSlide'+num+'.xml');
  if(art){parts['ppt/slides/slide'+num+'.xml']=parts['ppt/slides/slide'+num+'.xml'].replace(/<p:bg>.*?<\/p:bg>/s,'<p:bg><p:bgPr><a:blipFill><a:blip r:embed="'+bgRel+'"/><a:stretch><a:fillRect/></a:stretch></a:blipFill><a:effectLst/></p:bgPr></p:bg>');parts['ppt/slides/_rels/slide'+num+'.xml.rels']=parts['ppt/slides/_rels/slide'+num+'.xml.rels'].replace('</Relationships>','<Relationship Id="'+bgRel+'" Type="'+relType+'image" Target="../media/worship-background.png"/></Relationships>');}
  parts['ppt/notesSlides/notesSlide'+num+'.xml']=notes;
  parts['ppt/notesSlides/_rels/notesSlide'+num+'.xml.rels']=notesRel.replace('slide1.xml','slide'+num+'.xml');
  sIDs.push('<p:sldId id="'+(256+i)+'" r:id="rId'+rid+'"/>');
  rels.push('<Relationship Id="rId'+rid+'" Type="'+relType+'slide" Target="slides/slide'+num+'.xml"/>');
  types.push('<Override PartName="/ppt/slides/slide'+num+'.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>','<Override PartName="/ppt/notesSlides/notesSlide'+num+'.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>');
 }
 parts['ppt/presentation.xml']=parts['ppt/presentation.xml'].replace(/<p:sldIdLst>.*?<\/p:sldIdLst>/s,'<p:sldIdLst>'+sIDs.join('')+'</p:sldIdLst>');
 parts['ppt/_rels/presentation.xml.rels']=parts['ppt/_rels/presentation.xml.rels'].replace(/<Relationship Id="rId2"[^>]*\/>/,rels.join(''));
 parts['[Content_Types].xml']=parts['[Content_Types].xml'].replace(/<Override PartName="\/ppt\/(?:slides\/slide1|notesSlides\/notesSlide1)\.xml"[^>]*\/>/g,'').replace('</Types>',types.join('')+'</Types>');
 parts['docProps/app.xml']=parts['docProps/app.xml'].replace(/<Slides>\d+<\/Slides>/,'<Slides>'+items.length+'</Slides>').replace(/<Notes>\d+<\/Notes>/,'<Notes>'+items.length+'</Notes>');
 return zipStore(parts);
}
function fileName(song,ext){let number=String(song?.number||'songs').replace(/[^0-9a-zA-Z_-]/g,'');return 'dai-song-'+(number||'songs')+'.'+ext}
function download(data,mime,name){
 if(root.DaiNative&&typeof root.DaiNative.postMessage==='function'){
  const kind=name.endsWith('.pptx')?'pptx':'txt';let content=data;
  if(kind==='pptx'){if(!(data instanceof Uint8Array)||data.length>12*1024*1024)throw Error('Presentation exceeds 12 MB.');let raw='';for(let i=0;i<data.length;i+=16384)raw+=String.fromCharCode(...data.subarray(i,i+16384));content=btoa(raw)}
  root.DaiNative.postMessage(JSON.stringify({action:'download',kind,filename:name,data:content}));return;
 }
 const blob=new Blob([data],{type:mime});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}
const api={slides,makePptx,fileName,download};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DaiPresentation=api;
})(typeof window!=='undefined'?window:globalThis);
