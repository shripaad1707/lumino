// Leather grain, grown in the graphics card when the page opens: nothing to download, and sharp however close the camera gets.
import * as THREE from 'three';

const QUAD = 'out vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const GRAIN = `precision highp float;in vec2 v;out vec4 o;
uvec2 h(uvec2 q){q=q*1664525u+1013904223u;q.x+=q.y*1664525u;q.y+=q.x*1664525u;q^=q>>16u;q.x+=q.y*1664525u;q.y+=q.x*1664525u;q^=q>>16u;return q;}
vec2 r(ivec2 c,ivec2 n,uint s){c=((c%n)+n)%n;return vec2(h(uvec2(c)+uvec2(s*131u,s*57u))>>8u)/16777216.;}
float vn(vec2 p,ivec2 n,uint s){vec2 q=p*vec2(n),f=fract(q);ivec2 c=ivec2(floor(q));f=f*f*(3.-2.*f);return mix(mix(r(c,n,s).x,r(c+ivec2(1,0),n,s).x,f.x),mix(r(c+ivec2(0,1),n,s).x,r(c+ivec2(1,1),n,s).x,f.x),f.y);}
// worn folds inside each pebble, slanted the same way
float wrinkle(vec2 p,ivec2 n,uint s){float a=vn(vec2(p.x+p.y,p.y),n,s);a=1.-abs(2.*a-1.);return a*a*a;}
// one layer of hide: long creases running in rows, cut by short slanted ones. returns height, crease, place in the pebble (from its left and top edge)
vec4 hide(vec2 p,ivec2 n,uint s,float slant,float soft){
 float y=p.y*float(n.y)+.30*(vn(p,ivec2(n.x/3+1,n.y/4+1),s)-.5)*2.+.26*(vn(p,ivec2(n.x*2,n.y),s+1u)-.5)+.12*(vn(p,ivec2(n.x*7,n.y*3),s+9u)-.5);
 float i=floor(y),fy=y-i;ivec2 row=ivec2(0,int(i));vec2 q=r(row,ivec2(1,n.y),s+2u);
 float x=p.x*float(n.x)+q.x*7.-fy*slant+.36*(vn(vec2(p.x,q.y),ivec2(n.x,97),s+3u)-.5)*2.+.16*(vn(p,ivec2(n.x*3,n.y*2),s+4u)-.5);
 float j=floor(x),fx=x-j;float cut=mix(.72,1.,r(ivec2(int(j),int(i)),n,s+5u).x),line=mix(.46,1.,vn(p,ivec2(n.x,n.y),s+6u)); // how deep each crease goes
 float top=fy,left=1.-fx,bot=1.-fy,right=fx; // on the camera the texture runs down and to the left
 float up=mix(1.,smoothstep(0.,.23*soft,top),line)*mix(1.,smoothstep(0.,.17*soft,left),cut),dn=mix(1.,smoothstep(0.,.10*soft,bot),line)*mix(1.,smoothstep(0.,.06*soft,right),cut);
 float slope=1.-.62*smoothstep(.12,1.05,top)-.24*smoothstep(.10,1.,left); // tilted away from the light, so only the upper left edge shines
 float edge=max(.62*smoothstep(.07,.13,top)*(1.-smoothstep(.13,.27,top))*line,.85*smoothstep(.05,.10,left)*(1.-smoothstep(.10,.19,left))*cut)*dn;return vec4(up*dn*slope,min(up,dn),edge,top);}
void main(){vec2 p=v;
 vec2 w=vec2(vn(p,ivec2(6),1u)+.5*vn(p,ivec2(17),2u),vn(p,ivec2(6),3u)+.5*vn(p,ivec2(17),4u))-.75;p+=w*vec2(.010,.004);
 vec4 A=hide(p,ivec2(17,30),31u,.72,1.),B=hide(p+w*.01+.37,ivec2(41,58),47u,.8,1.5);
 float r1=wrinkle(p+w*.01,ivec2(38,130),13u),r2=wrinkle(p,ivec2(120,280),16u),fine=vn(p,ivec2(430),8u),mid=vn(p,ivec2(80,130),18u);
 float h=A.x*.80+B.x*.13*A.y-(r1*.15+r2*.075)*A.y+(mid-.5)*.08+fine*.030+.08*vn(p,ivec2(8),6u);
 float tone=clamp(.40+A.x*.26+B.x*.07-r1*.12-r2*.07+.15*(vn(p,ivec2(9),7u)-.5)+.14*(mid-.5)+.12*(fine-.5),0.,1.);
 o=vec4(h,tone,mix(.0,1.,A.y)*mix(.80,1.,B.y),clamp(A.z*(.10+1.35*vn(p,ivec2(31,70),21u))*(.5+fine),0.,1.));}`;
const SLOPE = `precision highp float;in vec2 v;layout(location=0) out vec4 o;uniform sampler2D t;uniform float px,k;uniform int mode;
void main(){vec2 e=vec2(px,0.);if(mode==1){o=vec4(clamp(texture(t,v).r,0.,1.),texture(t,v).gba);return;}
 float l=texture(t,v-e.xy).r,r=texture(t,v+e.xy).r,d=texture(t,v-e.yx).r,u=texture(t,v+e.yx).r;vec3 n=normalize(vec3((l-r)*k,(d-u)*k,1.));o=vec4(n*.5+.5,1.);}`;

export async function leather(gl, size = 2048) {
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  const wrap = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false };
  const pass = (rt, fragmentShader, uniforms = {}) => { quad.material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QUAD, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false }); const old = gl.getRenderTarget(); gl.setRenderTarget(rt); gl.render(scene, cam); gl.setRenderTarget(old); quad.material.dispose(); };
  const field = new THREE.WebGLRenderTarget(size, size, { ...wrap, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const out = () => { const r = new THREE.WebGLRenderTarget(size, size, { ...wrap, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); r.texture.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy()); return r; };
  const normal = out(), tone = out(), u = { t: { value: field.texture }, px: { value: 1 / size }, k: { value: size / 2048 * 19 }, mode: { value: 0 } };
  // the grain is the heavy part: draw it in sixteen tiles, one per frame, so the opening animation never stutters
  { const n = 4, w = size / n; field.scissorTest = true; quad.material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QUAD, fragmentShader: GRAIN, depthTest: false, depthWrite: false, toneMapped: false });
    for (let i = 0; i < n * n; i++) { field.scissor.set((i % n) * w, Math.floor(i / n) * w, w, w); const old = gl.getRenderTarget(), clear = gl.autoClear; gl.autoClear = false; gl.setRenderTarget(field); gl.render(scene, cam); gl.setRenderTarget(old); gl.autoClear = clear; if (i % 2) await new Promise(requestAnimationFrame); }
    field.scissorTest = false; quad.material.dispose(); }
  pass(normal, SLOPE, u); pass(tone, SLOPE, { ...u, mode: { value: 1 } }); field.dispose(); quad.geometry.dispose();
  return { normal: normal.texture, tone: tone.texture, normalTarget: normal, toneTarget: tone };
}
