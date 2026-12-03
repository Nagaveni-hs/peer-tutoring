# Peer Tutoring Database Setup

1. Create the database in PostgreSQL:
   `createdb peer_tutoring_db`

2. Run the schema script:
   `psql -d peer_tutoring_db -f database/schema.sql`

3. Run the seed script (optional sample data):
   `psql -d peer_tutoring_db -f database/seed.sql`