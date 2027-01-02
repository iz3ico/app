// なめらかにつながる生き物・石像の形。距離関数から面を作る(surface nets)
import {clamp} from './util.js';
export const sm=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;};
export const smx=(a,b,k)=>-sm(-a,-b,k);
export const sp=(x,y,z,cx,cy,cz,r)=>Math.hypot(x-cx,y-cy,z-cz)-r;
export const el=(x,y,z,cx,cy,cz,a,b,c)=>{x-=cx;y-=cy;z-=cz;const k0=Math.hypot(x/a,y/b,z/c),k1=Math.hypot(x/(a*a),y/(b*b),z/(c*c));return k1<1e-9?-Math.min(a,b,c):k0*(k0-1)/k1;};
export const cp=(x,y,z,ax,ay,az,bx,by,bz,ra,rb)=>{const px=x-ax,py=y-ay,pz=z-az,dx=bx-ax,dy=by-ay,dz=bz-az,t=clamp((px*dx+py*dy+pz*dz)/(dx*dx+dy*dy+dz*dz),0,1);return Math.hypot(px-dx*t,py-dy*t,pz-dz*t)-(ra+(rb-ra)*t);};
export const poly=(x,y,z,pts)=>{let d=9;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];d=sm(d,cp(x,y,z,a[0],a[1],a[2],b[0],b[1],b[2],a[3],b[3]),.02);}return d;};
export function mesh(f,bb,res,col){const[x0,y0,z0,x1,y1,z1]=bb,c=Math.max(x1-x0,y1-y0,z1-z0)/res,nx=Math.ceil((x1-x0)/c/4)*4,ny=Math.ceil((y1-y0)/c/4)*4,nz=Math.ceil((z1-z0)/c/4)*4,sx=nx+1,sy=ny+1,F=new Float32Array(sx*sy*(nz+1)).fill(1),id=(i,j,k)=>i+sx*(j+sy*k);
 const R=c*2*1.75*1.5;for(let k=0;k<nz;k+=4)for(let j=0;j<ny;j+=4)for(let i=0;i<nx;i+=4){const d=f(x0+(i+2)*c,y0+(j+2)*c,z0+(k+2)*c),near=Math.abs(d)<R+c;for(let c2=k;c2<=k+4;c2++)for(let b=j;b<=j+4;b++)for(let a=i;a<=i+4;a++){const q=id(a,b,c2);if(near)F[q]=f(x0+a*c,y0+b*c,z0+c2*c);else if(F[q]===1)F[q]=d>0?.99:-.99;}}
 const vi=new Int32Array(nx*ny*nz).fill(-1),P=[],I=[],vd=(i,j,k)=>i+nx*(j+ny*k);
 for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){let m=0,n=0,X=0,Y=0,Z=0;const v=[];for(let t=0;t<8;t++){const q=F[id(i+(t&1),j+(t>>1&1),k+(t>>2))];v.push(q);if(q<0)m|=1<<t;}if(m===0||m===255)continue;
  for(let a=0;a<8;a++)for(const b of[1,2,4]){if(a&b)continue;const p=v[a],q=v[a|b];if((p<0)===(q<0))continue;const t=p/(p-q);X+=(a&1)+(b===1?t:0);Y+=(a>>1&1)+(b===2?t:0);Z+=(a>>2)+(b===4?t:0);n++;}vi[vd(i,j,k)]=P.length/3;P.push(x0+(i+X/n)*c,y0+(j+Y/n)*c,z0+(k+Z/n)*c);}
 const Q=(a,b,c2,d,fl)=>{if(a<0||b<0||c2<0||d<0)return;fl?I.push(a,b,c2,a,c2,d):I.push(a,c2,b,a,d,c2);};
 for(let k=1;k<nz;k++)for(let j=1;j<ny;j++)for(let i=1;i<nx;i++){const o=F[id(i,j,k)]<0;if(o!==F[id(i+1,j,k)]<0)Q(vi[vd(i,j-1,k-1)],vi[vd(i,j,k-1)],vi[vd(i,j,k)],vi[vd(i,j-1,k)],o);if(o!==F[id(i,j+1,k)]<0)Q(vi[vd(i-1,j,k-1)],vi[vd(i-1,j,k)],vi[vd(i,j,k)],vi[vd(i,j,k-1)],o);if(o!==F[id(i,j,k+1)]<0)Q(vi[vd(i-1,j-1,k)],vi[vd(i,j-1,k)],vi[vd(i,j,k)],vi[vd(i-1,j,k)],o);}
 const N=[],C=col?[]:null,e=c*.5;for(let t=0;t<P.length;t+=3){const x=P[t],y=P[t+1],z=P[t+2];const a=f(x+e,y,z)-f(x-e,y,z),b=f(x,y+e,z)-f(x,y-e,z),d=f(x,y,z+e)-f(x,y,z-e),l=Math.hypot(a,b,d)||1;N.push(a/l,b/l,d/l);if(C)C.push(...col(x,y,z,a/l,b/l,d/l));}
 return{P,N,I,C};}
