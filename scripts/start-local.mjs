import {spawn, spawnSync} from "node:child_process";
import {existsSync, statSync} from "node:fs";

const [major, minor] = process.versions.node.split(".").map(Number);
if (!(major === 22 && minor >= 22) && major < 24) {
  console.error("Для PainRadar нужен Node.js 22.22+ (ветка 22) или Node.js 24+. Сейчас: " + process.version);
  process.exit(1);
}

function run(args, failure) {
  const result = spawnSync(process.execPath, args, {stdio:"inherit"});
  if (result.status !== 0) {
    console.error(failure);
    process.exit(result.status ?? 1);
  }
}

function needsRefresh(target, source) {
  return !existsSync(target) || statSync(target).mtimeMs < statSync(source).mtimeMs;
}

const next = "node_modules/next/dist/bin/next";
const prisma = "node_modules/prisma/build/index.js";
if (!existsSync(next) || !existsSync(prisma) || needsRefresh("node_modules/.package-lock.json", "package-lock.json")) {
  console.log("PainRadar: устанавливаем зависимости. Первый запуск может занять несколько минут.");
  run([process.env.npm_execpath, "ci", "--include=dev"], "Установка зависимостей завершилась ошибкой. Проверьте вывод npm выше и повторите npm start.");
}

if (!existsSync("node_modules/.prisma/client/index.js") ||
    needsRefresh("node_modules/.prisma/client/schema.prisma", "prisma/schema.prisma")) {
  console.log("PainRadar: подготавливаем Prisma.");
  run([prisma, "generate"], "Не удалось подготовить Prisma. Проверьте вывод выше и повторите npm start.");
}

console.log("PainRadar: откройте адрес из строки Local и оставьте терминал открытым.");
const server = spawn(process.execPath, [next, "dev", "--webpack", "--hostname", "localhost", ...process.argv.slice(2)], {stdio:"inherit"});
process.on("SIGINT", () => server.kill("SIGINT"));
process.on("SIGTERM", () => server.kill("SIGTERM"));
server.once("error", error => {
  console.error("Не удалось запустить PainRadar. " + error.message);
  process.exitCode = 1;
});
server.once("exit", (code, signal) => {
  process.exitCode = code ?? (signal === "SIGINT" ? 130 : 1);
});
