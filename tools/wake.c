/* Computes js/wake.js: flow over a cylinder by the lattice Boltzmann method. In this folder:
     gcc -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp wake.c -o wake -lm
     ./wake 32 100 .08 160 120 16 26 20 a3      (writes a3.bin with the snapshots and a3.txt with t, CD, CL)
     python3 wake.py a3.bin a3.txt              (writes ../js/wake.js) */
// D2Q9 TRT, deviations from the rest state in single precision, Bouzidi walls, absorbing layers on every side.  D Re u0 T t0 up down half name
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
typedef float R;
static const int ex[9]={0,1,0,-1,0,1,-1,-1,1},ey[9]={0,0,1,0,-1,1,1,-1,-1},op[9]={0,3,4,1,2,7,8,5,6};static const R w[9]={4.f/9,1.f/9,1.f/9,1.f/9,1.f/9,1.f/36,1.f/36,1.f/36,1.f/36};
int main(int c,char**v){int D=atoi(v[1]);double Re=atof(v[2]),u0=atof(v[3]),T=atof(v[4]),t0=atof(v[5]);int up=atoi(v[6]),dn=atoi(v[7]),hf=atoi(v[8]);char nm[99];
 int NX=((up+dn)*D+15)/16*16,NY=2*hf*D+1;double cx=up*D,cy=hf*D,rad=D/2.;double nu=u0*D/Re,tp=3*nu+.5;R wm=1/(.25/(tp-.5)+.5);long n=(long)NX*NY;
 R*f=aligned_alloc(64,9*n*4+64),*g=aligned_alloc(64,9*n*4+64),*sg=aligned_alloc(64,n*4+64),*so=aligned_alloc(64,n*4+64),*wpp=aligned_alloc(64,n*4+64);
 #define I(k,x,y) ((long)(k)*n+(long)(y)*NX+(x))
 double Ls=8*D;for(int y=0;y<NY;y++)for(int x=0;x<NX;x++){double a=fmax(0,1-x/(Ls*.75)),b=fmax(0,fmax(1-y/Ls,1-(NY-1-y)/Ls)),o=fmax(0,1-(NX-1-x)/Ls),m=fmax(a,b);long i=(long)y*NX+x;sg[i]=.03*m*m;so[i]=.03*o*o;wpp[i]=1/(tp+.3*o*o);}
 int nb=0;int*bx=malloc(8e5),*by=malloc(8e5),*bk=malloc(8e5);R*bq=malloc(8e5),*fb=malloc(8e5);
 #define SOL(x,y) (((x)-cx)*((x)-cx)+((y)-cy)*((y)-cy)<=rad*rad)
 for(int y=cy-D;y<=cy+D;y++)for(int x=cx-D;x<=cx+D;x++)if(!SOL(x,y))for(int k=1;k<9;k++)if(SOL(x+ex[k],y+ey[k])){double dx=x-cx,dy=y-cy,a=ex[k]*ex[k]+ey[k]*ey[k],b=dx*ex[k]+dy*ey[k];bx[nb]=x;by[nb]=y;bk[nb]=k;bq[nb++]=(-b-sqrt(b*b-a*(dx*dx+dy*dy-rad*rad)))/a;}
 #pragma omp parallel for
 for(int y=0;y<NY;y++)for(int x=0;x<NX;x++){double X=(x-cx)/D,Y=(y-cy)/D,ux=SOL(x,y)?0:u0,uy=SOL(x,y)?0:.05*u0*exp(-(X-2)*(X-2)-Y*Y);for(int k=0;k<9;k++){double e=ex[k]*ux+ey[k]*uy;f[I(k,x,y)]=w[k]*(3*e+4.5*e*e-1.5*(ux*ux+uy*uy));}}
 R E0[9];for(int k=0;k<9;k++){double e=ex[k]*u0;E0[k]=w[k]*(3*e+4.5*e*e-1.5*u0*u0);}
 long steps=(long)(T*D/u0),every=(long)(.5*D/u0+.5);char p1[120],p2[120];sprintf(p1,"%s.bin",v[9]);sprintf(p2,"%s.txt",v[9]);FILE*o=fopen(p1,"wb"),*h=fopen(p2,"w");R U0=u0;
 for(long it=0;it<steps;it++){
  #pragma omp parallel for schedule(static)
  for(int y=0;y<NY;y++){long j=(long)y*NX;R*a0=f+j,*a1=a0+n,*a2=a1+n,*a3=a2+n,*a4=a3+n,*a5=a4+n,*a6=a5+n,*a7=a6+n,*a8=a7+n,*b0=g+j,*b1=b0+n,*b2=b1+n,*b3=b2+n,*b4=b3+n,*b5=b4+n,*b6=b5+n,*b7=b6+n,*b8=b7+n,*S=sg+j,*O=so+j,*WP=wpp+j;
   #pragma omp simd
   for(int x=0;x<NX;x++){R q0=a0[x],q1=a1[x],q2=a2[x],q3=a3[x],q4=a4[x],q5=a5[x],q6=a6[x],q7=a7[x],q8=a8[x],d=q0+q1+q2+q3+q4+q5+q6+q7+q8,r=1+d,ux=(q1+q5+q8-q3-q6-q7)/r,uy=(q2+q5+q6-q4-q7-q8)/r;
    R s=S[x],od=O[x];/* absorbing: change of density and momentum by the layer */ R dn_=-(s+od)*d,wp=WP[x],uu=1.f-1.5f*(ux*ux+uy*uy);
    #define PAIR(W,e,qa,qb,ba,bb) {R ee=(e),sy=W*(r*(uu+4.5f*ee*ee)-1.f),as=W*r*3.f*ee,A=wp*(.5f*(qa+qb)-sy),B=wm*(.5f*(qa-qb)-as);ba=qa-A-B;bb=qb-A+B;}
    R o1,o2,o3,o4,o5,o6,o7,o8,o0=q0-wp*(q0-(4.f/9)*(r*uu-1.f));PAIR(1.f/9,ux,q1,q3,o1,o3)PAIR(1.f/9,uy,q2,q4,o2,o4)PAIR(1.f/36,ux+uy,q5,q7,o5,o7)PAIR(1.f/36,uy-ux,q6,q8,o6,o8)
    R mx=s*(U0-ux)*3.f,my=-s*uy*3.f;
    b0[x]=o0+(4.f/9)*dn_;b1[x]=o1+(1.f/9)*(dn_+mx);b2[x]=o2+(1.f/9)*(dn_+my);b3[x]=o3+(1.f/9)*(dn_-mx);b4[x]=o4+(1.f/9)*(dn_-my);b5[x]=o5+(1.f/36)*(dn_+mx+my);b6[x]=o6+(1.f/36)*(dn_-mx+my);b7[x]=o7+(1.f/36)*(dn_-mx-my);b8[x]=o8+(1.f/36)*(dn_+mx-my);}}
  double Fx=0,Fy=0;for(int j=0;j<nb;j++){int k=bk[j],x=bx[j],y=by[j];R q=bq[j],a=g[I(k,x,y)],b=g[I(k,x-ex[k],y-ey[k])],z=g[I(op[k],x,y)];/* deviations: w cancels, the weights of the interpolation sum to 1 */fb[j]=q<.5f?2*q*a+(1-2*q)*b:a/(2*q)+(1-1/(2*q))*z;Fx+=ex[k]*(double)(a+fb[j]);Fy+=ey[k]*(double)(a+fb[j]);}
  #pragma omp parallel for schedule(static) collapse(2)
  for(int k=0;k<9;k++)for(int y=0;y<NY;y++){int Y=y-ey[k];if(Y<0||Y>=NY)continue;int a=ex[k]>0,b=ex[k]<0?NX-1:NX;memcpy(&f[I(k,a,y)],&g[I(k,a-ex[k],Y)],(b-a)*sizeof(R));}
  for(int j=0;j<nb;j++)f[I(op[bk[j]],bx[j],by[j])]=fb[j];
  for(int k=0;k<9;k++){for(int x=0;x<NX;x++)f[I(k,x,0)]=f[I(k,x,NY-1)]=E0[k];for(int y=0;y<NY;y++){f[I(k,0,y)]=E0[k];f[I(k,NX-1,y)]=f[I(k,NX-2,y)];}}
  double t=(it+1)*u0/D;if((it+1)%50==0)fprintf(h,"%.4f %.6f %.6f\n",t,2*Fx/(u0*u0*D),2*Fy/(u0*u0*D));
  if((it+1)%every==0&&t>=t0){static float buf[2*81*33];int m=0;for(int j=0;j<33;j++)for(int i=0;i<81;i++){double X=cx+(-1+i*.125)*D,Y=cy+(-2+j*.125)*D;int x=floor(X),y=floor(Y);double a=X-x,b=Y-y,U=0,V=0;for(int q=0;q<4;q++){int xx=x+(q&1),yy=y+(q>>1);if(SOL(xx,yy))continue;double W=((q&1)?a:1-a)*((q>>1)?b:1-b),r=1,ux=0,uy=0;for(int k=0;k<9;k++){double p=f[k*n+(long)yy*NX+xx];r+=p;ux+=ex[k]*p;uy+=ey[k]*p;}U+=W*ux/r/u0;V+=W*uy/r/u0;}buf[m++]=U;buf[m++]=V;}fwrite(buf,4,m,o);}
  if(it%2000==0){fflush(h);if(f[I(1,NX/2,NY/3)]!=f[I(1,NX/2,NY/3)]){printf("nan %ld\n",it);return 1;}}
 }
 fclose(o);fclose(h);printf("steps %ld every %ld nb %d\n",steps,every,nb);}
