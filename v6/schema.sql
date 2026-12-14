-- Datos privados. La función del juego comprueba la sesión y nunca devuelve la mano contraria.
create schema if not exists caida;
revoke all on schema caida from public, anon, authenticated;
create table caida.users(
 id text primary key,name text not null unique,pass boolean not null,token text unique,expires bigint,
 bonus integer not null default 0, look jsonb not null default '{}', created timestamptz not null default now());
create unique index nick on caida.users(lower(name));
create table caida.games(code text primary key,a text not null references caida.users,b text,bet int not null check(bet in (0,50,100,250)),state text,winner text,ts bigint,rev int not null default 0,quick int,started timestamptz default now());
create index ga on caida.games(a,winner,ts desc);
create index gb on caida.games(b,winner,ts desc);
create table caida.inventory(owner text references caida.users,item text,price integer not null check(price>0),purchased timestamptz not null default now(),primary key(owner,item));
alter table caida.users enable row level security;
alter table caida.games enable row level security;
alter table caida.inventory enable row level security;
revoke all on all tables in schema caida from public,anon,authenticated;