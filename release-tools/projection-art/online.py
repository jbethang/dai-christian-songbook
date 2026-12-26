#!/usr/bin/env python3
"""Compose licensed Wikimedia photographs/paintings as slide backgrounds; originals unmodified."""
from pathlib import Path
import base64,json,sys,cairosvg
here=Path(__file__).parent
src=Path(sys.argv[1])
dist=here.parent.parent/'dist'
p=dist/'projection-backgrounds.js'
text=p.read_text()
themes=json.loads(text.split('window.DaiProjectionThemes=',1)[1].strip().rstrip(';'))
photos={
'cross':('Cross at Sunset · နေဝင်ချိန်လက်ဝါးကပ်တိုင်','Aaron Burden','CC0 1.0','https://commons.wikimedia.org/wiki/File:Cross_and_sunset_(Unsplash).jpg',False),
'jesus':('Jesus Christ · ယေရှုသခင်ပန်းချီ','Heinrich Hofmann','Public domain','https://commons.wikimedia.org/wiki/File:Jesus_Christ_-_Hofmann.jpg',False),
'dove':('Holy Spirit · ဝိညာဉ်တော်ချိုးငှက်','Bartolomé Esteban Murillo','Public domain','https://commons.wikimedia.org/wiki/File:HolySpiritByMurillo.jpg',False),
'mountains':('Mountain Lake · တောင်တန်းနှင့်ရေကန်','Robert Magnusson','CC0 1.0','https://commons.wikimedia.org/wiki/File:Large_mountain_lake_(Unsplash).jpg',True),
'glass':('Stained Glass · ရောင်စုံမှန်ပြတင်း','Daderot','CC0 1.0 (photograph)','https://commons.wikimedia.org/wiki/File:Window_-_St._Lorenz_church_-_Nuremberg,_Germany_-_DSC01644.jpg',False),
'peace':('Blessing Children · ကလေးများအားကောင်းချီး','Adam van Noort (attributed); National Trust, Nymans','Public domain','https://commons.wikimedia.org/wiki/File:Adam_van_Noort_(1562-1641)_(attributed_to)_-_Christ_Blessing_the_Little_Children_(%27Sinite_parvulos%27)_-_1206469_-_National_Trust.jpg',True),
}
out={}
for key,(name,credit,license,source,wide) in photos.items():
 data=base64.b64encode((src/(key+'.jpg')).read_bytes()).decode()
 # Layout composition only. Keep portraits intact on right; dim central reading area, not the source image.
 x,w,fit=(0,1280,'xMidYMid slice') if wide else (700,580,'xMidYMid meet')
 svg=f'''<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1280" height="720" viewBox="0 0 1280 720"><defs><linearGradient id="v" x1="0" x2="1" y1="0" y2="0"><stop stop-color="#081e2a" stop-opacity=".96"/><stop offset=".48" stop-color="#081e2a" stop-opacity=".81"/><stop offset=".75" stop-color="#081e2a" stop-opacity=".49"/><stop offset="1" stop-color="#081e2a" stop-opacity=".20"/></linearGradient><linearGradient id="w" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#081e2a" stop-opacity=".25"/><stop offset=".24" stop-color="#081e2a" stop-opacity=".63"/><stop offset=".78" stop-color="#081e2a" stop-opacity=".70"/><stop offset="1" stop-color="#081e2a" stop-opacity=".40"/></linearGradient></defs><rect width="1280" height="720" fill="#102e38"/><image x="{x}" y="0" width="{w}" height="720" preserveAspectRatio="{fit}" xlink:href="data:image/jpeg;base64,{data}"/><rect width="1280" height="720" fill="url(#{'w' if wide else 'v'})"/><rect x="30" y="30" width="1220" height="660" rx="14" fill="none" stroke="#e9c982" stroke-opacity=".28" stroke-width="1.5"/></svg>'''
 png=cairosvg.svg2png(bytestring=svg.encode(),output_width=1280,output_height=720)
 out[key+'-photo']={'name':name,'png':base64.b64encode(png).decode(),'credit':credit,'license':license,'source':source}
# Retain the user's earlier six vector illustration styles as alternative choices.
for key,value in themes.items():
 if key not in out and not key.endswith('-photo'):out[key]=value
p.write_text('/* Local artwork and licensed-source projection layouts. See projection-art/SOURCES.md. */\nwindow.DaiProjectionThemes='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n')
(here/'SOURCES.md').write_text('# Projector image credits\n\nPhotographs and historical paintings were placed into new widescreen slide designs with a dark overlay for lyric readability. Original works are not claimed as ours.\n\n'+'\n'.join(f'- **{name}** — {credit}; {license}. [Wikimedia Commons source]({source})' for name,credit,license,source,_ in photos.values())+'\n\nSix additional vector backgrounds are original project artwork.\n')
print('Six licensed online layouts and six vector alternatives: '+str(len(out)))
