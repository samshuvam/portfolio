import { AIRPORT_TIMING, sampleAirportFlight } from './airportMotion.js';

// Seconds of visible simulation time, never scroll position.
export const TRAFFIC = [
  {call:'SHUV-15937',from:'Pokhara',to:'Lalitpur'},
  {call:'SHUV-5711',from:'Biratnagar',to:'Janakpur'},
  {call:'SHUV-ACB',from:'Kathmandu',to:'Bhairahawa'},
  {call:'SHUV-SAM',from:'Janakpur',to:'Pokhara'},
];
export function cruiseTraffic(seconds){
  const cycle=132,at=((Math.max(0,seconds)-24)%cycle+cycle)%cycle;
  const index=Math.floor(at/33),local=at%33;
  return {flight:TRAFFIC[index],visible:seconds>=24&&local<17,progress:Math.min(1,local/17),direction:index%2?-1:1};
}
export function airportTraffic(seconds){
  const at=Math.max(0,seconds)%104,index=Math.floor(at/26),local=at%26;
  return {flight:TRAFFIC[index],visible:local<22,progress:Math.min(1,local/22),departing:index===2};
}

// Observation-deck traffic: two independently staggered background flights.
// SUV-1478 belongs to the page's cruise layer and never enters this schedule.
export function observationTraffic(seconds,slot){
  const safeSeconds=Number.isFinite(seconds)?Math.max(0,seconds):0;
  const lane=slot===1?1:0,cycle=AIRPORT_TIMING.cycle,clock=safeSeconds+lane*AIRPORT_TIMING.slotOffset,local=clock%cycle;
  const flight=TRAFFIC[(Math.floor(clock/cycle)*2+lane)%TRAFFIC.length],depart=flight.call==='SHUV-ACB';
  const duration=depart?AIRPORT_TIMING.departureVisible:AIRPORT_TIMING.arrivalVisible;
  const entry={flight,depart,slot:lane,elapsed:local,p:Math.min(1,local/duration),visible:local<duration};
  const {phase}=sampleAirportFlight(entry);
  const labels={approach:'ON APPROACH',flare:'FINAL / 27L',rollout:'LANDED',taxi:'TAXI / TERMINAL',parked:'AT STAND','takeoff-roll':'DEPARTING / 09R',rotation:'ROTATING',departing:'DEPARTING'};
  return {...entry,status:entry.visible?labels[phase]:'EXPECTED'};
}
