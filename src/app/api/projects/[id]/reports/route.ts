import {z} from "zod";
import {current} from "../../../../../lib/session";
import {allowed,body} from "../../../../../lib/http";
import {db} from "../../../../../lib/db";
import {metrics} from "../../../../../lib/metrics";
import {makeReport} from "../../../../../lib/reports";
import {draft} from "../../../../../lib/hypotheses";
import type {Analysis} from "../../../../../lib/reviews";

const command=z.discriminatedUnion("op",[
 z.object({op:z.literal("generate"),days:z.union([z.literal(7),z.literal(30),z.literal(90),z.literal(365)])}),
 z.object({op:z.literal("export"),reportId:z.string().max(128),format:z.enum(["PDF","CSV","Печать"])})
]);
type Context={params:Promise<{id:string}>};
async function access(ctx:Context){
 const user=await current();if(!user)return {error:new Response(null,{status:401})};
 if(!allowed(user.id+":reports",60))return {error:new Response(null,{status:429})};
 const {id}=await ctx.params;
 const project=await db().project.findFirst({where:{id,ownerId:user.id}});
 if(!project)return {error:new Response(null,{status:404})};
 return {user,project};
}
export async function GET(_req:Request,ctx:Context){
 const a=await access(ctx);if(a.error)return a.error;
 return Response.json(await db().report.findMany({where:{projectId:a.project.id},orderBy:{createdAt:"desc"},take:20}));
}
export async function POST(req:Request,ctx:Context){
 const a=await access(ctx);if(a.error)return a.error;
 const {project,user}=a;
 try{
  const c=command.parse(await body(req,4000));
  if(c.op==="export"){
   const report=await db().report.findFirst({where:{id:c.reportId,projectId:project.id}});
   if(!report)return new Response(null,{status:404});
   await db().event.create({data:{userId:user.id,projectId:project.id,type:"report_exported",params:{reportId:report.id,format:c.format}}});
   return Response.json({ok:true});
  }
  const [reviews,cards]=await db().$transaction([db().review.findMany({where:{projectId:project.id}}),db().hypothesis.findMany({where:{projectId:project.id}})],{isolationLevel:"RepeatableRead"});
  const end=Date.now();
  const data=metrics(reviews.map(r=>({...r,published:r.published.toISOString(),analysis:r.analysis as Analysis|null})),project.name,project.competitors,end,c.days,project.weights);
  const snapshot=makeReport(data,cards.map(h=>({...draft.parse(h),id:h.id})),c.days,end,project.synthetic);
  return Response.json(await db().report.create({data:{projectId:project.id,snapshot:{...snapshot}}}));
 }catch{return Response.json({error:"Не удалось подготовить отчёт. Повторите запрос."},{status:400})}
}
