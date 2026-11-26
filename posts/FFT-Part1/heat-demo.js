(() => {
  const shape=document.getElementById('heat-shape'), start=document.getElementById('heat-start');
  const ctx=document.getElementById('heat-many').getContext('2d');
  const samples=1200, maxModes=50;
  let coefficients=[], n=1, running=false, last=0, progress=0, heat=0;
  const target=x=>shape.value==='square'?(x<.5?.9:.1):(x*3)%1;
  function calculate(){
    coefficients=Array.from({length:maxModes+1},(_,k)=>{
      let sum=0;for(let i=0;i<samples;i++){const x=(i+.5)/samples;sum+=target(x)*Math.cos(k*Math.PI*x);}
      return sum/samples*(k?2:1);
    });
  }
  function term(k,x){return coefficients[k]*Math.cos(k*Math.PI*x);}
  function sum(x,t=0){let y=coefficients[0];for(let k=1;k<=n;k++)y+=term(k,x)*Math.exp(-k*k*Math.PI*Math.PI*t);return y;}
  function number(v){return (Math.abs(v)<.00005?0:v).toFixed(3);}
  function draw(){
    const left=60, top=45, width=650, height=365;
    const X=x=>left+x*width,Y=y=>top+(1.25-y)/1.5*height;
    ctx.clearRect(0,0,760,520);ctx.strokeStyle='#46586c';ctx.lineWidth=1;
    [0,.5,1].forEach(y=>{ctx.beginPath();ctx.moveTo(left,Y(y));ctx.lineTo(left+width,Y(y));ctx.stroke();});
    function line(fn,color,thickness,dash=[]){ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=thickness;ctx.setLineDash(dash);for(let i=0;i<=600;i++){const x=i/600;if(!i)ctx.moveTo(X(x),Y(fn(x)));else ctx.lineTo(X(x),Y(fn(x)));}ctx.stroke();ctx.setLineDash([]);}
    if(heat>0){
      const depthGrowth=Math.min(1,heat/.16);
      const project=(x,y,d)=>[X(x)+d*depthGrowth*65,Y(y)-d*depthGrowth*60];
      for(let j=12;j>=1;j--){const d=j/12;ctx.beginPath();ctx.strokeStyle='rgba(190,205,220,.3)';ctx.lineWidth=1;for(let i=0;i<=300;i++){const x=i/300,p=project(x,sum(x,heat*(1-d)),d);if(!i)ctx.moveTo(...p);else ctx.lineTo(...p);}ctx.stroke();}
      for(let i=0;i<=10;i++){ctx.beginPath();ctx.strokeStyle='rgba(190,205,220,.22)';for(let j=0;j<=12;j++){const d=j/12,x=i/10,p=project(x,sum(x,heat*(1-d)),d);if(!j)ctx.moveTo(...p);else ctx.lineTo(...p);}ctx.stroke();}
    }
    line(target,'#aebacb',2,[8,7]);if(!heat)line(x=>coefficients[0]+term(n,x),'#61baff',2);line(x=>sum(x,heat),'#fff',4);
    ctx.font='20px system-ui';ctx.fillStyle='#c4d0df';ctx.fillText('0',left-5,450);ctx.fillText('x',left+width,450);
    document.getElementById('series-n').textContent='N = '+n;
    document.getElementById('series-n-visible').textContent='N = '+n+' / '+maxModes;
    document.getElementById('series-current').textContent=heat>0?'Heat spreading: t = '+heat.toFixed(3):'Added: '+number(coefficients[n])+' cos('+n+'πx)';
    document.getElementById('series-sum').textContent='a₀ = '+number(coefficients[0])+'; aₙ ≈ 2∫₀¹ f(x) cos(nπx) dx';
  }
  function reset(){calculate();n=1;running=false;last=0;progress=0;heat=0;start.textContent='Start';draw();}
  function frame(now){
    if(running&&last){const dt=Math.min((now-last)/1000,.05);
      if(n<maxModes){progress+=dt;if(progress>=.091){progress=0;n++;}}
      else if(progress<1){progress+=dt;}
      else {heat=Math.min(.16,heat+dt*.016);if(heat>=.16){running=false;start.textContent='Start';}}
      draw();
    }
    last=now;requestAnimationFrame(frame);
  }
  start.addEventListener('click',()=>{if(heat>=.16)reset();running=!running;start.textContent=running?'Pause':'Start';last=0;});
  document.getElementById('heat-restart').addEventListener('click',reset);shape.addEventListener('change',reset);
  reset();requestAnimationFrame(frame);
})();
