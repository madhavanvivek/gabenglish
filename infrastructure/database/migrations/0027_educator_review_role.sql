-- Add a separately assignable educator role for Stage 1 evidence review.
-- No existing administrator is granted this role automatically.
INSERT INTO admin_roles(code,name)
VALUES ('educator','Educator Reviewer')
ON CONFLICT(code) DO NOTHING;

COMMENT ON TABLE admin_roles IS 'Administrative roles; educator review permission is assigned explicitly and separately from superadmin.';
