/* Fs home screen guide v1 — independent launcher enhancement; no GAS/RPC/auth changes. */
(() => {
  'use strict';
  if (window.top !== window.self || document.getElementById('fsHomeBar')) return;
  const path = location.pathname.match(/\/fs-travel-launcher\/(viewer|admin)\/(?:index\.html)?$/);
  if (!path) return;
  const route = path[1];
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  if (!ios && !android) return;
  const modes = ['standalone', 'fullscreen', 'minimal-ui'].map(m => matchMedia('(display-mode: '+m+')'));
  const standalone = () => navigator.standalone === true || modes.some(m => m.matches);
  if (standalone()) return;
  const root = document.documentElement;
  const stage = document.getElementById('stage');
  const fallback = document.getElementById('fallback');
  if (!stage || !fallback) return;
  const key = 'fs-home-guide-dismiss-v1:'+route;
  let dismissed = false;
  try { dismissed = localStorage.getItem(key) === '1'; } catch (_) {}
  let promptEvent = null, prompting = false, installed = false, baseHeight = 0, lastWidth = 0, raf = 0;
  const css = document.createElement('style');
  css.textContent = `
#fsHomeBar{position:fixed;top:0;left:0;right:0;z-index:20;box-sizing:border-box;background:#edf4ef;border-bottom:1px solid #c4d8c9;color:#204638;font:14px/1.4 system-ui,-apple-system,sans-serif;padding:10px 12px}
#fsHomeBar[hidden],#fsHomeBar [hidden],#fsHomeDialog [hidden]{display:none!important}
#fsHomeBar * ,#fsHomeDialog *{box-sizing:border-box}
#fsHomeBar .fsHomeRow{display:flex;align-items:flex-start;gap:9px;margin-bottom:7px}
#fsHomeBar .fsHomeIcon{width:40px;height:40px;border-radius:9px;flex:none}
#fsHomeBar .fsHomeText{flex:1;min-width:0}
#fsHomeBar strong{font-size:16px;font-weight:750;display:block;margin:0 0 2px}
#fsHomeBar p{margin:0;font-size:12px;color:#53665b}
#fsHomeBar button,#fsHomeDialog button{font:inherit;cursor:pointer;touch-action:manipulation}
#fsHomeBar .fsHomeClose{background:transparent;color:#53665b;border:0;min-width:32px;min-height:32px;font-size:23px;line-height:1;padding:0}
#fsHomeBar .fsHomeAction,#fsHomeDialog .fsHomeAction{display:block;width:100%;border:0;background:#204638;color:white;border-radius:6px;min-height:42px;padding:8px 12px;font-weight:700;text-align:center}
#fsHomeBar.fsHomeCompact{padding:0 10px;background:#f5f8f5;text-align:right}
#fsHomeBar .fsHomeReopen{background:transparent;color:#204638;border:0;font-size:12px;text-decoration:underline;text-underline-offset:3px;min-height:30px;padding:3px 4px}
html.fsHomeGuideActive #stage{top:calc(var(--fs-stage-top,0px) + var(--fs-home-bar-height,0px))!important;height:max(0px,calc(var(--fs-stage-height,100dvh) - var(--fs-home-bar-height,0px)))!important}
#fsHomeDialog{box-sizing:border-box;position:fixed;inset:0;margin:auto;width:min(94vw,440px);max-width:94vw;max-height:calc(100dvh - 24px);overflow:auto;overscroll-behavior:contain;background:#fff;color:#204638;border:1px solid #c4d8c9;border-radius:10px;padding:18px;z-index:21;font:14px/1.5 system-ui,-apple-system,sans-serif;box-shadow:0 8px 30px #153b2450}
#fsHomeDialog::backdrop{background:#0007}
#fsHomeDialog h2{font-size:20px;margin:0}
#fsHomeDialog .fsHomeDialogTop{display:flex;justify-content:space-between;align-items:center;gap:8px}
#fsHomeDialog .fsHomeClose{border:0;background:transparent;color:#53665b;font-size:25px;min-width:38px;min-height:38px}
#fsHomeDialog .fsHomeApp{display:flex;align-items:center;gap:10px;margin:12px 0;padding:10px;background:#edf4ef;border-radius:8px}
#fsHomeDialog .fsHomeApp img{width:52px;height:52px;border-radius:12px}
#fsHomeDialog ol{list-style:none;padding:0;margin:12px 0}
#fsHomeDialog li{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px solid #e4ebe5}
#fsHomeDialog .fsHomeStepIcon{width:40px;height:40px;flex:none;border-radius:7px;background:#edf4ef;display:grid;place-items:center;font-size:27px;font-weight:700;color:#204638}
#fsHomeDialog li strong{display:block;font-size:15px;margin:0 0 3px}
#fsHomeDialog li span:last-child small{display:block;font-size:12px;color:#53665b}
#fsHomeDialog .fsHomeHint{color:#53665b;font-size:12px;margin:10px 0}
@media(max-height:440px){#fsHomeBar:not(.fsHomeCompact){padding:5px 8px}#fsHomeBar .fsHomeIcon{width:30px;height:30px}#fsHomeBar .fsHomeRow{margin-bottom:3px}}
`;
  document.head.append(css);
  const bar = document.createElement('section');
  bar.id = 'fsHomeBar'; bar.hidden = true;
  bar.setAttribute('aria-label','ホーム画面への追加案内');
  // Static text only. No user content or remote HTML.
  bar.innerHTML = '<div class="fsHomeFull"><div class="fsHomeRow"><img class="fsHomeIcon" alt="" src="./apple-touch-icon.png?v=rc132"><div class="fsHomeText"><strong>ホーム画面に追加してください</strong><p>次回からアイコンをタップするだけで、すぐに'+ (route === 'admin' ? '管理画面を開けます。' : '交通費を申請できます。') +'</p></div><button type="button" class="fsHomeClose" aria-label="案内を閉じる">×</button></div><button type="button" class="fsHomeAction">＋ ホーム画面に追加する</button></div><button type="button" class="fsHomeReopen" hidden>ホーム画面への追加方法</button>';
  document.body.append(bar);
  const full = bar.querySelector('.fsHomeFull'), reopen = bar.querySelector('.fsHomeReopen'), action = bar.querySelector('.fsHomeAction');
  const dialog = document.createElement('dialog');
  dialog.id = 'fsHomeDialog'; dialog.setAttribute('aria-labelledby','fsHomeTitle');
  dialog.innerHTML = '<div class="fsHomeDialogTop"><h2 id="fsHomeTitle">ホーム画面への追加</h2><button type="button" class="fsHomeClose" aria-label="閉じる">×</button></div><div class="fsHomeApp"><img src="./apple-touch-icon.png?v=rc132" alt=""><div><strong>'+ (route === 'admin' ? 'Fs管理' : 'Fs交通費') +'</strong><div>いつものアプリのように開けます。</div></div></div><strong id="fsHomePlatform"></strong><ol id="fsHomeSteps"></ol><p class="fsHomeHint" id="fsHomeHint"></p><button type="button" class="fsHomeAction">閉じる</button>';
  document.body.append(dialog);
  let returnFocus = null;
  function closeGuide() { if (dialog.open) dialog.close ? dialog.close() : dialog.removeAttribute('open'); }
  dialog.querySelector('.fsHomeClose').addEventListener('click',closeGuide);
  dialog.querySelector('.fsHomeAction').addEventListener('click',closeGuide);
  dialog.addEventListener('close',()=>{try { returnFocus?.focus(); } catch (_) {}});
  function guide() {
    let heading,steps,hint;
    if (ios) {
      const chrome = /CriOS/i.test(ua);
      heading = chrome ? 'iPhone・Chromeでの追加方法' : 'iPhone・Safariでの追加方法';
      steps = chrome ? [
        ['↑','共有ボタンをタップ','アドレスバー付近の共有アイコンを押してください。'],
        ['＋','「ホーム画面に追加」を選択','表示されない場合はSafariで開いてください。'],
        ['✓','「追加」をタップ','「ウェブアプリとして開く」が表示される場合はオンにしてください。']
      ] : [
        ['↑','共有ボタンをタップ','共有が見当たらない場合は、ページメニューから「共有」を選びます。'],
        ['＋','「ホーム画面に追加」を選択','共有メニューを下へスクロールしてください。見つからない場合は「アクションを編集」から追加できます。'],
        ['✓','「追加」をタップ','「ウェブアプリとして開く」が表示される場合はオンにしてください。']
      ];
      hint='表示項目や位置はiOS・ブラウザのバージョンで異なることがあります。Safari・Chrome以外やLINE内ブラウザでは、Safariでこのページを開いてからお試しください。';
    } else {
      heading='Androidでの追加方法';
      steps=[
        ['⋮','ブラウザのメニューを開く','Chromeでは右上の「︙」をタップします。'],
        ['＋','「ホーム画面に追加」を選択','「アプリをインストール」などと表示されることもあります。'],
        ['✓','「追加」または「インストール」をタップ','ホーム画面にアイコンが追加されます。']
      ];
      hint='メニューに項目がない場合はChromeでこのページを開いてください。';
    }
    dialog.querySelector('#fsHomePlatform').textContent=heading;
    const list=dialog.querySelector('#fsHomeSteps');list.replaceChildren();
    for(const [i,s] of steps.entries()){
      const li=document.createElement('li'), icon=document.createElement('span'), content=document.createElement('span'), title=document.createElement('strong'), small=document.createElement('small');
      icon.className='fsHomeStepIcon';icon.textContent=s[0];icon.setAttribute('aria-hidden','true');
      title.textContent=(i+1)+'. '+s[1];small.textContent=s[2];content.append(title,small);li.append(icon,content);list.append(li);
    }
    dialog.querySelector('#fsHomeHint').textContent=hint;
    if(dialog.open)return;
    returnFocus=document.activeElement;
    try{dialog.showModal();}catch(_){dialog.setAttribute('open','');}
  }
  function dismiss(){dismissed=true;try{localStorage.setItem(key,'1');}catch(_){}render();}
  bar.querySelector('.fsHomeClose').addEventListener('click',dismiss);
  async function install() {
    if (standalone() || installed || prompting) return;
    if(android&&promptEvent){
      const event=promptEvent;promptEvent=null;prompting=true;
      try{
        const result=await event.prompt();
        const choice=result?.outcome ? result : await event.userChoice;
        if(choice?.outcome==='accepted'){installed=true;closeGuide();render();}
      }catch(_){guide();}
      finally{prompting=false;}
    }else guide();
  }
  action.addEventListener('click',install);reopen.addEventListener('click',install);
  window.addEventListener('beforeinstallprompt',event=>{
    if(!android||standalone()||installed)return;
    event.preventDefault();promptEvent=event;
  });
  window.addEventListener('appinstalled',()=>{installed=true;promptEvent=null;closeGuide();render();});
  function render(){
    const vv=window.visualViewport, width=root.clientWidth||innerWidth, h=root.clientHeight||innerHeight;
    const visual=vv?Math.min(h,vv.height):h;
    if(Math.abs(width-lastWidth)>40){baseHeight=h;lastWidth=width;}
    baseHeight=Math.max(baseHeight,h);
    const keyboard=baseHeight-visual>135;
    const zoom=vv&&Math.abs(vv.scale-1)>.04;
    const show=!standalone()&&!installed&&fallback.hidden&&!keyboard&&!zoom&&visual>270;
    bar.hidden=!show;
    full.hidden=dismissed;reopen.hidden=!dismissed;
    bar.classList.toggle('fsHomeCompact',dismissed);
    const size=show?Math.ceil(bar.getBoundingClientRect().height):0;
    const px=size+'px';
    if(root.style.getPropertyValue('--fs-home-bar-height')!==px) root.style.setProperty('--fs-home-bar-height',px);
    root.classList.toggle('fsHomeGuideActive',size>0);
    if(!show)closeGuide();
  }
  function schedule(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;render();});}
  new MutationObserver(schedule).observe(fallback,{attributes:true,attributeFilter:['hidden']});
  if(typeof ResizeObserver==='function')new ResizeObserver(schedule).observe(bar);
  window.addEventListener('resize',schedule);
  window.addEventListener('pageshow',schedule);
  window.addEventListener('orientationchange',()=>{baseHeight=0;lastWidth=0;schedule();});
  window.visualViewport?.addEventListener('resize',schedule);
  for(const m of modes)if(m.addEventListener)m.addEventListener('change',schedule);
  render();
})();
