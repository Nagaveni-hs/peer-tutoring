INSERT INTO student (usn, name, mail_id, password_hash, phno, dept, sem, batch, section)
VALUES
  ('4VV24CI001', 'Aarav Kulkarni', 'aarav.k@example.edu', 'hash_stu_01', '9845000001', 'CSE (AI & ML)', 3, '2024-2028', 'A'),
  ('4VV24CI002', 'Ananya Hegde', 'ananya.h@example.edu', 'hash_stu_02', '9845000002', 'CSE (AI & ML)', 3, '2024-2028', 'A'),
  ('4VV24CI003', 'Bhuvan Shetty', 'bhuvan.s@example.edu', 'hash_stu_03', '9845000003', 'CSE (AI & ML)', 3, '2024-2028', 'A'),
  ('4VV24CI004', 'Charvi Gowda', 'charvi.g@example.edu', 'hash_stu_04', '9845000004', 'CSE (AI & ML)', 3, '2024-2028', 'A'),
  ('4VV24CI005', 'Darshan Rao', 'darshan.r@example.edu', 'hash_stu_05', '9845000005', 'CSE (AI & ML)', 3, '2024-2028', 'B'),
  ('4VV24CI006', 'Deepika Nair', 'deepika.n@example.edu', 'hash_stu_06', '9845000006', 'CSE (AI & ML)', 3, '2024-2028', 'B'),
  ('4VV24CI007', 'Eshan Bhat', 'eshan.b@example.edu', 'hash_stu_07', '9845000007', 'CSE (AI & ML)', 3, '2024-2028', 'B'),
  ('4VV24CI008', 'Farah Khan', 'farah.k@example.edu', 'hash_stu_08', '9845000008', 'CSE (AI & ML)', 3, '2024-2028', 'B'),
  ('4VV23CI009', 'Gautam Joshi', 'gautam.j@example.edu', 'hash_stu_09', '9845000009', 'CSE (AI & ML)', 5, '2023-2027', 'A'),
  ('4VV23CI010', 'Harshita Patil', 'harshita.p@example.edu', 'hash_stu_10', '9845000010', 'CSE (AI & ML)', 5, '2023-2027', 'A')
ON CONFLICT (usn) DO NOTHING;

INSERT INTO faculty (emp_code, name, mail_id, password_hash, phno, dept, is_peer_tutoring_incharge)
VALUES
  ('EMP201', 'Prof. Raghavendra M', 'raghavendra.m@example.edu', 'hash_fac_01', '9900100001', 'CSE (AI & ML)', FALSE),
  ('EMP202', 'Prof. Kavitha R', 'kavitha.r@example.edu', 'hash_fac_02', '9900100002', 'CSE (AI & ML)', FALSE),
  ('EMP203', 'Prof. Sandeep V', 'sandeep.v@example.edu', 'hash_fac_03', '9900100003', 'CSE (AI & ML)', FALSE),
  ('EMP204', 'Prof. Shwetha N', 'shwetha.n@example.edu', 'hash_fac_04', '9900100004', 'CSE (AI & ML)', FALSE),
  ('EMP205', 'Prof. Manoj K', 'manoj.k@example.edu', 'hash_fac_05', '9900100005', 'CSE (AI & ML)', FALSE),
  ('EMP206', 'Prof. Divya S', 'divya.s@example.edu', 'hash_fac_06', '9900100006', 'CSE (AI & ML)', FALSE),
  ('EMP207', 'Prof. Kiran B', 'kiran.b@example.edu', 'hash_fac_07', '9900100007', 'CSE (AI & ML)', FALSE),
  ('EMP208', 'Prof. Pooja H', 'pooja.h@example.edu', 'hash_fac_08', '9900100008', 'CSE (AI & ML)', FALSE),
  ('EMP209', 'Prof. Vikram T', 'vikram.t@example.edu', 'hash_fac_09', '9900100009', 'CSE (AI & ML)', FALSE),
  ('EMP210', 'Dr. Ashwini P', 'ashwini.p@example.edu', 'hash_fac_10', '9900100010', 'CSE (AI & ML)', TRUE)
ON CONFLICT (mail_id) DO NOTHING;

INSERT INTO course_offering (course_code, course_name, sem, section, handling_faculty_id)
VALUES
  ('BAI301', 'Data Structures & Algorithms', 3, 'A', 1),
  ('BAI302', 'Object Oriented Programming with Java', 3, 'A', 2),
  ('BAI303', 'Operating Systems', 3, 'A', 3),
  ('BAI304', 'Database Management Systems', 3, 'A', 4),
  ('BAI301', 'Data Structures & Algorithms', 3, 'B', 5),
  ('BAI302', 'Object Oriented Programming with Java', 3, 'B', 6),
  ('BAI303', 'Operating Systems', 3, 'B', 7),
  ('BAI304', 'Database Management Systems', 3, 'B', 8),
  ('BAI501', 'Machine Learning', 5, 'A', 9),
  ('BAI502', 'Design & Analysis of Algorithms', 5, 'A', 10)
ON CONFLICT (course_code, sem, section) DO NOTHING;

