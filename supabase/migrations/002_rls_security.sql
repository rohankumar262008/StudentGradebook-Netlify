-- ============================================================================
-- Student Gradebook & CGPA Evaluation System
-- Supabase Security Migration 002: Row Level Security (RLS)
--
-- Enables RLS on all 5 tables with NO permissive policies for anon or
-- authenticated client roles. Direct browser access via the Supabase anon key
-- is denied by default; only Netlify Functions using SUPABASE_SERVICE_ROLE_KEY
-- on the server can query/mutate data after verifying the student's JWT.
-- ============================================================================

ALTER TABLE semesters ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE marks ENABLE ROW LEVEL SECURITY;
ALTER TABLE grade_configuration ENABLE ROW LEVEL SECURITY;
