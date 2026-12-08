-- Billing reads successful rows as proof of payment. Only the server may write them.
revoke insert, update, delete, truncate on table public.transactions from public, anon, authenticated;
drop policy if exists "Users can insert own transactions" on public.transactions;

-- The same verified charge cannot grant quota to two orders on one terminal.
create unique index transactions_verified_provider_charge
on public.transactions ((transaction_data->>'provider_terminal'), transaction_index)
where status = 'success'
  and transaction_data->>'provider_terminal' is not null
  and transaction_index is not null;

-- Only open a real checkout after the restricted writer migration is installed.
create function public.tranzila_verification_ready()
returns boolean language sql stable security invoker set search_path='' as $$
  select public.invitation_billing_ready()
    and not pg_catalog.has_table_privilege('authenticated', 'public.transactions', 'INSERT')
    and not pg_catalog.has_table_privilege('anon', 'public.transactions', 'INSERT');
$$;
revoke all on function public.tranzila_verification_ready() from public, anon, authenticated;
grant execute on function public.tranzila_verification_ready() to service_role;
