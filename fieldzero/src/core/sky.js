import * as THREE from 'three';

// 空(グラデーション+太陽+流れる雲)。同じものを環境光の元にも使う。
export function makeSky(env) {
  const u = {
    zenith: { value: env.zenith.clone() }, horizon: { value: env.horizon.clone() }, ground: { value: env.ground.clone() },
    sunDir: { value: env.sunDir.clone() }, sunColor: { value: env.sunColor.clone() },
    cloud: { value: env.cloud ?? 0.45 }, time: { value: 0 }, cloudColor: { value: (env.cloudColor || new THREE.Color(1.15, 1.13, 1.1)).clone() }, disk: { value: env.disk ?? 1 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
    fragmentShader: `
      varying vec3 d; uniform vec3 zenith,horizon,ground,sunDir,sunColor,cloudColor; uniform float cloud,time,disk;
      float h(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*n(p); p=mat2(1.7,1.2,-1.2,1.7)*p+3.1; a*=.5; } return s; }
      void main(){
        vec3 v=normalize(d); float y=v.y;
        vec3 c=mix(horizon,zenith,pow(clamp(y,0.,1.),0.55));
        float sd=max(dot(v,sunDir),0.);
        c+=sunColor*(pow(sd,6.)*0.18+pow(sd,80.)*0.5)*disk;
        c+=sunColor*smoothstep(0.99945,0.99975,sd)*18.*disk;
        if(y>0.0){
          vec2 p=v.xz/(y+0.12)*1.35+vec2(time*0.006,time*0.002);
          float q=fbm(p*1.3);
          float m=smoothstep(1.02-cloud*1.05,1.22-cloud*0.75,fbm(p+q*0.9));
          float m2=smoothstep(1.02-cloud*1.05,1.22-cloud*0.75,fbm(p+q*0.9+sunDir.xz*0.09));
          float shade=clamp(1.-(m2-0.25)*0.75,0.45,1.15);
          vec3 cc=cloudColor*(0.55+0.45*shade)+sunColor*pow(sd,8.)*0.45*(1.-m*0.6)*disk;
          c=mix(c,cc,m*smoothstep(0.0,0.14,y)*0.95);
        }
        c=mix(c,ground,smoothstep(0.0,-0.12,y));
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), mat);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  mesh.userData.uniforms = u;
  return mesh;
}

export function envFromSky(renderer, env) {
  const s = new THREE.Scene();
  const sky = makeSky({ ...env, disk: 0.25 });
  s.add(sky);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0.02, 0.1, 500);
  pm.dispose(); sky.geometry.dispose(); sky.material.dispose();
  return rt;
}

// 屋内用の環境光:暗い箱と発光する照明パネル
export function envFromRoom(renderer, { wall = 0x55585c, floor = 0x33302c, ceil = 0x2a2c30, panels = [], intensity = 1 } = {}) {
  const s = new THREE.Scene();
  const mk = (c, side = THREE.BackSide) => new THREE.MeshBasicMaterial({ color: c, side });
  const box = new THREE.Mesh(new THREE.BoxGeometry(12, 6, 12), [mk(wall), mk(wall), mk(ceil), mk(floor), mk(wall), mk(wall)]);
  s.add(box);
  for (const p of panels) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), new THREE.MeshBasicMaterial({ color: new THREE.Color(p.color).multiplyScalar(p.power * intensity), side: THREE.DoubleSide }));
    m.position.fromArray(p.pos); m.lookAt(0, 0, 0); s.add(m);
  }
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0.04, 0.1, 100);
  pm.dispose();
  s.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  return rt;
}
