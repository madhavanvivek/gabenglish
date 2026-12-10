-- Register the dedicated human audio QA reviewer role.
-- No reviewer accounts are created or assigned by this migration.
INSERT INTO admin_roles(code,name)
VALUES ('audio_qa','Audio QA Reviewer')
ON CONFLICT(code) DO NOTHING;
