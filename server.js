
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);

const io = new Server(server,{
 cors:{
  origin:"*",
  methods:["GET","POST"]
 }
});

app.get("/",(req,res)=>{
 res.send("Servidor Roblox 2008 online!");
});

const players={};
const objects=[];
let sky={color:"#87ceeb"};

function validNumber(n){
 return typeof n==="number"&&Number.isFinite(n);
}

function validVector(v){
 return v&&validNumber(v.x)&&validNumber(v.y)&&validNumber(v.z);
}

function runScript(code){
 if(typeof code!=="string"||code.length>10000)return [];

 const operations=[];
 const variables={};
 const lines=code.split("\n");

 for(let line of lines){
  line=line.trim();
  if(!line||line.startsWith("--"))continue;

  let match=line.match(/local\s+(\w+)\s*=\s*Instance\.new\(["'](Part|ScreenGui|TextLabel|TextButton|ImageLabel)["']\)/);
  if(match){
   const id="obj_"+Math.random().toString(36).slice(2);
   variables[match[1]]={
    id,
    ClassName:match[2],
    Position:{x:0,y:2,z:0},
    Size:{x:4,y:1,z:4},
    Color:"#999999"
   };
   continue;
  }

  match=line.match(/(\w+)\.Position\s*=\s*Vector3\.new\(([^,]+),([^,]+),([^)]+)\)/);
  if(match&&variables[match[1]]){
   const v={x:Number(match[2]),y:Number(match[3]),z:Number(match[4])};
   if(validVector(v))variables[match[1]].Position=v;
   continue;
  }

  match=line.match(/(\w+)\.Size\s*=\s*Vector3\.new\(([^,]+),([^,]+),([^)]+)\)/);
  if(match&&variables[match[1]]){
   const v={x:Number(match[2]),y:Number(match[3]),z:Number(match[4])};
   if(validVector(v))variables[match[1]].Size=v;
   continue;
  }

  match=line.match(/(\w+)\.Color\s*=\s*["'](#[0-9a-fA-F]{6})["']/);
  if(match&&variables[match[1]]){
   variables[match[1]].Color=match[2];
   continue;
  }

  match=line.match(/(\w+)\.Texture\s*=\s*["'](https:\/\/[^"']+)["']/);
  if(match&&variables[match[1]]){
   variables[match[1]].Texture=match[2];
   continue;
  }

  match=line.match(/Workspace\.Add\((\w+)\)/);
  if(match&&variables[match[1]]){
   const data=variables[match[1]];
   operations.push({type:"create",className:"Part",data});
   objects.push({type:"create",className:"Part",data});
   continue;
  }

  match=line.match(/Sky\.Color\s*=\s*["'](#[0-9a-fA-F]{6})["']/);
  if(match){
   sky={color:match[1]};
   operations.push({type:"sky",color:match[1]});
   continue;
  }

  match=line.match(/Sky\.Texture\s*=\s*["'](https:\/\/[^"']+)["']/);
  if(match){
   sky={texture:match[1]};
   operations.push({type:"sky",texture:match[1]});
  }
 }

 return operations;
}

io.on("connection",socket=>{
 players[socket.id]={
  x:0,y:0,z:5,rotation:0
 };

 socket.emit("world:init",{
  players,
  objects,
  sky
 });

 socket.broadcast.emit("player:joined",{
  id:socket.id,...players[socket.id]
 });

 socket.on("player:move",data=>{
  if(!data)return;
  const p={
   x:validNumber(data.x)?Math.max(-1000,Math.min(1000,data.x)):0,
   y:validNumber(data.y)?Math.max(0,Math.min(1000,data.y)):0,
   z:validNumber(data.z)?Math.max(-1000,Math.min(1000,data.z)):0,
   rotation:validNumber(data.rotation)?data.rotation:0
  };
  players[socket.id]=p;
  socket.broadcast.emit("player:moved",{
   id:socket.id,...p
  });
 });

 socket.on("chat:message",data=>{
  if(!data||typeof data.message!=="string")return;
  const message=data.message.trim().slice(0,300);
  if(!message)return;
  io.emit("chat:message",{
   id:socket.id,
   name:"Jogador",
   message
  });
 });

 socket.on("ex:run",data=>{
  if(!data||typeof data.code!=="string")return;
  const operations=runScript(data.code);
  if(operations.length){
   io.emit("world:batch",operations);
  }
 });

 socket.on("disconnect",()=>{
  delete players[socket.id];
  io.emit("player:left",socket.id);
 });
});

const PORT=process.env.PORT||3000;
server.listen(PORT,"0.0.0.0",()=>{
 console.log("Servidor Roblox 2008 rodando na porta "+PORT);
});
