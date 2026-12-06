// Build 63: read-only paired daily weather validation; no calibration or inverter changes.
(()=>{
const section=document.createElement("section");section.className="card";
section.innerHTML='<h3>Build 63 — Weather forecast validation</h3><button type="button">Refresh validation</button><div class="small"></div>';
document.body.append(section);
const button=section.querySelector("button"),out=section.querySelector("div");
const base="https://fox-pv-connector.peter-droegemueller.workers.dev";
const uk=d=>new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
const fmt=n=>n.toFixed(2);
function table(headers,rows){const t=document.createElement("table");for(const [i,row] of [headers,...rows].entries()){const tr=t.insertRow();for(const v of row){const c=document.createElement(i===0?"th":"td");c.textContent=v;tr.append(c)}}return t}
function note(s){const p=document.createElement("p");p.className="small";p.textContent=s;return p}
async function run(){
 const token=localStorage.getItem("pvFoxAccessToken");if(!token){out.textContent="Connect FOX Cloud, then refresh validation.";return}
 button.disabled=true;out.textContent="Reading forecasts and FOX actuals…";
 async function read(path){const r=await fetch(base+path,{headers:{Authorization:"Bearer "+token},cache:"no-store"});if(!r.ok)throw Error(path+" HTTP "+r.status);return r.json()}
 try{
 const today=uk(new Date()),archive=await read("/weather-model-forecasts");
 if(!Array.isArray(archive.forecasts))throw Error("Unexpected archive response");
 const groups=new Map(),issues=[],pairs=[];
 for(const f of archive.forecasts){
 if(!f||!/^\d{4}-\d{2}-\d{2}$/.test(f.target_date)||f.target_date>=today||!["ecmwf_ifs025","icon_d2"].includes(f.model_id)||f.conversion_version!=="v60-roof-model-1")continue;
 const prev=new Date(f.target_date+"T00:00:00Z");prev.setUTCDate(prev.getUTCDate()-1);
 const expected=Date.parse(prev.toISOString().slice(0,10)+"T18:00:00Z"),issued=Date.parse(f.issued_at);
 if(!Number.isFinite(issued)||issued<expected||issued>=expected+5*60000||f.pv_daily_kwh==null||f.pv_daily_kwh===""||!Number.isFinite(Number(f.pv_daily_kwh))||Number(f.pv_daily_kwh)<0)continue;
 const key=f.target_date+"|"+f.issued_at;
 if(!groups.has(key))groups.set(key,{date:f.target_date,issued:f.issued_at});
 groups.get(key)[f.model_id]=Number(f.pv_daily_kwh);
 }
 const chosen=new Map();
 for(const g of groups.values())if(g.ecmwf_ifs025!=null&&g.icon_d2!=null&&(!chosen.has(g.date)||g.issued<chosen.get(g.date).issued))chosen.set(g.date,g);
 const monthly=new Map();
 for(const g of chosen.values()){
 const [y,m,d]=g.date.split("-").map(Number),key=y+"-"+m;
 try{
 if(!monthly.has(key))monthly.set(key,read("/energy?year="+y+"&month="+m+"&dimension=month"));
 const data=await monthly.get(key),report=data.report??data.data??data.result;
 if(!Array.isArray(report))throw Error("Unexpected FOX report");
 const s=report.find(x=>x.variable==="PVEnergyTotal");
 if(!s||!Array.isArray(s.values)||String(s.unit||"").toLowerCase()!=="kwh")throw Error("PV series or kWh unit unavailable");
 const raw=s.values[d-1];if(raw==null||raw===""||!Number.isFinite(Number(raw))||Number(raw)<0)throw Error("Missing actual");
 pairs.push({date:g.date,actual:Number(raw),e:g.ecmwf_ifs025,i:g.icon_d2,b:(g.ecmwf_ifs025+g.icon_d2)/2});
 }catch(e){issues.push(g.date+": "+e.message)}
 }
 pairs.sort((a,b)=>b.date.localeCompare(a.date));
 const stats=[];
 for(const days of [7,14,30]){
 const start=new Date(today+"T00:00:00Z");start.setUTCDate(start.getUTCDate()-days);
 const rows=pairs.filter(p=>p.date>=start.toISOString().slice(0,10));
 for(const [k,name] of [["e","ECMWF"],["i","ICON"],["b","50/50"]]){
 const n=rows.length,err=rows.map(p=>p[k]-p.actual);
 stats.push([days+"d",name,n,n?fmt(err.reduce((a,b)=>a+Math.abs(b),0)/n):"—",n?fmt(err.reduce((a,b)=>a+b,0)/n):"—"]);
 }}
 out.replaceChildren(note(pairs.length+" matched completed days. Previous-day 18:00–18:05 UTC paired forecasts only. Positive error means overprediction."),
 table(["Date","FOX kWh","ECMWF","ICON","50/50"],pairs.map(p=>[p.date,fmt(p.actual),fmt(p.e),fmt(p.i),fmt(p.b)])),
 table(["Window","Model","Days","MAE kWh","Bias kWh"],stats),
 note("Daily totals only; before-16:00 validation pending hourly alignment audit. No calibration applied. Archive limited to latest 100 records; missing days excluded. Today excluded until complete."),
 note(issues.length?issues.join("; "):"No FOX retrieval errors for selected dates."));
 }catch(e){out.textContent="Validation unavailable: "+e.message}finally{button.disabled=false}
}
button.onclick=run;run();
})();