const both=(x,g)=>Math.min(g(1),g(-1));
// おすわりの狐(石像・白狐・九尾で共用) 高さ約1、正面 +z
export function foxSDF({tail=1,cat=0}={}){return(x,y,z)=>{const ax=Math.abs(x);
 let d=cp(x,y,z,0,.24,-.15,0,.50,.07,.158,.108);d=sm(d,el(x,y,z,0,.43,.10,.098,.155,.095),.06);
 d=sm(d,el(ax,y,z,.10,.165,-.13,.072,.15,.165),.035);d=sm(d,cp(ax,y,z,.125,.035,-.10,.125,.03,.075,.038,.034),.03);
 d=sm(d,cp(ax,y,z,.058,.37,.125,.060,.06,.175,.052,.030),.045);d=sm(d,el(ax,y,z,.060,.030,.205,.036,.030,.055),.02);
 for(const t of[-.014,.014])d=smx(d,-cp(ax,y,z,.060+t,.03,.25,.060+t,.045,.235,.005,.004),.006);
 d=sm(d,cp(x,y,z,0,.50,.07,0,.70,.13,.098,.070),.06);
 const hy=cat?.765:.755;d=sm(d,el(x,y,z,0,hy,.16,cat?.105:.084,cat?.088:.078,cat?.092:.094),.035);
 if(cat){d=sm(d,el(ax,y,z,.026,.735,.245,.034,.026,.028),.02);}else{d=sm(d,cp(x,y,z,0,.742,.215,0,.716,.352,.050,.019),.045);d=sm(d,el(ax,y,z,.055,.725,.15,.045,.055,.058),.035);d=sm(d,cp(ax,y,z,.030,.800,.215,.058,.79,.18,.014,.016),.02);}
 d=sm(d,sp(x,y,z,0,cat?.745:.728,cat?.272:.368,.0125),.008);
 {const ea=cat?[.070,.835,.15,.088,.935,.145]:[.052,.815,.14,.078,.965,.125];const zz=(z-ea[2])*1.9+ea[2];let e=cp(ax,y,zz,ea[0],ea[1],ea[2],ea[3],ea[4],ea[5],.040,.006)*.62;e=smx(e,-cp(ax,y,z,ea[0]+.002,ea[1]+.01,ea[2]+.030,ea[3],ea[4]-.03,ea[5]+.018,.024,.003),.01);d=sm(d,e,.022);}
 // 目のくぼみ
 d=smx(d,-cp(ax,y,z,cat?.032:.030,cat?.765:.768,cat?.262:.262,cat?.062:.056,cat?.775:.782,cat?.240:.228,.0065,.004),.008);
 d=smx(d,-cp(x,y,z,-.03,cat?.716:.706,.33,.03,cat?.716:.706,.33,.0035,.0035),.006);
 if(tail){const t=cat?[[0,.06,-.27,.04],[.08,.05,-.38,.034],[.2,.05,-.38,.03],[.26,.06,-.28,.026]]:[[0,.07,-.27,.045],[0,.10,-.40,.066],[0,.25,-.47,.082],[0,.42,-.455,.078],[0,.55,-.40,.058],[0,.64,-.42,.030],[0,.69,-.46,.008]];d=sm(d,poly(x,y,z,t),.04);}
 // 毛の流れの彫り
 const gr=Math.sin(y*95+Math.sin(ax*40)*1.2-z*60);d+=.0016*gr*(y>.3&&y<.62&&z>.0?1:.35);return d;};}
export function manekiSDF(x,y,z){const ax=Math.abs(x);let d=el(x,y,z,0,.27,0,.235,.29,.205);d=sm(d,el(ax,y,z,.13,.09,.10,.10,.09,.135),.05);d=sm(d,el(ax,y,z,.13,.045,.215,.062,.045,.065),.03);
 d=sm(d,el(x,y,z,0,.68,.015,.262,.215,.215),.05);d=sm(d,el(ax,y,z,.05,.625,.205,.062,.045,.040),.03);d=sm(d,sp(x,y,z,0,.655,.238,.016),.01);
 const zz=(z-.02)*1.6+.02;d=sm(d,cp(ax,y,zz,.15,.84,.02,.195,.985,.02,.075,.014)*.7,.03);d=smx(d,-cp(ax,y,z,.155,.84,.085,.19,.95,.06,.045,.008),.015);
 d=sm(d,cp(x,y,z,.19,.40,.09,.285,.62,.14,.075,.066),.04);d=sm(d,el(x,y,z,.285,.72,.15,.068,.085,.062),.03);d=sm(d,cp(x,y,z,-.19,.40,.09,-.10,.30,.215,.072,.062),.04);
 d=sm(d,poly(x,y,z,[[-.12,.08,-.18,.05],[-.25,.10,-.19,.05],[-.30,.22,-.14,.045]]),.03);return d;}
