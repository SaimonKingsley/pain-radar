import {test} from "node:test";
import assert from "node:assert/strict";
import {allowed,body} from "./http";

test("Лимит запросов действует отдельно для разных ключей",()=>{
 assert.ok(allowed("test-first",1));assert.equal(allowed("test-first",1),false);
 assert.ok(allowed("test-second",1));
});
test("Чтение JSON учитывает фактический размер тела",async()=>{
 const request=()=>new Request("http://localhost",{method:"POST",body:'{"значение":42}'});
 assert.deepEqual(await body(request(),100),{значение:42});
 await assert.rejects(body(request(),12));
});
