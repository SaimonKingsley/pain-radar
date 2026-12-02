import {randomBytes,scrypt as derive,timingSafeEqual} from "node:crypto";
import {promisify} from "node:util";
import Credentials from "next-auth/providers/credentials";
import {getServerSession,type NextAuthOptions} from "next-auth";
import {z} from "zod";
import {db} from "./db";
import {allowed} from "./http";
const scrypt=promisify(derive);
export const login=z.object({email:z.email().max(254).transform(v=>v.toLowerCase()),password:z.string().min(10).max(128)});
export async function hash(password:string){const salt=randomBytes(16).toString("hex");return salt+"."+((await scrypt(password,salt,64)) as Buffer).toString("hex")}
export const auth:NextAuthOptions={session:{strategy:"jwt"},providers:[Credentials({name:"PainRadar",credentials:{email:{type:"email"},password:{type:"password"}},async authorize(input){const value=login.safeParse(input);if(!value.success||!allowed("login:"+value.data.email,15))return null;const user=await db().user.findUnique({where:{email:value.data.email}});if(!user)return null;const [salt,digest]=user.password.split(".");const computed=await scrypt(value.data.password,salt,64) as Buffer;return timingSafeEqual(computed,Buffer.from(digest,"hex"))?{id:user.id,email:user.email}:null}})]};
export async function current(){const session=await getServerSession(auth);if(!session?.user?.email)return null;return db().user.findUnique({where:{email:session.user.email},select:{id:true,email:true}})}
