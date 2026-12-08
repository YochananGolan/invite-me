-- Private editor sources. Apply to the intended development environment first.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('invitation-media', 'invitation-media', false, 5242880, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "invitation media owner read" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'invitation-media' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "invitation media owner insert" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'invitation-media' AND (storage.foldername(name))[1] = auth.uid()::text);
-- No overwrite policy: saved invitation assets are immutable.
CREATE POLICY "invitation media owner delete" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'invitation-media' AND (storage.foldername(name))[1] = auth.uid()::text);
