'use strict';
/* GOLDEN HORIZON — fixed-camera cinematic grassland. Raw WebGL2, no libraries. */
const PI=Math.PI,TAU=PI*2,D2R=PI/180;
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,sstep=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
function RNG(seed){let a=seed>>>0;const f=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};f.r=(a,b)=>a+(b-a)*f();return f}
/* 2D gradient noise */
const PERM=new Uint8Array(512),GX=new Float32Array(256),GY=new Float32Array(256);
{const r=RNG(1907);for(let i=0;i<256;i++){PERM[i]=i;const a=r()*TAU;GX[i]=Math.cos(a);GY[i]=Math.sin(a)}for(let i=255;i>0;i--){const j=r()*(i+1)|0;const t=PERM[i];PERM[i]=PERM[j];PERM[j]=t}for(let i=0;i<256;i++)PERM[256+i]=PERM[i]}
function noise2(x,y){const X=Math.floor(x),Y=Math.floor(y),fx=x-X,fy=y-Y,a=X&255,b=Y&255,u=fx*fx*fx*(fx*(fx*6-15)+10),v=fy*fy*fy*(fy*(fy*6-15)+10);
  const g=(i,j,dx,dy)=>{const h=PERM[PERM[i]+j];return GX[h]*dx+GY[h]*dy};
  const n0=g(a,b,fx,fy),n1=g(a+1,b,fx-1,fy),n2=g(a,b+1,fx,fy-1),n3=g(a+1,b+1,fx-1,fy-1);
  return (n0+(n1-n0)*u+((n2+(n3-n2)*u)-(n0+(n1-n0)*u))*v)*1.45}

/* ---------- camera & sun ---------- */
const TANH=Math.tan(36.5*D2R),TANV=TANH*9/16,YH=-0.13;
const SUN_AZ=21*D2R,SUN_EL=5.4*D2R;
const dirAE=(az,el)=>[Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el)];
const SUN=dirAE(SUN_AZ,SUN_EL);

/* ---------- GL helpers ---------- */
let gl,canvas;
function initGL(c){canvas=c;gl=c.getContext('webgl2',{antialias:false,alpha:false,depth:false,stencil:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
  if(!gl)throw new Error('WebGL2 が使えません');
  if(!gl.getExtension('EXT_color_buffer_float'))throw new Error('浮動小数点の描画先が使えません');
  gl.getExtension('OES_texture_float_linear')}
function sh(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const l=gl.getShaderInfoLog(s);console.error(src.split('\n').map((x,i)=>(i+1)+' '+x).join('\n'));throw new Error('shader: '+l)}return s}
function prog(vs,fs,defs=''){const p=gl.createProgram(),head='#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;\n'+defs;
  gl.attachShader(p,sh(gl.VERTEX_SHADER,head+vs));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,head+fs));gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error('link: '+gl.getProgramInfoLog(p));
  const U={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const u=gl.getActiveUniform(p,i);U[u.name.replace('[0]','')]={loc:gl.getUniformLocation(p,u.name),type:u.type}}
  return{p,U}}
function use(P,vals){gl.useProgram(P.p);let unit=0;for(const k in P.U){const u=P.U[k],v=vals[k];if(v===undefined)continue;
  switch(u.type){case gl.FLOAT:if(v.length)gl.uniform1fv(u.loc,v);else gl.uniform1f(u.loc,v);break;
    case gl.FLOAT_VEC2:gl.uniform2fv(u.loc,v);break;case gl.FLOAT_VEC3:gl.uniform3fv(u.loc,v);break;case gl.FLOAT_VEC4:gl.uniform4fv(u.loc,v);break;
    case gl.FLOAT_MAT4:gl.uniformMatrix4fv(u.loc,false,v);break;case gl.INT:case gl.BOOL:gl.uniform1i(u.loc,v);break;
    case gl.SAMPLER_2D:case gl.SAMPLER_3D:gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(u.type===gl.SAMPLER_3D?gl.TEXTURE_3D:gl.TEXTURE_2D,v);gl.uniform1i(u.loc,unit);unit++;break}}}
function tex2D(w,h,ifmt,fmt,type,data,filter,wrap){const t=gl.createTexture();gl.activeTexture(gl.TEXTURE15);gl.bindTexture(gl.TEXTURE_2D,t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,ifmt,w,h,0,fmt,type,data);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter||gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter===gl.NEAREST?gl.NEAREST:gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap||gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap||gl.CLAMP_TO_EDGE);return t}
function target(w,h,ifmt=null){ifmt=ifmt||gl.RGBA16F;const t=tex2D(w,h,ifmt,ifmt===gl.R16F?gl.RED:gl.RGBA,gl.HALF_FLOAT,null);
  const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{f,t,w,h}}
function freeTarget(r){if(!r)return;gl.deleteFramebuffer(r.f);gl.deleteTexture(r.t)}
/* multisampled FBO with n colour attachments + depth */
function msaaFBO(w,h,n,samples){const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);const rbs=[],bufs=[];
  for(let i=0;i<n;i++){const r=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,r);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,gl.RGBA16F,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.RENDERBUFFER,r);rbs.push(r);bufs.push(gl.COLOR_ATTACHMENT0+i)}
  const d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);rbs.push(d);
  gl.drawBuffers(bufs);const st=gl.checkFramebufferStatus(gl.FRAMEBUFFER);if(st!==gl.FRAMEBUFFER_COMPLETE)throw new Error('MSAA FBO '+st.toString(16));
  return{f,rbs,w,h,free(){gl.deleteFramebuffer(f);rbs.forEach(r=>gl.deleteRenderbuffer(r))}}}
function resolve(src,att,dst){gl.bindFramebuffer(gl.READ_FRAMEBUFFER,src.f);gl.readBuffer(gl.COLOR_ATTACHMENT0+att);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,dst.f);gl.blitFramebuffer(0,0,src.w,src.h,0,0,dst.w,dst.h,gl.COLOR_BUFFER_BIT,gl.NEAREST)}
const FSVS=`out vec2 vUv;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
let emptyVAO;
function fsTri(){gl.bindVertexArray(emptyVAO);gl.drawArrays(gl.TRIANGLES,0,3)}
