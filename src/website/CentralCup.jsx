import React from 'react'
const base='https://trasuasanthai.com/brand/drinks/'
const palette=name=>/xanh|Matcha/i.test(name)?['#def1d9','#bbdd78','#498038']:/xoài|thơm|mật ong/i.test(name)?['#fff0c9','#ffda5b','#e48015']:/lựu|vải/i.test(name)?['#ffe1e3','#ffb7bb','#b52553']:/tắc|táo|sủi bọt/i.test(name)?['#ecf2d3','#dce079','#7a9b35']:/đỏ/i.test(name)?['#ffe2d2','#ffa352','#bb4318']:/Oolong|Băng Cốc/i.test(name)?['#f9e8ce','#ebbf8f','#935024']:['#e0edff','#ffc06e','#ce7726']
const photos={"100":[4,3,76,138],"101":[92,3,76,137],"102":[180,3,76,139],"104":["drink-104-bf6b91ebfa.webp",184,320],"105":["drink-105-bf6f848318.webp",185,320],"106":["drink-106-b48513f15a.webp",184,320],"107":["drink-107-95e0ca622d.webp",184,320],"115":[268,3,76,141],"117":[4,153,78,139],"118":[92,153,77,134],"119":[180,153,77,140],"121":[268,153,78,139],"122":[4,303,77,139],"123":[92,303,78,139],"125":[180,303,78,134],"126":[268,303,75,135],"130":["drink-130-f39b6d1595.webp",189,320],"131":["drink-131-73927eacfa.webp",189,320],"133":[340,3,150,286],"134":[172,3,152,273],"135":[4,3,155,284],"136":[508,3,157,280],"classic":["classic-ca4959f02c.webp",352,450],"special":["special-0cd8f4b5fa.webp",672,292]}
const masks={
133:'4% 18%,10% 10%,19% 8%,30% 1%,48% 0,60% 8%,80% 5%,96% 15%,98% 20%,91% 26%,80% 92%,77% 96%,65% 99%,36% 99%,21% 95%,9% 25%',
134:'2% 17%,12% 9%,25% 2%,43% 5%,59% 0,77% 1%,88% 8%,98% 13%,92% 22%,80% 92%,75% 97%,62% 99%,35% 99%,21% 96%,10% 23%',
135:'2% 15%,10% 8%,26% 5%,42% 6%,51% 1%,70% 4%,81% 0,91% 2%,97% 17%,92% 23%,80% 91%,77% 96%,63% 99%,37% 99%,22% 95%,10% 24%',
136:'2% 15%,8% 10%,17% 2%,36% 1%,55% 5%,67% 3%,80% 6%,97% 9%,99% 17%,90% 23%,78% 96%,58% 99%,36% 99%,20% 95%,9% 23%'}
function art([name,desc,price,bg,light,dark],i){
return `<svg aria-hidden="true" class="art" viewBox="0 0 280 232" style="background:${bg}">
<defs><linearGradient id="d${i}" x2=".25" y2="1"><stop stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient><linearGradient id="g${i}"><stop stop-color="#fff" stop-opacity=".6"/><stop offset=".18" stop-color="#fff" stop-opacity=".05"/><stop offset=".76" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".42"/></linearGradient></defs>
<circle cx="140" cy="113" r="93" fill="white" opacity=".42"/><ellipse cx="146" cy="207" rx="63" ry="8" fill="${dark}" opacity=".18"/>
<g transform="rotate(0 140 120)"><path stroke="#19459e" stroke-width="12" d="M153 76l20-66"/>
<path fill="url(#d${i})" d="M82 55H198L183 196Q140 214 97 196Z"/>
${/matcha/i.test(name)?'<path d="M91 139Q123 167 155 138L190 129L183 196Q140 214 97 196Z" fill="#fff9e6"/>':''}
<path fill="#fff6df" opacity="${/kem phô mai|phô mai mặn|half|tươi/i.test(name)?1:.22}" d="M82 54H198L195 80Q170 72 148 80T85 78Z"/>
<ellipse cx="140" cy="55" rx="59" ry="12" fill="#fff3da" stroke="#fff" stroke-width="4"/>
${[0,1,2,3,4,5,6].map(k=>`<rect x="${91+k*13}" y="${59+k%3*7}" width="16" height="15" rx="4" fill="white" opacity=".46" transform="rotate(${k*13} ${99+k*13} 70)"/>`).join('')}
<path fill="url(#g${i})" stroke="#fff" stroke-width="2" d="M82 55Q140 76 198 55L183 196Q140 214 97 196Z"/>
${/trân châu|full topping|phô mai tươi/i.test(name)?Array.from({length:12},(_,k)=>'<circle r="6.5" cx="'+(105+k%6*14)+'" cy="'+(177+Math.floor(k/6)*14+Math.cos(k)*3)+'" fill="'+(/dừa|phô mai tươi/i.test(name)?'#fff1c8':'#ad590c')+'" opacity=".83"/>').join(''):''}
<path d="M89 125Q140 143 191 125L189 151Q140 170 91 151Z" fill="#193f89"/><text x="140" y="151" fill="white" font-family="Arial" font-size="15" font-weight="bold" text-anchor="middle">SanThai</text></g>
<path fill="white" d="M58 66l4 12 12 4-12 4-4 12-4-12-12-4 12-4zM217 136l3 10 10 3-10 3-3 10-3-10-10-3 10-3z"/></svg>`}
export default function Cup({item:d}){
 const [color,...tones]=palette(d.name)
 const spec=photos[d.id]
 let graphic
 if(d.image||!spec||typeof spec[0]==='string'){
  const src=d.image||(spec?base+spec[0]:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(art([d.name,'',0,'transparent',...tones],1)))
  graphic=<img src={src} loading="lazy" alt="" />
 }else{
  const [x,y,w,h]=spec,[file,W,H]=masks[d.id]?photos.special:photos.classic
  graphic=<span style={{aspectRatio:w+'/'+h,clipPath:masks[d.id]?'polygon('+masks[d.id]+')':undefined}}>
    <img alt="" loading="lazy" src={base+file} style={{position:'absolute',maxWidth:'none',width:W*100/w+'%',height:H*100/h+'%',left:-x*100/w+'%',top:-y*100/h+'%'}}/>
  </span>
 }
 return <span className="mt-cup" style={{background:color}} title={!spec&&!d.image?'Ảnh minh họa':d.name}>{graphic}</span>
}