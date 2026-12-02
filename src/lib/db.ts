import {PrismaClient} from "@prisma/client";
import {PrismaPg} from "@prisma/adapter-pg";
const singleton=globalThis as typeof globalThis & {painradar?:PrismaClient};
export function db(){return singleton.painradar??=(new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})}));}
