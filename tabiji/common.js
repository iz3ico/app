/* 旅路の共通部品：題字を隠し、準備ができたら親に知らせる */
const TABI=parent.tabi;
{const s=document.createElement('style');s.textContent='#title{display:none!important}#tabiHint{position:fixed;left:0;right:0;top:calc(14px + env(safe-area-inset-top,0px));text-align:center;font-size:12px;letter-spacing:.14em;color:#eadfca;text-shadow:0 1px 6px #000,0 0 3px #000;pointer-events:none;z-index:4}';document.head.appendChild(s)}
const tabiHint=document.createElement('div');tabiHint.id='tabiHint';document.body.appendChild(tabiHint);
{const t=setInterval(()=>{const b=document.querySelector('#go');if(b&&!b.disabled){clearInterval(t);TABI.ready()}
  else{const m=(b&&b.textContent.match(/\d+%/))||[''];if(m[0])TABI.progress(m[0])}},200)}
/* 出口：一度離れてから近づいたときだけ働く */
function tabiExit(x,z,r,to){let armed=false,done=false;return(px,pz)=>{const d=Math.hypot(px-x,pz-z);if(d>r+.6)armed=true;else if(armed&&!done&&d<r){done=true;TABI.goto(to)}}}
