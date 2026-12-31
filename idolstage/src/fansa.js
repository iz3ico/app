// ファンサ: ウインク・手を振る・投げキス。向いている方向の席だけが応える。自分の体は描かず、光の粒で見せる
import * as THREE from 'three';
import { U, mat } from './glsl.js';
export const FS = 3;
// 幅(横の半角) 届く距離 反応の長さ 声の数
export const KIND = [{ n: 'ウインク', hw: .22, far: 45, dur: 4.2, v: 7, life: 1.7 }, { n: '手を振る', hw: .52, far: 125, dur: 4.6, v: 13, life: 2.3 }, { n: '投げキス', hw: .29, far: 55, dur: 5, v: 9, life: 2.4 }];
export const SPEED = 40;
// 席がその方向に入っているか(シェーダーの fansa() と同じ式)
export function aimed(c, s) { const K = KIND[c.k], dx = s[0] - c.x, dz = s[2] - c.z, d = Math.hypot(dx, dz); if (d > K.far * .9 || d < .3) return false;
  if ((dx * -Math.sin(c.yaw) + dz * -Math.cos(c.yaw)) / d < Math.cos(K.hw * .9)) return false; return Math.abs(Math.atan2(s[1] + 1.5 - c.y, d) - c.pit) < .45 + .6 * Math.max(0, 1 - d / 8); }
export function buildFansa(lite) {
  const N = lite ? 46 : 80, q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position);
  const a = new Float32Array(N * 4); for (let i = 0; i < N; i++) a.set([i / N, Math.random(), Math.random(), Math.random()], i * 4); g.setAttribute('iR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N;
  const group = new THREE.Group(), slot = []; let at = 0;
  for (let i = 0; i < FS; i++) { const u = { uO: { value: new THREE.Vector3() }, uD: { value: new THREE.Vector3(0, 0, 0) } }, m = mat({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide,
    vertexShader: /* glsl */`in vec4 iR;uniform vec3 uO,uD;out vec2 vU;out float vA;flat out float vK,vL;   // uD: 向き 上下 種類 / 時刻は uFb
void main(){int I=${i};float t=uT-uFb[I].x,k=uD.z;vK=k;vU=position.xy;bool lead=iR.x<.001&&k!=1.;vL=lead?1.:0.;
 float yaw=uD.x,life=k==0.?1.3:k==1.?1.4:1.9,t0=lead?0.:iR.x*(k==1.?.95:.42)+.03,x=t-t0;vec2 off=vec2(0.);float sz,dist;
 if(k==1.){float sw=sin(iR.x*12.566*1.5);yaw-=sw*.46;off.y=.06+.20*cos(sw*1.5)+(iR.y-.5)*.12;off.x=(iR.z-.5)*.1;dist=1.0+x*(1.2+7.*x)*(.7+.6*iR.w);sz=.013+.024*iR.w*iR.w;off*=1.+x*2.5;}
 else{dist=.95+x*(k==0.?3.+13.*x:1.6+7.*x)*(lead?1.:.72+.3*iR.w);float a=iR.y*6.283+x*(k==0.?1.:3.),r=lead?0.:(.03+.20*iR.z)*(.4+x*1.8);off=vec2(cos(a),sin(a))*r;sz=lead?(k==0.?.115:.10)*(1.+x*1.6):.010+.026*iR.w;if(k==2.)off.y+=.10*sin(x*5.+iR.y*6.)*x;}
 vec3 d=vec3(-sin(yaw)*cos(uD.y),sin(uD.y),-cos(yaw)*cos(uD.y)),X=vec3(cos(yaw),0.,-sin(yaw)),Y=cross(X,d);
 vec3 c=uO+d*dist+X*off.x+Y*off.y;
 vA=smoothstep(0.,.10,x)*smoothstep(life,life*.45,x)*step(0.,x);float tw=lead?1.:.55+.45*sin(uT*(14.+9.*iR.w)+iR.y*40.);vA*=tw;
 vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),W=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);float ro=k==2.?(lead?.12*sin(x*7.):(iR.z-.5)*1.2):lead?x*1.1:0.;vec2 p=mat2(cos(ro),-sin(ro),sin(ro),cos(ro))*position.xy*sz*(k==2.?1.:1.8);
 gl_Position=vA<.004?vec4(9.,9.,9.,1.):projectionMatrix*viewMatrix*vec4(c+R*p.x+W*p.y,1.);}`,
    fragmentShader: /* glsl */`in vec2 vU;in float vA;flat in float vK,vL;
float heart(vec2 p){p=p*.62+vec2(0.,.55);p.x=abs(p.x);if(p.y+p.x>1.)return length(p-vec2(.25,.75))-.3536;vec2 a=p-vec2(0.,1.),b=p-.5*max(p.x+p.y,0.);return sqrt(min(dot(a,a),dot(b,b)))*sign(p.x-p.y);}
void main(){float e,co;if(vK==2.){float h=heart(vU);e=smoothstep(.02,-.03,h)*(.55+.45*smoothstep(-.02,-.30,h))+.18*exp(-max(h,0.)*9.)*smoothstep(1.,.75,length(vU));co=smoothstep(-.10,.0,h)*smoothstep(.03,.0,h);}
 else{vec2 p=abs(vU);float s=pow(max(0.,1.-pow(p.x,.5)-pow(p.y,.5)+.02),1.)*2.6;float r=length(vU);co=smoothstep(.16,.0,r);e=min(s,1.4)+co*1.2+.10*exp(-r*r*7.);e*=smoothstep(1.,.8,r);}
 outC=vec4((mix(uMain,uPen,.5)*e*2.6+uWhite*(co*1.7+e*.35))*vA,1.);}` }), o = new THREE.Mesh(g, m); o.frustumCulled = false; o.visible = false; o.userData.noReflect = true; o.renderOrder = 9; group.add(o); slot.push({ o, u, end: 0 }); }
  return { group, cast(k, p, yaw, pit, ey) { const i = at++ % FS, s = slot[i], K = KIND[k], T = U.uT.value; s.u.uO.value.copy(p); s.u.uD.value.set(yaw, ey, k); s.o.visible = true; s.end = T + K.life + .8; U.uFa.value[i].set(p.x, p.y, p.z, yaw); U.uFb.value[i].set(T, pit, K.far, k); return { k, x: p.x, y: p.y, z: p.z, yaw, pit }; },
    clear() { for (const [i, s] of slot.entries()) { s.o.visible = false; U.uFb.value[i].z = 0; } }, update() { for (const s of slot) if (s.o.visible && U.uT.value > s.end) s.o.visible = false; } };
}