INSERT INTO tutor_tutee_mapping (offering_id, round_name, tutor_usn, tutee_usn, status, finalized_at)
VALUES
  (1,  'IA-1', '4VV24CI001', '4VV24CI002', 'Finalized', '2026-09-10 10:30:00'),
  (1,  'IA-1', '4VV24CI001', '4VV24CI003', 'Finalized', '2026-09-10 10:30:00'),
  (2,  'IA-1', '4VV24CI002', '4VV24CI004', 'Finalized', '2026-09-11 11:00:00'),
  (3,  'IA-1', '4VV24CI001', '4VV24CI004', 'Finalized', '2026-09-12 09:45:00'),
  (4,  'IA-1', '4VV24CI003', '4VV24CI002', 'Draft',     NULL),
  (5,  'IA-1', '4VV24CI005', '4VV24CI006', 'Finalized', '2026-09-10 14:15:00'),
  (6,  'IA-1', '4VV24CI005', '4VV24CI007', 'Finalized', '2026-09-11 15:20:00'),
  (7,  'IA-1', '4VV24CI007', '4VV24CI008', 'Draft',     NULL),
  (9,  'IA-1', '4VV23CI009', '4VV23CI010', 'Finalized', '2026-09-13 12:00:00'),
  (10, 'IA-1', '4VV23CI009', '4VV23CI010', 'Finalized', '2026-09-14 16:00:00');

INSERT INTO tutoring_session (mapping_id, session_date, session_time, topic_covered, status, photo_url)
VALUES
  (1, '2026-09-15', '16:15:00', 'Linked Lists & Pointer Basics', 'Completed', '/uploads/sessions/sess_01.jpg'),
  (1, '2026-09-22', '16:15:00', 'Stacks & Queues Implementation', 'Completed', '/uploads/sessions/sess_02.jpg'),
  (2, '2026-09-16', '16:30:00', 'Recursion & Time Complexity', 'Completed', '/uploads/sessions/sess_03.jpg'),
  (3, '2026-09-17', '16:00:00', 'Classes, Objects & Constructors', 'Completed', '/uploads/sessions/sess_04.jpg'),
  (4, '2026-09-18', '16:15:00', 'Process States & Context Switch', 'Completed', '/uploads/sessions/sess_05.jpg'),
  (6, '2026-09-16', '16:15:00', 'Arrays & Binary Search', 'Completed', '/uploads/sessions/sess_06.jpg'),
  (7, '2026-09-19', '16:00:00', 'Inheritance & Interfaces', 'Scheduled', NULL),
  (9, '2026-09-20', '16:30:00', 'Linear Regression & Gradient Descent', 'Completed', '/uploads/sessions/sess_07.jpg'),
  (10, '2026-09-21', '16:15:00', 'Divide and Conquer & Merge Sort', 'Completed', '/uploads/sessions/sess_08.jpg'),
  (1, '2026-12-02', '16:15:00', 'Binary Trees Traversal Practice', 'Scheduled', NULL);

INSERT INTO student_bank_details (usn, account_holder_name, bank_name, account_number, ifsc_code)
VALUES
  ('4VV24CI001', 'Aarav Kulkarni', 'State Bank of India', '301100110001', 'SBIN0001021'),
  ('4VV24CI002', 'Ananya Hegde', 'Canara Bank', '110200220002', 'CNRB0002045'),
  ('4VV24CI003', 'Bhuvan Shetty', 'HDFC Bank', '501000330003', 'HDFC0000189'),
  ('4VV24CI004', 'Charvi Gowda', 'Karnataka Bank', '412000440004', 'KARB0000512'),
  ('4VV24CI005', 'Darshan Rao', 'Bank of Baroda', '209800550005', 'BARB0VJMYSU'),
  ('4VV24CI006', 'Deepika Nair', 'ICICI Bank', '008901660006', 'ICIC0000342'),
  ('4VV24CI007', 'Eshan Bhat', 'Union Bank of India', '560100770007', 'UBIN0556012'),
  ('4VV24CI008', 'Farah Khan', 'Punjab National Bank', '184200880008', 'PUNB0184200'),
  ('4VV23CI009', 'Gautam Joshi', 'State Bank of India', '309900990009', 'SBIN0004321'),
  ('4VV23CI010', 'Harshita Patil', 'Canara Bank', '118800100010', 'CNRB0007890')
ON CONFLICT (usn) DO NOTHING;

INSERT INTO tutor_payment (tutor_usn, sem, total_sessions_taken, amount, payment_made, paid_at)
VALUES
  ('4VV24CI001', 3, 3, 600.00, TRUE,  '2026-10-05 11:30:00'),
  ('4VV24CI002', 3, 1, 200.00, TRUE,  '2026-10-05 11:35:00'),
  ('4VV24CI003', 3, 0, 0.00,   FALSE, NULL),
  ('4VV24CI004', 3, 0, 0.00,   FALSE, NULL),
  ('4VV24CI005', 3, 1, 200.00, TRUE,  '2026-10-05 11:40:00'),
  ('4VV24CI006', 3, 0, 0.00,   FALSE, NULL),
  ('4VV24CI007', 3, 0, 0.00,   FALSE, NULL),
  ('4VV24CI008', 3, 0, 0.00,   FALSE, NULL),
  ('4VV23CI009', 5, 2, 400.00, FALSE, NULL),
  ('4VV23CI010', 5, 0, 0.00,   FALSE, NULL)
ON CONFLICT (tutor_usn, sem) DO NOTHING;