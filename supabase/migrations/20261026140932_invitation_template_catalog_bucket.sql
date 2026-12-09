-- Applied to meet-m-dev via MCP; only the trusted importer writes catalog assets.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('invitation-templates', 'invitation-templates', true, 5242880, array['image/png', 'image/webp'])
on conflict (id) do nothing;
