# Turns the snapshots of wake.c into js/wake.js: the mean and six harmonics of the shedding frequency. See the top of wake.c.
import numpy as np,base64,sys
binf,forcef=sys.argv[1:3]
d=np.loadtxt(forcef);t=d[:,0];m=t>=120;x=t[m];cl=d[m,2];i=np.where((cl[:-1]<0)&(cl[1:]>=0))[0];z=x[i]-cl[i]*(x[i+1]-x[i])/(cl[i+1]-cl[i]);T=np.polyfit(np.arange(len(z)),z,1)[0];St=1/T
CD=d[m,1].mean();print('St',St,'CD',CD,'CL',cl.max(),cl.min(),'drift',np.diff(z)[[0,-1]])
a=np.fromfile(binf,'f4').reshape(-1,33,81,2).astype(float);s=np.arange(len(a))*.5
K=6;M=np.stack([np.ones_like(s)]+[f(2*np.pi*k*St*s) for k in range(1,K+1) for f in(np.cos,np.sin)],1);X=a.reshape(len(a),-1);c=np.linalg.lstsq(M,X,rcond=None)[0];F=X-c[0];print('left out',np.sqrt(((X-M@c)**2).sum()/(F**2).sum()))
c=c.reshape(-1,33,81,2);par=np.zeros_like(c);e=[]
for q in range(13):
    k=(q+1)//2;su=1 if k%2==0 else -1   # u symmetric for even k
    f=c[q][::-1].copy();f[...,0]*=su;f[...,1]*=-su;par[q]=(c[q]+f)/2;e.append(np.sqrt(((c[q]-par[q])**2).sum()/(c[q]**2).sum()))
print('parity err',np.round(e,4)); en=np.array([(c[2*k-1]**2+c[2*k]**2).sum() for k in range(1,7)]);print('energy',en/en.sum())
print('parity total', np.sqrt(((c[1:]-par[1:])**2).sum()/(c[1:]**2).sum()))
h=par[:,:17].reshape(13,-1);sc=[abs(q).max()/32767 for q in h];I=np.stack([np.round(q/k) for q,k in zip(h,sc)]).astype('<i2')
open('../js/wake.js','w').write('''/* The flow behind a circular cylinder at Re = 100, computed for this app: two-dimensional lattice Boltzmann (D2Q9, two
   relaxation times, interpolated bounce-back), %s cells over the diameter D, a domain of %s, uniform flow U at M = 0.14
   around it and layers at its edges that absorb sound. St = 0.168, mean drag coefficient 1.37, amplitude of the lift coefficient
   0.34; with 20 cells over D the first harmonic changes by 3%%, at half the Mach number by 1%%.
   Kept: u/U and v/U on 81 x 33 points D/8 apart, x = -1..9, y = -2..2, once the vortex street repeats itself, as the mean and
   six harmonics of the shedding frequency f = St U/D. Leaving out the others changes the fluctuation by %.1f%%.
   The street is the same after half a period with y turned around, so only y <= 0 is stored: for each of the 13 fields
   (mean, cos 1, sin 1, ... cos 6, sin 6) 17 x 81 pairs of 16-bit numbers times its scale. */
(function (root) { root.Wake = { nx: 81, ny: 33, x0: -1, y0: -2, h: 0.125, K: 6, St: %.5f, CD: %.3f, CL: %.3f, scale: %s, data: '%s' }; })(typeof window !== 'undefined' ? window : globalThis);
'''%('32','42 D x 40 D',100*np.sqrt(((X-M@c.reshape(13,-1))**2).sum()/(F**2).sum()),St,CD,(cl.max()-cl.min())/2,[float('%.6g'%k) for k in sc],base64.b64encode(I.tobytes()).decode()))
