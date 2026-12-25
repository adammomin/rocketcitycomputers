import { seed } from "../lib/seed.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
test("repeat migrations, deny customer reads and promotion, hold last unit once", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql as $$select null::uuid$$;
 create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$;
 create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
 create table storage.objects(bucket_id text);`);
    for (let i = 0; i < 2; i++)
      for (const name of ["001_store", "002_storage", "003_product_photos"])
        await db.exec(
          readFileSync("supabase/migrations/" + name + ".sql", "utf8"),
        );
    await db.exec(`set search_path=rcc,public;
 insert into lots(source,number,purchased,bid,premium,freight,tax,other) values('demo','A',current_date,100,0,0,0,0);
 insert into units(id,lot,stage,web_qty,safe,sanitization) select 'one',id,'listed',1,true,'record' from lots;
 insert into inspections(unit,results,defects,evidence) values('one','{}','test','record');
 insert into products values('one','Sample','Used','{}',100,true);
 insert into photos(product,object_key,alt,position) values('one','photo','demo',0);
 insert into orders(status,channel,total,tax,shipping,expires_at) select 'pending','web',100,0,0,now()+interval '30 minutes' from generate_series(1,2);
 set role authenticated;`);
    assert.equal((await db.query("select * from rcc.units")).rows.length, 0);
    await assert.rejects(
      db.exec("insert into rcc.admins values(gen_random_uuid())"),
      /permission denied/,
    );
    await db.exec("reset role");
    // Exercise the relational photo schema with the same isolated demo seed.
    await db.query(
      "create temporary table samples as select value as item from jsonb_array_elements($1::jsonb)",
      [JSON.stringify(seed())],
    );
    await db.exec(`
     insert into units(id,lot,stage,web_qty,bulk)
     select item->>'id',lots.id,'received',(item->>'qty')::int,(item->>'bulk')::boolean from samples cross join lots;
     insert into products(id,title,condition,specs,price,cosmetic)
     select item->>'id',item->>'name',item->>'grade',item->'specs',(item->>'price')::int,item->>'cosmetic' from samples;
     insert into photos(product,object_key,alt,position,source)
     select item->>'id',photo->>'url',photo->>'alt',ordinality-1,photo->>'source' from samples,jsonb_array_elements(item->'photos') with ordinality as p(photo,ordinality);
    `);
    assert.equal(
      (
        await db.query(
          "select product from photos group by product having count(*)=10",
        )
      ).rows.length,
      20,
    );
    await assert.rejects(
      db.exec(
        "insert into photos(product,object_key,alt,position) values('one','eleven','out of range',10)",
      ),
      /photo_slot_range/,
    );
    const ids = (await db.query<{ id: string }>("select id from orders")).rows;
    const results = await Promise.allSettled(
      ids.map((o) => db.query("select rcc.hold($1,'one',1)", [o.id])),
    );
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal((await db.query("select * from reservations")).rows.length, 1);
  } finally {
    await db.close();
  }
});
