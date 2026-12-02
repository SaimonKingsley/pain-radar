import {current} from "../../../../lib/session";
import {db} from "../../../../lib/db";
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){const u=await current();if(!u)return new Response(null,{status:401});const {id}=await params;const project=await db().project.findFirst({where:{id,ownerId:u.id},include:{reviews:{orderBy:{published:"desc"}},hypotheses:true}});return project?Response.json(project):new Response(null,{status:404})}
