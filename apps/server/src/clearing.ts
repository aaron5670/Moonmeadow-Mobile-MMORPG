import type {WindowUpdate} from "@rpg/protocol";
import {CHUNK,HOME_WIDTH,HOME_Y,TILE} from "@rpg/protocol";

const floor=HOME_Y/TILE;
const columns=HOME_WIDTH/TILE;
export const clearingSky=String.fromCharCode(32+floor).repeat(columns);
export function ground(column:number,row:number) {
 if(column<0||column>=columns||row<0||row>=CHUNK)return;
 if(row<floor)return "0";
 if(row===floor)return column%3?"1":"2";
 return (column+row)%3?"3":"4";
}
function chunk(x:number){
 let tiles="";
 let props="";
 for(let y=0;y<CHUNK;y++){
 for(let i=0;i<CHUNK;i++){
 const col=x*CHUNK+i;
 tiles+=ground(col,y);
 let prop=".";
 if(y===floor&&(col<22||col>43)){
 if(col<6||col>57)prop=col%2?"P":"T";
 else if(col%4===0)prop=col%8===0?"F":"M";
 }
 props+=prop;
 }
 }
 return {tiles,props,x,y:0};
}
// Shared immutable terrain. The per-home overlay consists of furniture and crops.
export const clearing:WindowUpdate={keep:["0,0","1,0"],added:[chunk(0),chunk(1)]};
