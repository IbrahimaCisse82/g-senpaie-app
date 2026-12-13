DROP POLICY IF EXISTS "Anyone can view logos" ON storage.objects;
CREATE POLICY "Users can list own logos" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'logos' AND (storage.foldername(name))[1] = (auth.uid())::text);