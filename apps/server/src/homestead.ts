import type {AuthContext,Client} from "@colyseus/core";
import {Room,ServerError} from "@colyseus/core";
import type {Direction,HomeIntent, Inventory,WorldState} from "@rpg/protocol";
import {ATTACK,direction,EVICTED,FARM,FARMED,farmIntent,foodSeconds,HOME,HOME_WIDTH,HOME_X,HOME_Y,homeIntent,INVENTORY,JOURNAL,JUMP,MOVE,PET,Player,Plot,READY,REPLACED,STREAM,standingTile,TRAVELLED,villagers,WORK,WORKED,workIntent,World} from "@rpg/protocol";
import {z} from "zod";
import {animate} from "./character.ts";
import {clearing,clearingSky,ground} from "./clearing.ts";
import type {GardenData} from "./farm.ts";
import {cultivate,furnish} from "./farm.ts";
import type {HomeRecord} from "./home-storage.ts";
import type {Housing,Journey} from "./housing.ts";
import {reject,reply,unavailable} from "./housing.ts";
import {dayTick,followFox} from "./life.ts";
import {advance,jump} from "./physics.ts";

interface Resident {
 client:Client;
 trip:Journey;
 player:InstanceType<typeof Player>;
 axis:Direction;
 expires:number;
 happyUntil:number;
 nextFarm:number;
 nextSettings:number;
 nextRoute:number;
 task:Promise<void>|undefined;
 retire:()=>Promise<void>;
 connected:boolean;
 ready:boolean;
 stride:number;
 vy:number;
 revoked:boolean;
 cancelHold:(()=>void)|undefined;
}

const step=1000/30;
const spawn=HOME_X-64;
function arrive(trip:Journey){
 const {account,hp,meal,fedUntil}=trip;
 return new Player({...account.look,...account.profile,hp,meal,fedUntil,x:spawn,y:HOME_Y,grounded:true,left:false,frame:0,foxX:spawn-18,foxY:HOME_Y,foxRest:false,happy:false,xp:account.xp,laureate:villagers.every(id=>account.journal[id]==="done"),edge:account.inventory.edge??0,lining:account.inventory.lining??0,swing:0,attackId:0,dashFrom:0,impactX:0,impactY:0,healWait:0});
}
function unpack(resident:Resident):Journey{
 return {...resident.trip,meal:resident.player.meal,fedUntil:resident.player.fedUntil};
}

