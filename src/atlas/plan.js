export const hhmm=n=>n<0||n>=1440?'вне суток':String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
export function parseTime(s){
 if(typeof s!=='string'||!/^\d{2}:\d{2}$/.test(s))return null;
 const [h,m]=s.split(':').map(Number);return h<24&&m<60?h*60+m:null;
}
export function calculate(p){
 const invalid=reason=>({state:'unknown',reason});
 const not=reason=>({state:'no',reason});
 const start=parseTime(p.start),deadline=parseTime(p.deadline),sunset=parseTime(p.sunset);
 const fields=['home','walk','upKm','upM','downKm','downM','change','reserve','lightReserve','upRate','downRate'];
 if([start,deadline,sunset].some(v=>v===null)||!['scheduled','flex'].includes(p.mode)||fields.some(k=>typeof p[k]!=='number'||!Number.isFinite(p[k])||p[k]<0))return invalid('Заполни времена и параметры маршрута.');
 if(p.home<=0||p.upRate<=0||p.downRate<=0||!(p.upKm+p.upM)||!(p.downKm+p.downM))return invalid('Длительность дороги и параметры подъёма и спуска должны быть больше нуля.');
 if(start>=deadline)return not('Возвращение должно быть позже начала подъёма в тот же день.');
 const departure=p.mode==='scheduled'?parseTime(p.departure):deadline-Math.ceil(p.home);
 if(departure===null)return invalid('Подтверждённого отправления нет.');
 const arrival=departure+Math.ceil(p.home);
 if(arrival>deadline)return not('Прибытие в '+hhmm(arrival)+' позже дедлайна.');
 const up=Math.ceil(60*(p.upKm+p.upM/100)/p.upRate);
 const down=Math.ceil(60*(p.downKm+p.downM/100)/p.downRate);
 const finishUp=start+up, transition=Math.ceil(p.change);
 const byTransport=departure-Math.ceil(p.walk+p.reserve)-down-transition;
 const byLight=sunset-Math.ceil(p.lightReserve)-down-transition;
 const turn=Math.min(byTransport,byLight);
 const margin=turn-finishUp;
 return {state:margin<0?'no':margin<30?'tight':'yes', reason:margin<0?'По этому темпу подъём заканчивается позже расчётного разворота.':'', start, deadline, finishUp, turn, departure, arrival, margin, by:byTransport<=byLight?'транспорт':'свет', up, down};
}