export const manekiCol=(x,y,z)=>{const n=Math.sin(x*9+2)*Math.cos(y*8+1)*Math.sin(z*8+.6);if(y>.80&&z>.055&&Math.abs(x)>.11&&Math.abs(x)<.21)return[.95,.42,.40];if((y>.74&&x>.04&&z<.14)||(n>.55&&y<.55))return[.98,.50,.14];if((y>.76&&x<-.10&&z<.12)||(n<-.62&&y<.6))return[.10,.08,.08];return[.97,.94,.88];};
// 龍の頭 正面 +z 長さ約1
export function dragonHeadSDF(x,y,z){const ax=Math.abs(x);let d=el(x,y,z,0,.02,-.15,.20,.185,.27);d=sm(d,cp(x,y,z,0,.035,.02,0,-.005,.46,.150,.098),.08);d=sm(d,el(x,y,z,0,.035,.50,.118,.078,.085),.04);d=sm(d,el(ax,y,z,.062,.085,.52,.034,.032,.042),.02);d=smx(d,-sp(ax,y,z,.072,.090,.560,.016),.01);
 d=sm(d,cp(ax,y,z,.085,.155,.10,.165,.165,-.10,.045,.050),.04);d=smx(d,-el(ax,y,z,.150,.095,.045,.040,.036,.055),.02);d=sm(d,sp(ax,y,z,.135,.098,.040,.036),.004);
 d=sm(d,cp(ax,y,z,.17,-.05,-.20,.25,-.02,-.36,.075,.02),.05);d=sm(d,cp(ax,y,z,.16,.05,-.24,.27,.10,-.42,.06,.01),.04);
 let j=cp(x,y,z,0,-.12,-.12,0,-.235,.36,.115,.062);j=sm(j,el(x,y,z,0,-.235,.37,.078,.040,.070),.03);j=smx(j,-cp(x,y,z,0,-.05,-.05,0,-.165,.42,.085,.050),.02);d=sm(d,j,.05);
 for(let i=0;i<5;i++){const q=.16+i*.085;d=sm(d,cp(ax,y,z,.098-.006*i,-.055,q,.094-.006*i,-.055-(i===4?.085:.045),q+.006,.014,.002),.01);d=sm(d,cp(ax,y,z,.078-.005*i,-.185-.012*i,q,.080-.005*i,-.125-.010*i-(i===4?.03:0),q,.012,.002),.01);}
 d+=.004*Math.sin(z*70)*Math.sin(y*46+ax*40)*(z<.1?1:.3);return d;}
export function kodamaSDF(x,y,z){const ax=Math.abs(x);let d=el(x,y,z,0,.19,0,.105,.17,.10);d=sm(d,el(x,y,z,0,.43,.005,.155,.135,.14),.05);d=sm(d,cp(ax,y,z,.085,.26,.02,.155,.17,.05,.034,.026),.03);d=sm(d,el(ax,y,z,.055,.03,.03,.045,.035,.06),.03);return d;}
export function kappaSDF(x,y,z){const ax=Math.abs(x);let d=el(x,y,z,0,.50,0,.20,.17,.18);d=sm(d,el(x,y,z,0,.44,.17,.085,.045,.085),.04);d=sm(d,el(x,y,z,0,.13,-.02,.20,.26,.17),.07);d=sm(d,cp(ax,y,z,.16,.24,.02,.27,.06,.14,.05,.04),.03);const sh=el(x,y,z,0,.14,-.14,.235,.27,.13);d=sm(d,sh+.006*Math.cos(x*55)*Math.cos(y*48),.015);d=smx(d,-el(x,y,z,0,.68,0,.11,.035,.11),.01);return d;}
export function tanukiSDF(x,y,z){const ax=Math.abs(x);let d=el(x,y,z,0,.30,0,.215,.27,.19);d=sm(d,el(x,y,z,0,.28,.06,.19,.21,.17),.03);d=sm(d,el(ax,y,z,.12,.05,.07,.075,.055,.11),.03);d=sm(d,el(x,y,z,0,.67,.02,.165,.145,.145),.05);d=sm(d,el(x,y,z,0,.635,.155,.062,.048,.06),.03);d=sm(d,sp(x,y,z,0,.655,.212,.02),.01);d=sm(d,cp(ax,y,z,.115,.77,.01,.14,.85,.0,.045,.022),.02);d=sm(d,cp(ax,y,z,.18,.45,.04,.20,.26,.16,.055,.045),.03);d=sm(d,poly(x,y,z,[[0,.08,-.17,.06],[0,.12,-.28,.085],[0,.26,-.34,.06],[0,.33,-.35,.02]]),.04);return d;}
