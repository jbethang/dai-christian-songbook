/* Dai Songbook local retrieval helper. No remote models, requests or personal notes. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.DaiSmartAssistant=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const normalize=value=>String(value??'').normalize('NFD')
    .replace(/([A-Za-z])[\u0300-\u036f]+/g,'$1').normalize('NFC').toLowerCase()
    .replace(/[၀-၉]/g,c=>String('၀၁၂၃၄၅၆၇၈၉'.indexOf(c)))
    .replace(/[’‘ʼ']/g,'').replace(/[^\p{L}\p{N}\p{M}]+/gu,' ').trim();
  const tokens=value=>normalize(value).split(/\s+/).filter(Boolean);
  const unique=a=>[...new Set(a)];
  const themeMap=[
    {id:'praise',group:'Mküimtonak',label:'Praise / ချီးမွမ်းခြင်း',terms:['praise','worship','thanksgiving','ချီးမွမ်း','ဘုရားဝတ်ပြု','ချီးမွမ်းခြင်း']},
    {id:'prayer',group:'Ktaiyünak',label:'Prayer / ဆုတောင်း',terms:['prayer','pray','ဆုတောင်း','ဆုတောင်းခြင်း']},
    {id:'christmas',group:'Jesuha Hminak',label:'Christmas / ခရစ္စမတ်',terms:['christmas','christmas songs','ခရစ္စမတ်','ခရစ်စမတ်','ခရစ္စမတ်သီချင်း']},
    {id:'dedication',group:'Ng’apeinak',label:'Dedication / အပ်နှံခြင်း',terms:['dedication','consecration','surrender','အပ်နှံခြင်း','အပ်နှံ']},
    {id:'resurrection',group:'Jesuha Thawhnak Be',label:'Resurrection / ရှင်ပြန်ထမြောက်ခြင်း',terms:['resurrection','easter','ရှင်ပြန်ထမြောက်ခြင်း','ရှင်ပြန်ထမြောက်']},
    {id:'cross',group:'Jesuha Thihnak',label:'Cross / ကားတိုင်',terms:['cross','calvary','good friday','ကားတိုင်','ကရာနီ']},
  ];
  const stop=new Set(['find','search','song','songs','hymn','hymns','a','the','please','show','me','no','number','သီချင်း','ရှာ','ပေးပါ','သီချင်းရှာ','နံပါတ်']);
  function editDistance(a,b){
    if(Math.abs(a.length-b.length)>2)return 3;
    let prev=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){const row=[i];for(let j=1;j<=b.length;j++)row[j]=Math.min(row[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=row;}
    return prev[b.length];
  }
  function search(songs,query,group='',limit=10){
    const q=normalize(query); let chosen=group;
    if(!chosen&&q){
      const exactTheme=themeMap.find(t=>t.terms.some(v=>normalize(v)===q)||normalize(t.group)===q);
      if(exactTheme)chosen=exactTheme.group;
    }
    const all=(Array.isArray(songs)?songs:[]).filter(s=>s&&s.id&&typeof s.title==='string'&&(!chosen||s.category===chosen));
    if(!q&&!chosen)return [];
    const numberMatch=q.match(/^(?:(?:song|hymn|no|number|သီချင်း|နံပါတ်)\s+)*(\d{1,4})$/u);
    if(numberMatch){const target=Number(numberMatch[1]);return all.filter(s=>Number(s.number)===target).slice(0,limit).map(song=>({song,score:100,why:'Song number / သီချင်းနံပါတ်'}));}
    if(chosen&&(!q||themeMap.some(t=>t.group===chosen&&t.terms.some(v=>normalize(v)===q))||normalize(chosen)===q)){
      return all.sort((a,b)=>Number(a.number||99999)-Number(b.number||99999)).slice(0,limit).map(song=>({song,score:1,why:'Printed song group / သီချင်းအုပ်စု'}));
    }
    const terms=unique(tokens(q).filter(t=>!stop.has(t)));
    if(!terms.length)return [];
    const docs=all.map(song=>{
      const title=normalize([song.title,song.subtitle,...(Array.isArray(song.alternateTitles)?song.alternateTitles:[])].join(' '));
      const lyric=normalize(song.lyrics);const titleTerms=new Set(tokens(title)), lyricTerms=new Set(tokens(lyric));
      return {song,title,lyric,titleTerms,lyricTerms};
    });
    const df=new Map(terms.map(t=>[t,docs.reduce((n,d)=>n+(d.titleTerms.has(t)||d.lyricTerms.has(t)?1:0),0)]));
    return docs.map(d=>{
      let score=0,titleMatch=false,lyricMatch=false,fuzzy=false;
      for(const t of terms){const weight=1+Math.log((docs.length+1)/((df.get(t)||0)+1));
        if(d.titleTerms.has(t)){score+=6*weight;titleMatch=true;}
        if(d.lyricTerms.has(t)){score+=2*weight;lyricMatch=true;}
        if(/^[a-z]{4,}$/.test(t)&&!d.titleTerms.has(t)){
          const max=t.length>=7?2:1;
          if([...d.titleTerms].some(w=>/^[a-z]{4,}$/.test(w)&&editDistance(t,w)<=max)){score+=1.4;fuzzy=true;}
        }
      }
      if(d.title.includes(q)){score+=20;titleMatch=true;}
      if(d.lyric.includes(q)){score+=9;lyricMatch=true;}
      return {song:d.song,score,why:titleMatch?'Title match / အမည်တူ':lyricMatch?'Lyrics match / စာသားတူ':fuzzy?'Similar spelling / စာလုံးဆင်တူ':'Group match'};
    }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||Number(a.song.number||99999)-Number(b.song.number||99999)).slice(0,Math.min(30,Math.max(1,limit)));
  }
  return Object.freeze({normalize,search,themes:themeMap.map(t=>Object.freeze({...t}))});
});
