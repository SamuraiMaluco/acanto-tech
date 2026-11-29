window.AcantoBlocks={render(root,products,card){
 const offset=(window.AcantoServerTime||Date.now())-Date.now();
 const el=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e};
 function video(b){const f=el('iframe');f.src='https://www.youtube-nocookie.com/embed/'+b.videoId;f.title=b.title;f.loading='lazy';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';return f}
 for(const b of window.AcantoContent||[]){const section=el('section');section.className='wrap custom-block';section.style.setProperty('--campaign-accent',b.accent);section.append(el('h2',b.title),el('p',b.text));if(b.image){const img=el('img');img.src=b.image;img.alt=b.title;img.loading='lazy';section.append(img)}
 if(b.endsAt&&!b.countdown){setTimeout(()=>location.reload(),Math.max(1000,Math.min(2147483647,Date.parse(b.endsAt)-Date.now()-offset+1000)))}
 if(b.countdown&&b.endsAt){const timer=el('p');timer.className='campaign-timer';section.append(timer);const tick=()=>{const ms=Date.parse(b.endsAt)-Date.now()-offset;if(ms<=0){section.remove();location.reload();return}const s=Math.floor(ms/1000);timer.textContent=`${Math.floor(s/86400)}d ${String(Math.floor(s/3600)%24).padStart(2,'0')}h ${String(Math.floor(s/60)%60).padStart(2,'0')}m ${String(s%60).padStart(2,'0')}s`};tick();setInterval(tick,1000)}
 if(b.kind==='popup'&&b.videoId){const key='popup:'+b.id;if(!sessionStorage.getItem(key)){const d=el('dialog');d.className='acanto-dialog';const close=el('button','Fechar');close.addEventListener('click',()=>d.close());d.append(close,el('h2',b.title),video(b));document.body.append(d);d.showModal();sessionStorage.setItem(key,'1');}continue}
 if(b.videoId) {const play=el('button','Reproduzir vídeo');play.className='btn';play.onclick=()=>play.replaceWith(video(b));section.append(play)}
 const chosen=b.productIds.map(id=>products.find(p=>p.id===id)).filter(Boolean);if(chosen.length){const track=el('div');track.className=b.layout==='grid'?'custom-grid':'track';track.innerHTML=chosen.map(card).join('');section.append(track)}root.append(section);
 }
}};
