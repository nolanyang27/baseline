// One transformer layer, in WebAssembly with SIMD. Built with:
//   clang --target=wasm32 -O3 -msimd128 -fno-builtin -mbulk-memory -nostdlib -Wl,--no-entry -Wl,--export-dynamic -Wl,--export=__heap_base -Wl,--import-memory -o kernel.wasm kernel.c
#include <wasm_simd128.h>
#define EXPORT __attribute__((visibility("default")))
typedef float f32;
static inline f32 sum4(v128_t v) { return wasm_f32x4_extract_lane(v,0)+wasm_f32x4_extract_lane(v,1)+wasm_f32x4_extract_lane(v,2)+wasm_f32x4_extract_lane(v,3); }
static inline f32 dot(const f32*a,const f32*b,int n){
  v128_t s=wasm_f32x4_splat(0),t=s,u=s,w=s; int i=0;
  for(;i+16<=n;i+=16){
    s=wasm_f32x4_add(s,wasm_f32x4_mul(wasm_v128_load(a+i),wasm_v128_load(b+i)));
    t=wasm_f32x4_add(t,wasm_f32x4_mul(wasm_v128_load(a+i+4),wasm_v128_load(b+i+4)));
    u=wasm_f32x4_add(u,wasm_f32x4_mul(wasm_v128_load(a+i+8),wasm_v128_load(b+i+8)));
    w=wasm_f32x4_add(w,wasm_f32x4_mul(wasm_v128_load(a+i+12),wasm_v128_load(b+i+12)));
  }
  f32 r=sum4(wasm_f32x4_add(wasm_f32x4_add(s,t),wasm_f32x4_add(u,w)));
  for(;i<n;i++) r+=a[i]*b[i];
  return r;
}
// e^x for x<=0, good to about 1 part in 10 million
static inline f32 expf0(f32 x){
  if(x<-60.f) return 0.f;
  f32 k=__builtin_floorf(x*1.44269504f+.5f); x-=k*.693359375f; x-=k*-2.12194440e-4f;
  f32 p=1.f+x*(1.f+x*(.5f+x*(1.6666667e-1f+x*(4.1666668e-2f+x*(8.3333333e-3f+x*1.3888889e-3f)))));
  union{int i;f32 f;}u; u.i=((int)k+127)<<23; return p*u.f;
}
EXPORT void linear(f32*out,const f32*x,const f32*W,const f32*b,int L,int in,int on){
  for(int l=0;l<L;l++) for(int o=0;o<on;o++) out[l*on+o]=dot(x+l*in,W+o*in,in)+b[o];
}
EXPORT void norm(f32*out,const f32*x,const f32*g,const f32*b,int L,int d){
  for(int l=0;l<L;l++){ const f32*p=x+l*d; f32 m=0,v=0; for(int i=0;i<d;i++) m+=p[i]; m/=d; for(int i=0;i<d;i++){f32 q=p[i]-m;v+=q*q;} v=1.f/__builtin_sqrtf(v/d+1e-5f); for(int i=0;i<d;i++) out[l*d+i]=(p[i]-m)*v*g[i]+b[i]; }
}
// w points at: norm1 g,b; qkv W,b; out W,b; norm2 g,b; ffn1 W,b; ffn2 W,b. t is scratch: L*(3d + d + d + max(f,d)) + 2*L*d + L
EXPORT void layer(f32*x,const f32*w,const f32*cs,const f32*sn,f32*t,int L,int d,int h,int f){
  int dh=d/h,hh=dh/2; const f32*g1=w,*b1=g1+d,*Wq=b1+d,*bq=Wq+3*d*d,*Wo=bq+3*d,*bo=Wo+d*d,*g2=bo+d,*b2=g2+d,*Wa=b2+d,*ba=Wa+f*d,*Wb=ba+f,*bb=Wb+d*f;
  f32*n=t,*q=n+L*d,*y=q+3*L*d,*Q=y+L*d,*K=Q+L*dh,*V=K+L*dh,*a=V+L*dh; f32 sc=1.f/__builtin_sqrtf((f32)dh);
  norm(n,x,g1,b1,L,d); linear(q,n,Wq,bq,L,d,3*d);
  for(int k=0;k<h;k++){
    for(int l=0;l<L;l++){ const f32*p=q+l*3*d+k*dh; for(int i=0;i<hh;i++){ f32 c=cs[l*hh+i],s=sn[l*hh+i];
        Q[l*dh+i]=(p[i]*c-p[i+hh]*s)*sc; Q[l*dh+hh+i]=(p[i]*s+p[i+hh]*c)*sc; const f32*r=p+d; K[l*dh+i]=r[i]*c-r[i+hh]*s; K[l*dh+hh+i]=r[i]*s+r[i+hh]*c; }
      for(int i=0;i<dh;i++) V[l*dh+i]=p[2*d+i]; }
    for(int l=0;l<L;l++){ f32 m=-1e30f; for(int j=0;j<L;j++){ a[j]=dot(Q+l*dh,K+j*dh,dh); if(a[j]>m)m=a[j]; }
      f32 z=0; for(int j=0;j<L;j++){ a[j]=expf0(a[j]-m); z+=a[j]; } z=1.f/z;
      f32*o=y+l*d+k*dh; for(int i=0;i<dh;i++) o[i]=0;
      for(int j=0;j<L;j++){ f32 e=a[j]*z; if(e<1e-7f) continue; v128_t ev=wasm_f32x4_splat(e); const f32*v=V+j*dh; int i=0; for(;i+4<=dh;i+=4) wasm_v128_store(o+i,wasm_f32x4_add(wasm_v128_load(o+i),wasm_f32x4_mul(ev,wasm_v128_load(v+i)))); for(;i<dh;i++) o[i]+=e*v[i]; } }
  }
  linear(n,y,Wo,bo,L,d,d); for(int i=0;i<L*d;i++) x[i]+=n[i];
  norm(n,x,g2,b2,L,d); linear(q,n,Wa,ba,L,d,f); for(int i=0;i<L*f;i++) if(q[i]<0) q[i]=0;
  linear(n,q,Wb,bb,L,f,d); for(int i=0;i<L*d;i++) x[i]+=n[i];
}
