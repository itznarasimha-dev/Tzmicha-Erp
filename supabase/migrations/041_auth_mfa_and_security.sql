-- =============================================================================
-- 041_auth_mfa_and_security.sql
-- Totally ERP: Phase 3 Authentication, Authorization, Lockout, MFA, Step-Up & Delegation
-- Strictly additive, idempotent, RLS-enabled, FK RESTRICT, transaction-safe.
-- =============================================================================

-- 1. User Security Profiles (Lockout, Password Aging, MFA, Delegation)
create table if not exists erp.user_security_profiles (
  id                     uuid primary key default gen_random_uuid(),
  org_id                 uuid not null references erp.organizations(id) on delete restrict,
  user_id                uuid not null unique references erp.users(id) on delete restrict,
  failed_login_attempts  int not null default 0,
  locked_until           timestamptz,
  password_changed_at    timestamptz not null default now(),
  mfa_enabled            boolean not null default false,
  mfa_enforced           boolean not null default false,
  mfa_secret             text, -- Encrypted/Base32 TOTP secret
  recovery_codes         text[] not null default '{}',
  delegated_to_user_id   uuid references erp.users(id) on delete set null,
  delegation_valid_until timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

alter table erp.user_security_profiles enable row level security;

drop policy if exists user_security_profiles_org_isolation on erp.user_security_profiles;
create policy user_security_profiles_org_isolation on erp.user_security_profiles
  for all using (org_id = erp.current_org_id());

-- 2. User Active Sessions & Step-Up Grant Tracking
create table if not exists erp.user_sessions (
  id                      uuid primary key default gen_random_uuid(),
  org_id                  uuid not null references erp.organizations(id) on delete restrict,
  user_id                 uuid not null references erp.users(id) on delete cascade,
  token_hash              text not null unique,
  ip_address              text,
  user_agent              text,
  step_up_authenticated_at timestamptz, -- Valid for 15 minutes from timestamp
  step_up_purpose         text,
  revoked_at              timestamptz,
  revocation_reason       text,
  created_at              timestamptz not null default now(),
  expires_at              timestamptz not null default (now() + interval '8 hours')
);

create index if not exists user_sessions_user_active_idx 
  on erp.user_sessions (user_id, revoked_at, expires_at);

alter table erp.user_sessions enable row level security;

drop policy if exists user_sessions_org_isolation on erp.user_sessions;
create policy user_sessions_org_isolation on erp.user_sessions
  for all using (org_id = erp.current_org_id());

-- 3. Automatic Session Revocation Trigger on User Offboarding / Inactivity
create or replace function erp.handle_user_offboarding()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, erp
as $$
begin
  if new.status in ('inactive', 'suspended', 'terminated') and old.status = 'active' then
    -- Revoke all active sessions immediately
    update erp.user_sessions
       set revoked_at = now(),
           revocation_reason = 'user_offboarded_or_deactivated'
     where user_id = new.id
       and revoked_at is null;

    -- Clear any active delegation
    update erp.user_security_profiles
       set delegated_to_user_id = null,
           delegation_valid_until = null,
           updated_at = now()
     where user_id = new.id;

    -- Reassign pending approval requests to Admin or unassign
    update erp.approval_requests
       set assigned_to = null,
           updated_at = now()
     where assigned_to = new.id
       and status = 'Pending';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_user_offboarding on erp.users;
create trigger trg_user_offboarding
  after update of status on erp.users
  for each row execute function erp.handle_user_offboarding();
