import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {Pool} from "pg";
import {randomUUID,scryptSync} from "node:crypto";
import {buildApp} from "./app.js";
import {loadConfig} from "./config.js";
import {runMigrations} from "./migrate.js";
import {importStageOneListeningScripts,type StageOneListeningSource} from "./stage-one-listening-import.js";

const databaseUrl=process.env.DATABASE_URL;
const integration=databaseUrl?describe:describe.skip;
const pool=databaseUrl?new Pool({connectionString:databaseUrl}):undefined;
const roles=["kerala_malayalam_editor","english_language_editor","listening_assessment_designer"] as const;
const password="ListeningReviewTest!2026";

function passwordHash(value:string){
 const salt=Buffer.from(randomUUID().replaceAll("-","").slice(0,32),"hex");
 const derived=scryptSync(value,salt,64,{N:16384,r:8,p:1,maxmem:64*1024*1024});
 return "scrypt$16384$8$1$"+salt.toString("base64url")+"$"+derived.toString("base64url");
}

integration("Stage 1 listening-script editorial review integration",()=>{
 beforeAll(async()=>{if(pool)await runMigrations(pool);});
 afterAll(async()=>{if(pool)await pool.end();});

 it("requires all three authenticated editorial roles and preserves or resets sign-offs on real importer refreshes",async()=>{
  if(!pool)return;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const importerClient=await pool.connect();
  const suffix=randomUUID();
  const scriptId="integration.stage1.listening."+suffix;
  const emails=roles.map(role=>role+"-"+suffix+"@example.test");
  const adminIds:string[]=[];
  const productionScriptIds:string[]=[];
  const sourceScript={
   id:scriptId,
   lesson_id:"ml-en.stage1.integration",
   title:"Integration listening script",
   turns:[{speaker:"Gabroo",text:"Hello."}],
   checks:[]
  };
  const importSource=async(source:StageOneListeningSource)=>{
   await importerClient.query("BEGIN");
   try{
    const count=await importStageOneListeningScripts(importerClient,{
     version:source.version,
     audio_assets:source.audio_assets
    });
    expect(count).toBe(source.audio_assets.length);
    await importerClient.query("COMMIT");
   }catch(error){
    await importerClient.query("ROLLBACK");
    throw error;
   }
  };
  try{
   const productionSourcePath=fileURLToPath(new URL("../../../content/seed/stage-one-listening-script-pack.json",import.meta.url));
   const productionSource=JSON.parse(await readFile(productionSourcePath,"utf8")) as StageOneListeningSource;
   expect(productionSource.audio_assets).toHaveLength(33);
   productionScriptIds.push(...productionSource.audio_assets.map(item=>item.id));
   await importSource(productionSource);
   await importSource({version:"integration-test",audio_assets:[sourceScript]});
   for(let index=0;index<roles.length;index++){
    const account=await pool.query<{id:string}>(
     "INSERT INTO admin_accounts(email_normalized,password_hash,status) VALUES($1,$2,'active') RETURNING id",
     [emails[index],passwordHash(password)]
    );
    const adminId=account.rows[0]!.id;
    adminIds.push(adminId);
    await pool.query(
     "INSERT INTO admin_account_roles(admin_account_id,admin_role_id) SELECT $1,id FROM admin_roles WHERE code=$2",
     [adminId,roles[index]]
    );
   }

   // Multi-role reviewers should see private details for every role they hold, and no others.
   const multiRoleEmail="multi-role-"+suffix+"@example.test";
   const multiRoleAccount=await pool.query<{id:string}>(
    "INSERT INTO admin_accounts(email_normalized,password_hash,status) VALUES($1,$2,'active') RETURNING id",
    [multiRoleEmail,passwordHash(password)]
   );
   const multiRoleId=multiRoleAccount.rows[0]!.id;
   adminIds.push(multiRoleId);
   await pool.query(
    "INSERT INTO admin_account_roles(admin_account_id,admin_role_id) SELECT $1,id FROM admin_roles WHERE code=ANY($2::text[])",
    [multiRoleId,[roles[0],roles[2]]]
   );

   // Superadmins may inspect the editorial queue but cannot impersonate an assigned reviewer.
   const superadminEmail="superadmin-"+suffix+"@example.test";
   const superadminAccount=await pool.query<{id:string}>(
    "INSERT INTO admin_accounts(email_normalized,password_hash,status) VALUES($1,$2,'active') RETURNING id",
    [superadminEmail,passwordHash(password)]
   );
   const superadminId=superadminAccount.rows[0]!.id;
   adminIds.push(superadminId);
   await pool.query(
    "INSERT INTO admin_account_roles(admin_account_id,admin_role_id) SELECT $1,id FROM admin_roles WHERE code='superadmin'",
    [superadminId]
   );
   // An authenticated administrator without an editorial role cannot inspect the review queue.
   const unassignedEmail="unassigned-"+suffix+"@example.test";
   const unassignedAccount=await pool.query<{id:string}>(
    "INSERT INTO admin_accounts(email_normalized,password_hash,status) VALUES($1,$2,'active') RETURNING id",
    [unassignedEmail,passwordHash(password)]
   );
   const unassignedId=unassignedAccount.rows[0]!.id;
   adminIds.push(unassignedId);
   const unassignedLogin=await app.inject({
    method:"POST",url:"/api/v1/admin/auth/login",payload:{email:unassignedEmail,password}
   });
   // Accounts without an explicitly provisioned admin role are rejected at sign-in.
   expect(unassignedLogin.statusCode).toBe(403);
   expect(unassignedLogin.json().error.code).toBe("SUPERADMIN_REQUIRED");

   const superadminLogin=await app.inject({
    method:"POST",url:"/api/v1/admin/auth/login",payload:{email:superadminEmail,password}
   });
   expect(superadminLogin.statusCode).toBe(200);
   const superadminHeaders={authorization:"Bearer "+superadminLogin.json().access_token};
   const superadminQueue=await app.inject({
    method:"GET",url:"/api/v1/admin/educator/curriculum/listening-scripts/review-queue",headers:superadminHeaders
   });
   expect(superadminQueue.statusCode).toBe(200);
   expect(superadminQueue.json().items.some((item:{id:string})=>item.id===scriptId)).toBe(true);
   const productionQueueItems=superadminQueue.json().items.filter((item:{id:string})=>productionScriptIds.includes(item.id));
   expect(productionQueueItems).toHaveLength(33);
   expect(productionQueueItems.every((item:{approved:boolean;reviews:Array<{status:string}>})=>
    item.approved===false&&item.reviews.length===3&&item.reviews.every(review=>review.status==="pending")
   )).toBe(true);
   const superadminSignoff=await app.inject({
    method:"POST",
    url:"/api/v1/admin/educator/curriculum/listening-scripts/"+encodeURIComponent(scriptId)+"/reviews/kerala_malayalam_editor",
    headers:superadminHeaders,
    payload:{status:"approved"}
   });
   expect(superadminSignoff.statusCode).toBe(403);
   expect(superadminSignoff.json().error.code).toBe("LISTENING_REVIEW_ROLE_REQUIRED");

   const reviewerHeaders:Array<{authorization:string}>=[];
   for(let index=0;index<roles.length;index++){
    const login=await app.inject({
     method:"POST",url:"/api/v1/admin/auth/login",
     payload:{email:emails[index],password}
    });
    expect(login.statusCode).toBe(200);
    expect(login.json().admin.roles).toContain(roles[index]);
    const headers={authorization:"Bearer "+login.json().access_token};
    reviewerHeaders.push(headers);

    const queue=await app.inject({
     method:"GET",
     url:"/api/v1/admin/educator/curriculum/listening-scripts/review-queue",
     headers
    });
    expect(queue.statusCode).toBe(200);
    const roleQueueItems=queue.json().items.filter((item:{id:string})=>productionScriptIds.includes(item.id));
    expect(roleQueueItems).toHaveLength(33);
    expect(roleQueueItems.every((item:{approved:boolean;reviews:Array<{reviewer_role:string;status:string;reviewer_email:string|null}>})=>
     item.approved===false&&item.reviews.length===3&&
     item.reviews.find(review=>review.reviewer_role===roles[index])?.status==="pending"&&
     item.reviews.every(review=>review.reviewer_role===roles[index]||review.reviewer_email===null)
    )).toBe(true);
    const queuedScript=queue.json().items.find((item:{id:string})=>item.id===scriptId);
    expect(queuedScript).toBeDefined();
    expect(queuedScript.approved).toBe(false);
   }

   const crossRole=await app.inject({
    method:"POST",
    url:"/api/v1/admin/educator/curriculum/listening-scripts/"+encodeURIComponent(scriptId)+"/reviews/english_language_editor",
    headers:reviewerHeaders[0]!,
    payload:{status:"approved"}
   });
   expect(crossRole.statusCode).toBe(403);
   expect(crossRole.json().error.code).toBe("LISTENING_REVIEW_ROLE_REQUIRED");

   const missingChangeNote=await app.inject({
    method:"POST",
    url:"/api/v1/admin/educator/curriculum/listening-scripts/"+encodeURIComponent(scriptId)+"/reviews/"+roles[0],
    headers:reviewerHeaders[0]!,
    payload:{status:"changes_requested"}
   });
   expect(missingChangeNote.statusCode).toBe(400);
   expect(missingChangeNote.json().error.code).toBe("VALIDATION_ERROR");

   const started=await app.inject({
    method:"POST",
    url:"/api/v1/admin/educator/curriculum/listening-scripts/"+encodeURIComponent(scriptId)+"/reviews/"+roles[0],
    headers:reviewerHeaders[0]!,
    payload:{status:"in_review"}
   });
   expect(started.statusCode).toBe(200);
   expect(started.json().script_approved).toBe(false);

   const firstApproval=await app.inject({
    method:"POST",
    url:"/api/v1/admin/educator/curriculum/listening-scripts/"+encodeURIComponent(scriptId)+"/reviews/"+roles[0],
    headers:reviewerHeaders[0]!,
    payload:{status:"approved",notes:"Malayalam wording reviewed for clarity."}
   });
   expect(firstApproval.statusCode).toBe(200);
   expect(firstApproval.json().script_approved).toBe(false);
   expect(firstApproval.json().published).toBe(false);

   // The final two distinct editorial roles approve concurrently. Both responses
   // must observe the committed aggregate after per-script transaction locking.
   const concurrentApprovals=await Promise.all([1,2].map(index=>app.inject({
    method:"POST",
    url:"/api/v1/admin/educator/curriculum/listening-scripts/"+encodeURIComponent(scriptId)+"/reviews/"+roles[index],
    headers:reviewerHeaders[index]!,
    payload:{status:"approved",notes:index===1?"English phrasing reviewed.":"Assessment evidence reviewed."}
   })));
   expect(concurrentApprovals.map(response=>response.statusCode)).toEqual([200,200]);
   expect(concurrentApprovals.map(response=>response.json().script_approved).sort()).toEqual([false,true]);
   expect(concurrentApprovals.every(response=>response.json().published===false)).toBe(true);
   const completedQueue=await app.inject({
    method:"GET",
    url:"/api/v1/admin/educator/curriculum/listening-scripts/review-queue",
    headers:reviewerHeaders[0]!
   });
   const completedScript=completedQueue.json().items.find((item:{id:string})=>item.id===scriptId);
   expect(completedScript.approved).toBe(true);
   expect(completedScript.reviews).toHaveLength(3);
   expect(completedScript.reviews.every((review:{status:string})=>review.status==="approved")).toBe(true);

   // A reviewer sees their own reviewer's identity only; superadmins can inspect all.
   const reviewerPrivacyQueue=await app.inject({
    method:"GET",
    url:"/api/v1/admin/educator/curriculum/listening-scripts/review-queue",
    headers:reviewerHeaders[0]!
   });
   const privateScript=reviewerPrivacyQueue.json().items.find((item:{id:string})=>item.id===scriptId);
   expect(privateScript.reviews.find((review:{reviewer_role:string})=>review.reviewer_role===roles[0]).reviewer_email).toBe(emails[0]);
   expect(privateScript.reviews.find((review:{reviewer_role:string})=>review.reviewer_role===roles[0]).notes).toBe("Malayalam wording reviewed for clarity.");
   expect(privateScript.reviews.find((review:{reviewer_role:string})=>review.reviewer_role===roles[0]).reviewed_at).toBeTruthy();
   expect(privateScript.reviews.filter((review:{reviewer_role:string})=>review.reviewer_role!==roles[0]).every((review:{reviewed_at:string|null;reviewer_email:string|null;notes:string|null})=>review.reviewed_at===null&&review.reviewer_email===null&&review.notes===null)).toBe(true);
   const superadminPrivacyQueue=await app.inject({
    method:"GET",
    url:"/api/v1/admin/educator/curriculum/listening-scripts/review-queue",
    headers:superadminHeaders
   });
   const superadminPrivateScript=superadminPrivacyQueue.json().items.find((item:{id:string})=>item.id===scriptId);
   expect(superadminPrivateScript.reviews.map((review:{reviewer_email:string|null})=>review.reviewer_email).sort()).toEqual([...emails].sort());
   expect(superadminPrivateScript.reviews.map((review:{notes:string|null})=>review.notes).sort()).toEqual(["Assessment evidence reviewed.","English phrasing reviewed.","Malayalam wording reviewed for clarity."].sort());
   expect(superadminPrivateScript.reviews.every((review:{reviewed_at:string|null})=>Boolean(review.reviewed_at))).toBe(true);

   const multiRoleLogin=await app.inject({
    method:"POST",url:"/api/v1/admin/auth/login",payload:{email:multiRoleEmail,password}
   });
   expect(multiRoleLogin.statusCode).toBe(200);
   expect(multiRoleLogin.json().admin.roles).toEqual(expect.arrayContaining([roles[0],roles[2]]));
   const multiRoleQueue=await app.inject({
    method:"GET",url:"/api/v1/admin/educator/curriculum/listening-scripts/review-queue",
    headers:{authorization:"Bearer "+multiRoleLogin.json().access_token}
   });
   expect(multiRoleQueue.statusCode).toBe(200);
   expect(multiRoleQueue.json().reviewer_roles).toEqual(expect.arrayContaining([roles[0],roles[2]]));
   const multiRoleScript=multiRoleQueue.json().items.find((item:{id:string})=>item.id===scriptId);
   expect(multiRoleScript).toBeDefined();
   expect(multiRoleScript.reviews.find((review:{reviewer_role:string})=>review.reviewer_role===roles[0])).toMatchObject({
    reviewer_email:emails[0],notes:"Malayalam wording reviewed for clarity."
   });
   expect(multiRoleScript.reviews.find((review:{reviewer_role:string})=>review.reviewer_role===roles[2])).toMatchObject({
    reviewer_email:emails[2],notes:"Assessment evidence reviewed."
   });
   expect(multiRoleScript.reviews.find((review:{reviewer_role:string})=>review.reviewer_role===roles[0])?.reviewed_at).toEqual(expect.any(String));
   expect(multiRoleScript.reviews.find((review:{reviewer_role:string})=>review.reviewer_role===roles[2])?.reviewed_at).toEqual(expect.any(String));
   expect(multiRoleScript.reviews.find((review:{reviewer_role:string})=>review.reviewer_role===roles[1])).toMatchObject({
    reviewer_email:null,notes:null,reviewed_at:null
   });

   const duplicate=await app.inject({
    method:"POST",
    url:"/api/v1/admin/educator/curriculum/listening-scripts/"+encodeURIComponent(scriptId)+"/reviews/"+roles[2],
    headers:reviewerHeaders[2]!,
    payload:{status:"in_review"}
   });
   expect(duplicate.statusCode).toBe(409);
   expect(duplicate.json().error.code).toBe("LISTENING_SCRIPT_REVIEW_FINAL");

   const persisted=await pool.query<{reviewer_role:string;status:string;reviewer_admin_account_id:string} & Record<string,unknown>>(
    "SELECT reviewer_role,status,reviewer_admin_account_id FROM stage_one_listening_script_reviews WHERE listening_script_id=$1 ORDER BY reviewer_role",
    [scriptId]
   );
   expect(persisted.rows).toHaveLength(3);
   expect(persisted.rows.every(row=>row.status==="approved")).toBe(true);
   expect(persisted.rows.every(row=>adminIds.includes(row.reviewer_admin_account_id))).toBe(true);

   // Run the production importer against the same source after all three roles approved.
   await importSource({version:"integration-test",audio_assets:[sourceScript]});
   const preserved=await pool.query<{status:string;reviewer_admin_account_id:string}>(
    "SELECT status,reviewer_admin_account_id FROM stage_one_listening_script_reviews WHERE listening_script_id=$1",
    [scriptId]
   );
   expect(preserved.rows).toHaveLength(3);
   expect(preserved.rows.every(row=>row.status==="approved"&&adminIds.includes(row.reviewer_admin_account_id))).toBe(true);

   // A real content change at the same source version invalidates every sign-off.
   await importSource({version:"integration-test",audio_assets:[{...sourceScript,turns:[{speaker:"Gabroo",text:"Hello again."}]}]});
   const reset=await pool.query<{status:string;reviewer_admin_account_id:string|null;reviewed_at:Date|null}>(
    "SELECT status,reviewer_admin_account_id,reviewed_at FROM stage_one_listening_script_reviews WHERE listening_script_id=$1",
    [scriptId]
   );
   expect(reset.rows).toHaveLength(3);
   expect(reset.rows.every(row=>row.status==="pending"&&row.reviewer_admin_account_id===null&&row.reviewed_at===null)).toBe(true);

   const audit=await pool.query<{count:string}>(
    "SELECT count(*)::text AS count FROM admin_audit_events WHERE resource_type='listening_script' AND resource_id=$1 AND action='curriculum.listening_script.reviewed'",
    [scriptId]
   );
   expect(Number(audit.rows[0]?.count??0)).toBe(4);
  }finally{
   await pool.query("DELETE FROM admin_audit_events WHERE resource_type='listening_script' AND resource_id=$1",[scriptId]);
   await pool.query("DELETE FROM stage_one_listening_script_reviews WHERE listening_script_id=$1",[scriptId]);
   await pool.query("DELETE FROM stage_one_listening_scripts WHERE id=$1",[scriptId]);
   if(productionScriptIds.length){
    await pool.query("DELETE FROM stage_one_listening_script_reviews WHERE listening_script_id=ANY($1::text[])",[productionScriptIds]);
    await pool.query("DELETE FROM stage_one_listening_scripts WHERE id=ANY($1::text[])",[productionScriptIds]);
   }
   if(adminIds.length){
    await pool.query("DELETE FROM admin_sessions WHERE admin_account_id=ANY($1::uuid[])",[adminIds]);
    await pool.query("DELETE FROM admin_account_roles WHERE admin_account_id=ANY($1::uuid[])",[adminIds]);
    await pool.query("DELETE FROM admin_accounts WHERE id=ANY($1::uuid[])",[adminIds]);
   }
   importerClient.release();
   await app.close();
  }
 });
});
