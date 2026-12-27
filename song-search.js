/* Fast local search: preserve original song content; only normalize search keys. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DaiSongSearch=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const normalize=x=>String(x??'').normalize('NFKD').replace(/([A-Za-z])[\u0300-\u036f]+/g,'$1').normalize('NFC').toLowerCase()
  .replace(/[၀-၉]/g,c=>String('၀၁၂၃၄၅၆၇၈၉'.indexOf(c))).replace(/[’‘ʼ']/g,'').replace(/[^\p{L}\p{N}\p{M}]+/gu,' ').trim();
 const cache=new WeakMap();
 function index(song){
  let d=cache.get(song);if(d)return d;
  const title=normalize([song.title,song.subtitle,...(Array.isArray(song.alternateTitles)?song.alternateTitles:[])].filter(Boolean).join(' '));
  d={title,number:normalize(song.number),text:normalize([song.lyrics,song.chords,song.guide,song.credit,song.category].filter(Boolean).join(' '))};cache.set(song,d);return d;
 }
 function query(raw){return normalize(raw).slice(0,200)}
 function search(songs,raw){
  const q=query(raw);if(!q)return songs.slice();
  const number=q.match(/^(?:(?:no|number|song|hymn|သီချင်း|နံပါတ်)\s*)*(\d{1,5})$/u);
  if(number){const n=Number(number[1]);return songs.filter(s=>{const number=normalize(s.number);return /^\d+$/.test(number)&&Number(number)===n;});}
  const terms=q.split(/\s+/).filter(Boolean);
  return songs.map(song=>{
   const d=index(song);
   let score=d.title===q?100:d.title.startsWith(q)?80:d.title.includes(q)?60:d.text.includes(q)?35:0;
   if(!score&&terms.every(t=>d.title.includes(t)||d.text.includes(t)))score=terms.every(t=>d.title.includes(t))?45:20;
   return {song,score};
  }).filter(x=>x.score).sort((a,b)=>b.score-a.score||(Number(a.song.number)||999999)-(Number(b.song.number)||999999)).map(x=>x.song);
 }
 return Object.freeze({search,normalize,query});
});