export class Homestead extends Room<{state:WorldState}>{
 override state=new World({home:true,lights:0,revision:0,tick:dayTick(Date.now()),epoch:Math.floor(Date.now()/1000),skyline:clearingSky,stage:0,foeHp:0,tell:"",aim:0,pulse:0});
 override maxClients=8;
 override maxMessagesPerSecond=30;
 override patchRate=step;
 override seatReservationTimeout=10;
 private readonly housing:Housing;
 private readonly residents=new Map<string,Resident>();
 private record:HomeRecord|undefined;
 constructor(housing:Housing){super();this.housing=housing}
 // Client matchmaking (including by ID) cannot reserve here. The server issues seats
 // directly without auth data, so instance auth validates the actual socket cookie.
 static override onAuth(){return Promise.resolve(false)}
 override onAuth(_client:Client,_options:unknown,context:AuthContext){
 return this.housing.authenticate(context.headers).catch(()=>false);
 }
 override async onCreate(options:unknown){
 const {id}=z.object({id:z.uuid()}).parse(options);
 await this.setPrivate(true);
 this.record=await this.housing.store.get(id);
 if(!this.record)throw new ServerError(403,unavailable);
 this.publish(this.record);
 this.onMessage(READY,(client,raw:unknown)=>{
 const resident=this.residents.get(client.sessionId);
 if(resident?.connected&&!resident.ready&&raw===true)this.sync(resident);
 });
 this.onMessage(MOVE,(client,raw:unknown)=>{
 const actor=this.residents.get(client.sessionId);
 const axis=direction.safeParse(raw);
 if(actor?.connected&&axis.success){actor.axis=axis.data;actor.expires=this.clock.elapsedTime+400}
 });
 this.onMessage(JUMP,(client,raw:unknown)=>{
 const actor=this.residents.get(client.sessionId);
 if(actor?.connected&&raw===true)jump(actor);
 });
 this.onMessage(PET,(client,raw:unknown)=>{
 const actor=this.residents.get(client.sessionId);
 if(actor?.connected&&raw===true&&actor.player.foxRest&&actor.happyUntil<=this.clock.elapsedTime)actor.happyUntil=this.clock.elapsedTime+1800;
 });
 this.onMessage(ATTACK,()=>undefined);
 this.onMessage(HOME,(client,raw:unknown)=>this.home(client,raw));
 this.onMessage(FARM,(client,raw:unknown)=>this.change(client,raw,false));
 this.onMessage(WORK,(client,raw:unknown)=>this.change(client,raw,true));
 this.setSimulationInterval(dt=>this.step(dt),step);
 }
 private step(dt:number){
 const now=Date.now();
 this.state.tick=dayTick(now);
 this.state.epoch=Math.floor(now/1000);
 for(const actor of this.residents.values()){
 if(!actor.connected)continue;
 const old=actor.player.x;
 if(actor.player.meal&&actor.player.fedUntil<=this.state.epoch){
 actor.player.meal="";actor.player.fedUntil=0;
 }
 advance(actor,this.clock.elapsedTime<actor.expires?actor.axis:0,dt,ground,HOME_WIDTH);
 animate(actor,old,this.clock.elapsedTime);
 followFox(actor.player,ground,dt,old,HOME_WIDTH);
 actor.player.happy=this.clock.elapsedTime<actor.happyUntil;
 }
 }
 private publish(home:HomeRecord){
 const {buildings,...garden}=home.garden;
 const previous=this.state.gardens.get("yard");
 if(previous)Object.assign(previous,garden,{revision:home.revision});
 else this.state.gardens.set("yard",new Plot({...garden,revision:home.revision}));
 const base=standingTile({x:0,y:HOME_Y});
 for(const key of this.state.buildings.keys()){
 if(!buildings[Number(key)-base])this.state.buildings.delete(key);
 }
 for(const [column,item] of Object.entries(buildings))this.state.buildings.set(String(base+Number(column)),item);
 }
 private info(actor:Resident){
 const home=this.record;
 if(home)reply(actor.client,{action:"info",info:{owner:home.owner===actor.trip.account.id,visibility:home.visibility,motif:home.motif}});
 }
 private sync(actor:Resident){
 actor.ready=true;
 this.info(actor);
 actor.client.send(INVENTORY,actor.trip.account.inventory);
 actor.client.send(JOURNAL,{book:actor.trip.account.journal});
 actor.client.send(STREAM,clearing);
 }
 override async onJoin(client:Client,_options:unknown,auth:unknown){
 const home=this.record;
 if(!home||typeof auth!=="string")throw new ServerError(403,unavailable);
 await this.housing.serial(home.id,async()=>{
 const fresh=await this.housing.store.get(home.id);
 if(!fresh||fresh.accessRevision!==home.accessRevision)throw new ServerError(403,unavailable);
 await this.housing.accept(client,auth,this.roomId,home,trip=>this.enter(client,home,trip));
 });
 }
 private enter(client:Client,home:HomeRecord,trip:Journey){
 const actor:Resident={client,trip,player:arrive(trip),axis:0,expires:0,happyUntil:0,vy:0,stride:0,nextSettings:0,nextRoute:0,nextFarm:0,connected:true,ready:false,task:undefined,revoked:false,cancelHold:undefined,retire:async()=>{
 const active=actor.connected;
 this.remove(actor,home);
 if(active)actor.client.leave(REPLACED);
 await actor.task;
 this.housing.remember(actor.trip.account);
 }};
 this.residents.set(client.sessionId,actor);
 this.state.players.set(client.sessionId,actor.player);
 return actor.retire;
 }
 private remove(actor:Resident,home:HomeRecord){
 actor.connected=false;
 const id=actor.client.sessionId;
 this.residents.delete(id);
 this.state.players.delete(id);
 this.housing.left(home.id,id);
 actor.cancelHold?.();
 }
 private home(client:Client,raw:unknown){
 const actor=this.residents.get(client.sessionId);
 const intent=homeIntent.safeParse(raw);
 const home=this.record;
 if(!actor?.connected||!home||!intent.success||actor.task){reject(client);return}
 const {account}=actor.trip;
 if(intent.data.action==="settings"){
 if(account.id!==home.owner||this.clock.elapsedTime<actor.nextSettings){reject(client);return}
 actor.nextSettings=this.clock.elapsedTime+1000;
 actor.task=this.settings(home,actor,intent.data).catch(()=>reject(client,"Home settings could not be saved.")).finally(()=>{actor.task=undefined});
 return;
 }
 if(intent.data.action!=="return"||actor.nextRoute>this.clock.elapsedTime){reject(client);return}
 actor.nextRoute=this.clock.elapsedTime+350;
 this.housing.request({account,client,retire:actor.retire,ready:()=>actor.connected&&actor.client===client&&!actor.task&&actor.player.grounded,prepare:()=>Promise.resolve(unpack(actor)),finish:()=>{
 this.remove(actor,home);
 client.leave(TRAVELLED);
 }},intent.data).catch(()=>reject(client));
 }
 private settings(home:HomeRecord,owner:Resident,intent:Extract<HomeIntent,{action:"settings"}>){
 return this.housing.serial(home.id,async()=>{
 const next={...home,visibility:intent.visibility,motif:intent.motif};
 if(!(await this.housing.store.settings(owner.trip.account,next))){reject(owner.client,"Home settings could not be saved.");return}
 home.visibility=next.visibility;home.motif=next.motif;home.accessRevision++;
 if(home.visibility==="private"){
 this.housing.hide(home.id);
 for(const actor of this.residents.values()){
 if(actor===owner)continue;
 actor.revoked=true;
 this.housing.recover(unpack(actor));
 this.state.players.delete(actor.client.sessionId);
 if(actor.connected){
 actor.connected=false;
 reply(actor.client,{action:"ended"});
 actor.client.leave(EVICTED);
 }else actor.cancelHold?.();
 }
 }
 this.info(owner);
 });
 }
 private change(client:Client,raw:unknown,building:boolean){
 const actor=this.residents.get(client.sessionId);
 const home=this.record;
 const channel=building?WORKED:FARMED;
 if(!actor?.connected||!home||actor.trip.account.id!==home.owner){
 client.send(channel,"Only the owner can tend this farm.");return;
 }
 if(actor.task||this.clock.elapsedTime<actor.nextFarm){client.send(channel,"Try again in a moment.");return}
 actor.nextFarm=this.clock.elapsedTime+(building?250:200);
 if(!actor.player.grounded||(!building&&Math.abs(actor.player.x-HOME_X)>144)){
 client.send(channel,"Stand beside the cottage first.");return;
 }
 const result=propose(home.garden,actor,raw,building);
 if(typeof result==="string"){client.send(channel,result);return}
 actor.task=this.commit(home,actor,result).then(saved=>{
 if(actor.connected){
 if(saved)client.send(INVENTORY,actor.trip.account.inventory);
 client.send(channel,saved?"":"Farm save rejected. Reconnect and try again.");
 }
 }).catch(()=>client.send(channel,"Farm save failed. Try again.")).finally(()=>{actor.task=undefined});
 }
 private async commit(home:HomeRecord,actor:Resident,result:{garden:GardenData;bag:Inventory;meal:string}){
 const {account}=actor.trip;
 if(!(await this.housing.store.save(account,account.inventory,result.bag,{...home,garden:result.garden})))return false;
 account.inventory=result.bag;
 home.garden=result.garden;
 home.revision++;
 if(result.meal){actor.player.meal=result.meal;actor.player.fedUntil=Math.floor(Date.now()/1000)+foodSeconds}
 this.publish(home);
 return true;
 }
 override onDrop(client:Client){
 const actor=this.residents.get(client.sessionId);
 if(!actor?.connected)return;
 actor.connected=false;actor.axis=0;
 this.state.players.delete(client.sessionId);
 const hold=this.allowReconnection(client,12);
 actor.cancelHold=()=>hold.reject();
 hold.catch(()=>undefined);
 }
 override async onReconnect(client:Client){
 const actor=this.residents.get(client.sessionId);
 const home=this.record;
 if(!actor||!home){client.leave(EVICTED);return}
 await this.housing.serial(home.id,async()=>{
 const current=await this.housing.store.get(home.id);
 if(!current||actor.revoked||!this.residents.has(client.sessionId)||(current.owner!==actor.trip.account.id&&current.visibility!=="public")||!(await this.housing.valid(actor.trip.account))){
 client.leave(EVICTED);return;
 }
 actor.client=client;
 actor.connected=true;
 actor.cancelHold=undefined;
 this.state.players.set(client.sessionId,actor.player);
 this.sync(actor);
 }).catch(()=>client.leave(EVICTED));
 }
 override async onLeave(client:Client){
 const actor=this.residents.get(client.sessionId);
 if(!actor)return;
 actor.connected=false;
 await this.housing.sessions.leave(actor.trip.account.id,actor.retire);
 }
 override onDispose(){
 if(this.record)this.housing.dispose(this.record.id,this.roomId);
 }
}

function propose(garden:GardenData,actor:Resident,raw:unknown,building:boolean){
 const {account}=actor.trip;
 if(building){
 const work=workIntent.safeParse(raw);
 if(!work.success||work.data.action==="equip"||work.data.action==="upgrade")return "Use equipment in the meadow.";
 const result=furnish(garden,account.inventory,work.data,actor.player.x,account.id);
 return typeof result==="string"?result:{...result,meal:""};
 }
 const intent=farmIntent.safeParse(raw);
 if(!intent.success)return "Try again in a moment.";
 const meal=intent.data.action==="eat"?intent.data.item:"";
 if(meal&&actor.player.meal)return "Finish your current meal first.";
 const result=cultivate(garden,account.inventory,intent.data,Math.floor(Date.now()/1000));
 return typeof result==="string"?result:{...result,meal};
}
