begin;
create schema if not exists rcc;
revoke all on schema rcc from public,anon,authenticated;
grant usage on schema rcc to authenticated,service_role;
set local search_path=rcc,public;
create table if not exists admins(user_id uuid primary key references auth.users,created_at timestamptz default now());
create or replace function rcc.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(auth.jwt()->>'aal'='aal2' and exists(select 1 from rcc.admins where user_id=auth.uid()),false)
$$;
revoke all on function rcc.is_admin() from public;
grant execute on function rcc.is_admin() to authenticated;
create table if not exists lots(id uuid primary key default gen_random_uuid(),source text not null,number text not null,purchased date not null,bid integer not null check(bid>=0),premium integer not null check(premium>=0),freight integer not null check(freight>=0),tax integer not null check(tax>=0),other integer not null check(other>=0),unique(source,number));
create table if not exists units(id text primary key,lot uuid not null references lots,serial text unique,bulk boolean not null default false,stage text not null,notes text,weight integer not null default 1 check(weight>0),sanitization text,safe boolean not null default false,web_qty integer not null default 0 check(web_qty>=0),external_qty integer not null default 0 check(external_qty>=0),check(bulk or web_qty+external_qty<=1));
create table if not exists inspections(id uuid primary key default gen_random_uuid(),unit text not null references units,results jsonb not null,defects text not null,evidence text not null);
create table if not exists repairs(id uuid primary key default gen_random_uuid(),unit text not null references units,detail text not null);
create table if not exists costs(id uuid primary key default gen_random_uuid(),unit text not null references units,kind text not null,amount integer not null check(amount>=0));
create table if not exists products(id text primary key references units,title text not null,condition text not null check(condition in ('Used','Refurbished','Parts only')),specs jsonb not null,price integer not null check(price>0),published boolean not null default false);
create table if not exists photos(id uuid primary key default gen_random_uuid(),product text not null references products,object_key text not null unique,alt text not null,position integer not null check(position>=0));
create table if not exists listings(id uuid primary key default gen_random_uuid(),unit text not null references units,channel text not null,external_id text not null,ended_at timestamptz,unique(channel,external_id));
create table if not exists customers(id uuid primary key default gen_random_uuid(),account uuid unique references auth.users,email text not null);
create table if not exists orders(id uuid primary key default gen_random_uuid(),customer uuid references customers,status text not null,channel text not null,total integer not null check(total>=0),tax integer not null check(tax>=0),shipping integer not null check(shipping>=0),fees integer check(fees>=0),session_id text unique,expires_at timestamptz);
create table if not exists reservations(id uuid primary key default gen_random_uuid(),order_id uuid not null references orders,unit text not null references units,qty integer not null check(qty>0),expires_at timestamptz not null,state text not null,unique(order_id,unit));
create table if not exists lines(id uuid primary key default gen_random_uuid(),order_id uuid not null references orders,product text not null references products,snapshot jsonb not null,qty integer not null check(qty>0),price integer not null check(price>0),cost integer check(cost>=0));
create or replace function immutable() returns trigger language plpgsql as $$begin raise exception 'Immutable order line'; end$$;
drop trigger if exists immutable_line on lines;
create trigger immutable_line before update or delete on lines for each row execute function immutable();
create table if not exists payments(id text primary key,order_id uuid not null references orders,amount integer not null check(amount>=0),state text not null);
create table if not exists refunds(id text primary key,payment text not null references payments,amount integer not null check(amount>0),state text not null);
create table if not exists shipments(id uuid primary key default gen_random_uuid(),order_id uuid not null references orders,carrier text,tracking text,cost integer check(cost>=0),packed jsonb not null);
create table if not exists appointments(id uuid primary key default gen_random_uuid(),order_id uuid not null references orders,slot timestamptz not null,status text not null);
create unique index if not exists booked on appointments(slot) where status='confirmed';
create table if not exists audit_events(id uuid primary key default gen_random_uuid(),actor uuid,action text not null,record_id text);
create table if not exists provider_events(id text primary key,kind text not null,state text not null);
create table if not exists outbox(id text primary key,order_id uuid not null references orders,kind text not null,attempts integer default 0 check(attempts>=0),sent_at timestamptz,last_error text);
create index if not exists pending on reservations(expires_at,state);
create index if not exists customer_orders on orders(customer);
create index if not exists lot_units on units(lot);
create index if not exists order_lines on lines(order_id);
create index if not exists inspection_unit on inspections(unit);
do $$declare t text;
begin
 for t in select tablename from pg_tables where schemaname='rcc' loop
 execute format('alter table rcc.%I add column if not exists created_at timestamptz not null default now()',t);
 execute format('alter table rcc.%I enable row level security',t);
 execute format('revoke all on rcc.%I from anon,authenticated,public',t);
 execute format('grant all on rcc.%I to service_role',t);
 if t<>'admins' then
 execute format('grant select on rcc.%I to authenticated',t);
 execute format('drop policy if exists operator_read on rcc.%I',t);
 execute format('create policy operator_read on rcc.%I for select to authenticated using (rcc.is_admin())',t);
 end if;
 end loop;
end$$;
create or replace function rcc.hold(p_order uuid,p_unit text,p_qty integer) returns void language plpgsql set search_path=rcc as $$
declare expiry timestamptz;
begin
 select expires_at into expiry from orders where id=p_order and status='pending' and expires_at>now() for update;
 if expiry is null or p_qty<=0 then raise exception 'Invalid hold'; end if;
 update units u set web_qty=web_qty-p_qty where id=p_unit and web_qty>=p_qty and stage='listed' and safe and sanitization is not null
 and exists(select 1 from products where id=u.id and published)
 and exists(select 1 from photos where product=u.id)
 and exists(select 1 from inspections where unit=u.id)
 and (bulk or not exists(select 1 from listings where unit=u.id and ended_at is null));
 if not found then raise exception 'Unavailable'; end if;
 insert into reservations(order_id,unit,qty,expires_at,state) values(p_order,p_unit,p_qty,expiry,'held');
end$$;
revoke all on function rcc.hold(uuid,text,integer) from public,anon,authenticated;
grant execute on function rcc.hold(uuid,text,integer) to service_role;
commit;
