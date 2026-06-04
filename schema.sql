-- =========================================================
-- EXTENSIONS
-- =========================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

-- =========================================================
-- ENUM TYPES
-- =========================================================
DO $$
BEGIN
    CREATE TYPE userrole AS ENUM (
        'superadmin',
        'schooladmin',
        'principal',
        'teacher',
        'student',
        'parent',
        'accountant',
        'librarian',
        'receptionist',
        'driver',
        'staff'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    CREATE TYPE schoolstatus AS ENUM (
        'trial',
        'active',
        'suspended',
        'cancelled'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    CREATE TYPE verificationmethod AS ENUM (
        'email',
        'mobile'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    CREATE TYPE verificationstatus AS ENUM (
        'pending',
        'verified',
        'expired',
        'revoked'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    CREATE TYPE gendertype AS ENUM (
        'male',
        'female',
        'other',
        'notspecified'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    CREATE TYPE attendancestatus AS ENUM (
        'present',
        'absent',
        'late',
        'halfday',
        'holiday'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    CREATE TYPE feeinvoicestatus AS ENUM (
        'pending',
        'partial',
        'paid',
        'overdue',
        'cancelled'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    CREATE TYPE paymentstatus AS ENUM (
        'success',
        'pending',
        'failed',
        'refunded'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    CREATE TYPE assignmentstatus AS ENUM (
        'draft',
        'published',
        'closed',
        'archived'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    CREATE TYPE noticeaudience AS ENUM (
        'all',
        'students',
        'teachers',
        'parents',
        'staff',
        'specificclass',
        'specificsection'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- =========================================================
-- TENANT / SCHOOL MANAGEMENT
-- =========================================================
CREATE TABLE IF NOT EXISTS schools (
    schoolid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolcode VARCHAR(50) UNIQUE NOT NULL,
    schoolname VARCHAR(255) NOT NULL,
    subdomain VARCHAR(100) UNIQUE NOT NULL,
    customdomain VARCHAR(255),

    subscriptionplan VARCHAR(50) NOT NULL DEFAULT 'basic',
    subscriptionstatus schoolstatus NOT NULL DEFAULT 'trial',
    trialendsat TIMESTAMPTZ,
    subscriptionstartsat TIMESTAMPTZ,
    subscriptionendsat TIMESTAMPTZ,

    email CITEXT NOT NULL,
    phone VARCHAR(20),
    whatsappnumber VARCHAR(20),
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100) DEFAULT 'India',
    pincode VARCHAR(10),

    academicyearstartmonth INTEGER NOT NULL DEFAULT 4,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    timezone VARCHAR(50) NOT NULL DEFAULT 'Asia/Kolkata',
    language VARCHAR(10) NOT NULL DEFAULT 'en',

    maxstudents INTEGER NOT NULL DEFAULT 100,
    maxteachers INTEGER NOT NULL DEFAULT 20,
    maxstaff INTEGER NOT NULL DEFAULT 20,
    storagelimitgb INTEGER NOT NULL DEFAULT 5,

    logourl TEXT,
    primarycolor VARCHAR(7) DEFAULT '#1e40af',
    secondarycolor VARCHAR(7) DEFAULT '#0f172a',

    isactive BOOLEAN NOT NULL DEFAULT TRUE,
    isverified BOOLEAN NOT NULL DEFAULT FALSE,

    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idxschoolssubdomain ON schools(subdomain);
CREATE INDEX IF NOT EXISTS idxschoolsstatus ON schools(subscriptionstatus);
CREATE INDEX IF NOT EXISTS idxschoolsisactive ON schools(isactive);

-- =========================================================
-- USERS
-- =========================================================
CREATE TABLE IF NOT EXISTS users (
    userid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID REFERENCES schools(schoolid) ON DELETE CASCADE,

    role userrole NOT NULL,

    email CITEXT,
    mobilenumber VARCHAR(20),
    username VARCHAR(100),

    passwordhash VARCHAR(255) NOT NULL,

    firstname VARCHAR(100) NOT NULL,
    lastname VARCHAR(100) NOT NULL,
    dateofbirth DATE,
    gender gendertype NOT NULL DEFAULT 'notspecified',

    profilepictureurl TEXT,

    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    pincode VARCHAR(10),
    country VARCHAR(100) DEFAULT 'India',

    isactive BOOLEAN NOT NULL DEFAULT TRUE,
    emailverified BOOLEAN NOT NULL DEFAULT FALSE,
    mobileverified BOOLEAN NOT NULL DEFAULT FALSE,

    twofactorenabled BOOLEAN NOT NULL DEFAULT FALSE,
    twofactorsecret VARCHAR(255),

    lastloginat TIMESTAMPTZ,
    lastloginip INET,
    passwordchangedat TIMESTAMPTZ,

    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT usersemailormobilechk CHECK (
        email IS NOT NULL OR mobilenumber IS NOT NULL
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uxusersschoolemail
ON users (schoolid, email)
WHERE schoolid IS NOT NULL AND email IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uxusersschoolmobile
ON users (schoolid, mobilenumber)
WHERE schoolid IS NOT NULL AND mobilenumber IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uxusersemailglobal
ON users (email)
WHERE schoolid IS NULL AND email IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uxusersmobileglobal
ON users (mobilenumber)
WHERE schoolid IS NULL AND mobilenumber IS NOT NULL;

CREATE INDEX IF NOT EXISTS idxusersschoolid ON users(schoolid);
CREATE INDEX IF NOT EXISTS idxusersrole ON users(schoolid, role);
CREATE INDEX IF NOT EXISTS idxusersemail ON users(email);
CREATE INDEX IF NOT EXISTS idxusersmobile ON users(mobilenumber);

-- =========================================================
-- USER VERIFICATIONS
-- =========================================================
CREATE TABLE IF NOT EXISTS userverifications (
    verificationid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    userid UUID NOT NULL REFERENCES users(userid) ON DELETE CASCADE,

    method verificationmethod NOT NULL,
    identifier VARCHAR(255) NOT NULL,

    tokenhash VARCHAR(255),
    otphash VARCHAR(255),

    status verificationstatus NOT NULL DEFAULT 'pending',
    attempts INTEGER NOT NULL DEFAULT 0,
    maxattempts INTEGER NOT NULL DEFAULT 5,

    expiresat TIMESTAMPTZ NOT NULL,
    verifiedat TIMESTAMPTZ,
    revokedat TIMESTAMPTZ,

    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idxuserverificationsuser ON userverifications(userid);
CREATE INDEX IF NOT EXISTS idxuserverificationsidentifier ON userverifications(identifier);
CREATE INDEX IF NOT EXISTS idxuserverificationsstatus ON userverifications(status);

-- =========================================================
-- SYSTEM SETTINGS
-- =========================================================
CREATE TABLE IF NOT EXISTS systemsettings (
    settingkey VARCHAR(100) PRIMARY KEY,
    settingvalue TEXT,
    settingtype VARCHAR(50) NOT NULL DEFAULT 'string',
    updatedat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =========================================================
-- TEACHERS
-- =========================================================
CREATE TABLE IF NOT EXISTS teachers (
    teacherid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,
    userid UUID NOT NULL UNIQUE REFERENCES users(userid) ON DELETE CASCADE,

    employeeid VARCHAR(50) NOT NULL,
    qualification VARCHAR(255),
    specialization VARCHAR(255),
    experienceyears INTEGER DEFAULT 0,
    joiningdate DATE NOT NULL,

    employmenttype VARCHAR(50),
    designation VARCHAR(100),
    department VARCHAR(100),
    salary NUMERIC(12,2),

    resumeurl TEXT,
    certificatesurl TEXT[],

    isactive BOOLEAN NOT NULL DEFAULT TRUE,
    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(schoolid, employeeid)
);

CREATE INDEX IF NOT EXISTS idxteachersschoolid ON teachers(schoolid);

-- =========================================================
-- STUDENTS
-- =========================================================
CREATE TABLE IF NOT EXISTS students (
    studentid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,
    userid UUID NOT NULL UNIQUE REFERENCES users(userid) ON DELETE CASCADE,

    admissionnumber VARCHAR(50) NOT NULL,
    admissiondate DATE NOT NULL,
    rollnumber VARCHAR(50),

    parentuserid UUID REFERENCES users(userid) ON DELETE SET NULL,

    fathername VARCHAR(100),
    mothername VARCHAR(100),
    guardianname VARCHAR(100),
    guardianrelation VARCHAR(50),
    guardianphone VARCHAR(20),
    guardianemail CITEXT,

    bloodgroup VARCHAR(10),
    medicalconditions TEXT,
    emergencycontactname VARCHAR(100),
    emergencycontactphone VARCHAR(20),

    birthcertificateurl TEXT,
    aadharcardurl TEXT,
    transfercertificateurl TEXT,
    documentsurl TEXT[],

    status VARCHAR(50) NOT NULL DEFAULT 'active',
    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(schoolid, admissionnumber)
);

CREATE INDEX IF NOT EXISTS idxstudentsschoolid ON students(schoolid);
CREATE INDEX IF NOT EXISTS idxstudentsparentuserid ON students(parentuserid);

-- =========================================================
-- ACADEMIC STRUCTURE
-- =========================================================
CREATE TABLE IF NOT EXISTS academicyears (
    academicyearid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,

    yearname VARCHAR(50) NOT NULL,
    startdate DATE NOT NULL,
    enddate DATE NOT NULL,
    iscurrent BOOLEAN NOT NULL DEFAULT FALSE,

    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(schoolid, yearname)
);

CREATE INDEX IF NOT EXISTS idxacademicyearsschool ON academicyears(schoolid, iscurrent);

CREATE TABLE IF NOT EXISTS classes (
    classid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,

    classname VARCHAR(100) NOT NULL,
    classcode VARCHAR(50) NOT NULL,
    displayorder INTEGER NOT NULL DEFAULT 0,

    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(schoolid, classcode)
);

CREATE INDEX IF NOT EXISTS idxclassesschool ON classes(schoolid);

CREATE TABLE IF NOT EXISTS sections (
    sectionid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,
    classid UUID NOT NULL REFERENCES classes(classid) ON DELETE CASCADE,
    academicyearid UUID NOT NULL REFERENCES academicyears(academicyearid) ON DELETE CASCADE,

    sectionname VARCHAR(50) NOT NULL,
    maxstudents INTEGER NOT NULL DEFAULT 40,
    classteacherid UUID REFERENCES teachers(teacherid) ON DELETE SET NULL,

    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(schoolid, classid, academicyearid, sectionname)
);

CREATE INDEX IF NOT EXISTS idxsectionsschool ON sections(schoolid);

CREATE TABLE IF NOT EXISTS subjects (
    subjectid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,

    subjectname VARCHAR(100) NOT NULL,
    subjectcode VARCHAR(50) NOT NULL,
    subjecttype VARCHAR(50),

    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(schoolid, subjectcode)
);

CREATE INDEX IF NOT EXISTS idxsubjectsschool ON subjects(schoolid);

-- =========================================================
-- ENROLLMENTS
-- =========================================================
CREATE TABLE IF NOT EXISTS studentenrollments (
    enrollmentid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,

    studentid UUID NOT NULL REFERENCES students(studentid) ON DELETE CASCADE,
    academicyearid UUID NOT NULL REFERENCES academicyears(academicyearid) ON DELETE CASCADE,
    classid UUID NOT NULL REFERENCES classes(classid) ON DELETE CASCADE,
    sectionid UUID NOT NULL REFERENCES sections(sectionid) ON DELETE CASCADE,

    enrollmentdate DATE NOT NULL DEFAULT CURRENT_DATE,
    iscurrent BOOLEAN NOT NULL DEFAULT TRUE,

    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(schoolid, studentid, academicyearid)
);

CREATE INDEX IF NOT EXISTS idxstudentenrollmentsschool ON studentenrollments(schoolid);
CREATE INDEX IF NOT EXISTS idxstudentenrollmentsstudent ON studentenrollments(studentid);

-- =========================================================
-- TEACHER ASSIGNMENTS
-- =========================================================
CREATE TABLE IF NOT EXISTS teacherassignments (
    assignmentid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,

    teacherid UUID NOT NULL REFERENCES teachers(teacherid) ON DELETE CASCADE,
    academicyearid UUID NOT NULL REFERENCES academicyears(academicyearid) ON DELETE CASCADE,
    classid UUID NOT NULL REFERENCES classes(classid) ON DELETE CASCADE,
    sectionid UUID NOT NULL REFERENCES sections(sectionid) ON DELETE CASCADE,
    subjectid UUID NOT NULL REFERENCES subjects(subjectid) ON DELETE CASCADE,

    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(schoolid, teacherid, academicyearid, classid, sectionid, subjectid)
);

-- =========================================================
-- TIMETABLE
-- =========================================================
CREATE TABLE IF NOT EXISTS timetable (
    timetableid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,

    academicyearid UUID NOT NULL REFERENCES academicyears(academicyearid) ON DELETE CASCADE,
    classid UUID NOT NULL REFERENCES classes(classid) ON DELETE CASCADE,
    sectionid UUID NOT NULL REFERENCES sections(sectionid) ON DELETE CASCADE,

    dayofweek INTEGER NOT NULL CHECK (dayofweek BETWEEN 1 AND 7),
    periodnumber INTEGER NOT NULL,
    starttime TIME NOT NULL,
    endtime TIME NOT NULL,

    subjectid UUID NOT NULL REFERENCES subjects(subjectid) ON DELETE CASCADE,
    teacherid UUID NOT NULL REFERENCES teachers(teacherid) ON DELETE CASCADE,
    roomnumber VARCHAR(50),

    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(schoolid, academicyearid, classid, sectionid, dayofweek, periodnumber)
);

-- =========================================================
-- ATTENDANCE
-- =========================================================
CREATE TABLE IF NOT EXISTS attendance (
    attendanceid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,

    studentid UUID NOT NULL REFERENCES students(studentid) ON DELETE CASCADE,
    academicyearid UUID NOT NULL REFERENCES academicyears(academicyearid) ON DELETE CASCADE,
    classid UUID NOT NULL REFERENCES classes(classid) ON DELETE CASCADE,
    sectionid UUID NOT NULL REFERENCES sections(sectionid) ON DELETE CASCADE,

    attendancedate DATE NOT NULL,
    status attendancestatus NOT NULL,

    markedbyteacherid UUID REFERENCES teachers(teacherid) ON DELETE SET NULL,
    markedat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    remarks TEXT,

    UNIQUE(schoolid, studentid, attendancedate)
);

CREATE INDEX IF NOT EXISTS idxattendancedate ON attendance(schoolid, attendancedate);
CREATE INDEX IF NOT EXISTS idxattendancestudent ON attendance(schoolid, studentid);

-- =========================================================
-- ASSIGNMENTS
-- =========================================================
CREATE TABLE IF NOT EXISTS assignments (
    assignmentid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,

    title VARCHAR(255) NOT NULL,
    description TEXT,

    teacherid UUID NOT NULL REFERENCES teachers(teacherid) ON DELETE CASCADE,
    academicyearid UUID NOT NULL REFERENCES academicyears(academicyearid) ON DELETE CASCADE,
    classid UUID NOT NULL REFERENCES classes(classid) ON DELETE CASCADE,
    sectionid UUID REFERENCES sections(sectionid) ON DELETE SET NULL,
    subjectid UUID NOT NULL REFERENCES subjects(subjectid) ON DELETE CASCADE,

    assignmentdate DATE NOT NULL DEFAULT CURRENT_DATE,
    duedate DATE NOT NULL,
    maxmarks INTEGER NOT NULL DEFAULT 100,

    attachmenturl TEXT,
    status assignmentstatus NOT NULL DEFAULT 'published',

    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS assignmentsubmissions (
    submissionid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,

    assignmentid UUID NOT NULL REFERENCES assignments(assignmentid) ON DELETE CASCADE,
    studentid UUID NOT NULL REFERENCES students(studentid) ON DELETE CASCADE,

    submissiondate TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    submissiontext TEXT,
    attachmenturl TEXT,

    marksobtained NUMERIC(6,2),
    feedback TEXT,
    evaluatedbyteacherid UUID REFERENCES teachers(teacherid) ON DELETE SET NULL,
    evaluatedat TIMESTAMPTZ,

    status VARCHAR(50) NOT NULL DEFAULT 'submitted',

    UNIQUE(schoolid, assignmentid, studentid)
);

-- =========================================================
-- EXAMS & RESULTS
-- =========================================================
CREATE TABLE IF NOT EXISTS exams (
    examid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,

    examname VARCHAR(255) NOT NULL,
    examtype VARCHAR(50) NOT NULL,
    academicyearid UUID NOT NULL REFERENCES academicyears(academicyearid) ON DELETE CASCADE,

    startdate DATE NOT NULL,
    enddate DATE NOT NULL,

    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS examschedules (
    scheduleid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,

    examid UUID NOT NULL REFERENCES exams(examid) ON DELETE CASCADE,
    classid UUID NOT NULL REFERENCES classes(classid) ON DELETE CASCADE,
    sectionid UUID REFERENCES sections(sectionid) ON DELETE SET NULL,
    subjectid UUID NOT NULL REFERENCES subjects(subjectid) ON DELETE CASCADE,

    examdate DATE NOT NULL,
    starttime TIME NOT NULL,
    endtime TIME NOT NULL,
    maxmarks INTEGER NOT NULL,
    passingmarks INTEGER NOT NULL,
    roomnumber VARCHAR(50),

    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS examresults (
    resultid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,

    examid UUID NOT NULL REFERENCES exams(examid) ON DELETE CASCADE,
    studentid UUID NOT NULL REFERENCES students(studentid) ON DELETE CASCADE,
    subjectid UUID NOT NULL REFERENCES subjects(subjectid) ON DELETE CASCADE,

    marksobtained NUMERIC(6,2) NOT NULL,
    maxmarks INTEGER NOT NULL,
    grade VARCHAR(5),
    remarks TEXT,

    enteredbyteacherid UUID REFERENCES teachers(teacherid) ON DELETE SET NULL,
    enteredat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(schoolid, examid, studentid, subjectid)
);

-- =========================================================
-- FEES
-- =========================================================
CREATE TABLE IF NOT EXISTS feestructures (
    feestructureid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,

    academicyearid UUID NOT NULL REFERENCES academicyears(academicyearid) ON DELETE CASCADE,
    classid UUID NOT NULL REFERENCES classes(classid) ON DELETE CASCADE,

    feename VARCHAR(100) NOT NULL,
    amount NUMERIC(12,2) NOT NULL,
    frequency VARCHAR(50) NOT NULL,
    dueday INTEGER,
    ismandatory BOOLEAN NOT NULL DEFAULT TRUE,

    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS feeinvoices (
    invoiceid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,

    studentid UUID NOT NULL REFERENCES students(studentid) ON DELETE CASCADE,
    academicyearid UUID NOT NULL REFERENCES academicyears(academicyearid) ON DELETE CASCADE,

    invoicenumber VARCHAR(50) NOT NULL,
    invoicedate DATE NOT NULL DEFAULT CURRENT_DATE,
    duedate DATE NOT NULL,

    totalamount NUMERIC(12,2) NOT NULL,
    paidamount NUMERIC(12,2) NOT NULL DEFAULT 0,
    discountamount NUMERIC(12,2) NOT NULL DEFAULT 0,

    status feeinvoicestatus NOT NULL DEFAULT 'pending',

    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(schoolid, invoicenumber)
);

CREATE TABLE IF NOT EXISTS feeinvoiceitems (
    itemid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,

    invoiceid UUID NOT NULL REFERENCES feeinvoices(invoiceid) ON DELETE CASCADE,
    feestructureid UUID NOT NULL REFERENCES feestructures(feestructureid) ON DELETE CASCADE,

    feename VARCHAR(100) NOT NULL,
    amount NUMERIC(12,2) NOT NULL
);

CREATE TABLE IF NOT EXISTS feepayments (
    paymentid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,

    invoiceid UUID NOT NULL REFERENCES feeinvoices(invoiceid) ON DELETE CASCADE,

    paymentdate TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    amount NUMERIC(12,2) NOT NULL,

    paymentmethod VARCHAR(50) NOT NULL,
    paymentgateway VARCHAR(50),
    transactionid VARCHAR(255),
    paymentstatus paymentstatus NOT NULL,
    receiptnumber VARCHAR(50) NOT NULL,
    receipturl TEXT,

    collectedbyuserid UUID REFERENCES users(userid) ON DELETE SET NULL,

    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(schoolid, receiptnumber)
);

-- =========================================================
-- NOTICES
-- =========================================================
CREATE TABLE IF NOT EXISTS notices (
    noticeid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,

    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    noticetype VARCHAR(50) NOT NULL,

    targetaudience noticeaudience NOT NULL DEFAULT 'all',
    targetclassid UUID REFERENCES classes(classid) ON DELETE SET NULL,
    targetsectionid UUID REFERENCES sections(sectionid) ON DELETE SET NULL,

    publishedbyuserid UUID NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
    publishedat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    isactive BOOLEAN NOT NULL DEFAULT TRUE,
    attachmenturl TEXT,

    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =========================================================
-- MESSAGING
-- =========================================================
CREATE TABLE IF NOT EXISTS messages (
    messageid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,

    senderuserid UUID NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
    receiveruserid UUID NOT NULL REFERENCES users(userid) ON DELETE CASCADE,

    subject VARCHAR(255),
    messagebody TEXT NOT NULL,

    isread BOOLEAN NOT NULL DEFAULT FALSE,
    readat TIMESTAMPTZ,

    parentmessageid UUID REFERENCES messages(messageid) ON DELETE SET NULL,

    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idxmessagesreceiver ON messages(schoolid, receiveruserid, isread);

-- =========================================================
-- DOCUMENTS
-- =========================================================
CREATE TABLE IF NOT EXISTS documents (
    documentid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,

    documentname VARCHAR(255) NOT NULL,
    documenttype VARCHAR(100) NOT NULL,
    fileurl TEXT NOT NULL,
    filesizekb INTEGER,
    mimetype VARCHAR(100),

    uploadedbyuserid UUID NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
    relatedstudentid UUID REFERENCES students(studentid) ON DELETE SET NULL,
    relatedteacherid UUID REFERENCES teachers(teacherid) ON DELETE SET NULL,

    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =========================================================
-- ACTIVITY LOGS
-- =========================================================
CREATE TABLE IF NOT EXISTS activitylogs (
    logid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID REFERENCES schools(schoolid) ON DELETE CASCADE,

    userid UUID REFERENCES users(userid) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    entitytype VARCHAR(50),
    entityid UUID,

    ipaddress INET,
    useragent TEXT,
    details JSONB,

    createdat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idxactivitylogsschool ON activitylogs(schoolid, createdat DESC);
CREATE INDEX IF NOT EXISTS idxactivitylogsuser ON activitylogs(userid, createdat DESC);

-- =========================================================
-- SCHOOL SETTINGS
-- =========================================================
CREATE TABLE IF NOT EXISTS schoolsettings (
    settingid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schoolid UUID NOT NULL REFERENCES schools(schoolid) ON DELETE CASCADE,

    settingkey VARCHAR(100) NOT NULL,
    settingvalue TEXT,
    settingtype VARCHAR(50) NOT NULL DEFAULT 'string',

    updatedat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(schoolid, settingkey)
);

-- =========================================================
-- VERIFICATION FUNCTIONS
-- =========================================================
CREATE OR REPLACE FUNCTION createemailverification(puserid UUID, pemail CITEXT)
RETURNS UUID AS $$
DECLARE
    vverificationid UUID;
    vtoken TEXT;
BEGIN
    vtoken := encode(gen_random_bytes(32), 'hex');

    INSERT INTO userverifications (
        userid, method, identifier, tokenhash, expiresat
    ) VALUES (
        puserid,
        'email',
        pemail::TEXT,
        crypt(vtoken, gen_salt('bf')),
        NOW() + INTERVAL '24 hours'
    )
    RETURNING verificationid INTO vverificationid;

    UPDATE users
    SET emailverified = FALSE,
        updatedat = CURRENT_TIMESTAMP
    WHERE userid = puserid;

    RETURN vverificationid;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION verifyemailtoken(puserid UUID, ptoken TEXT)
RETURNS BOOLEAN AS $$
DECLARE
    vok BOOLEAN := FALSE;
BEGIN
    UPDATE userverifications
    SET status = 'verified',
        verifiedat = NOW()
    WHERE userid = puserid
      AND method = 'email'
      AND status = 'pending'
      AND expiresat > NOW()
      AND crypt(ptoken, tokenhash) = tokenhash
    RETURNING TRUE INTO vok;

    IF vok THEN
        UPDATE users
        SET emailverified = TRUE,
            updatedat = CURRENT_TIMESTAMP
        WHERE userid = puserid;
    END IF;

    RETURN COALESCE(vok, FALSE);
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION createmobileotpverification(puserid UUID, pmobile VARCHAR)
RETURNS TEXT AS $$
DECLARE
    votp TEXT;
BEGIN
    votp := LPAD((FLOOR(RANDOM() * 1000000))::INT::TEXT, 6, '0');

    INSERT INTO userverifications (
        userid, method, identifier, otphash, expiresat
    ) VALUES (
        puserid,
        'mobile',
        pmobile,
        crypt(votp, gen_salt('bf')),
        NOW() + INTERVAL '10 minutes'
    );

    UPDATE users
    SET mobileverified = FALSE,
        updatedat = CURRENT_TIMESTAMP
    WHERE userid = puserid;

    RETURN votp;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION verifymobileotp(puserid UUID, potp TEXT)
RETURNS BOOLEAN AS $$
DECLARE
    vok BOOLEAN := FALSE;
BEGIN
    UPDATE userverifications
    SET status = 'verified',
        verifiedat = NOW()
    WHERE userid = puserid
      AND method = 'mobile'
      AND status = 'pending'
      AND expiresat > NOW()
      AND crypt(potp, otphash) = otphash
    RETURNING TRUE INTO vok;

    IF vok THEN
        UPDATE users
        SET mobileverified = TRUE,
            updatedat = CURRENT_TIMESTAMP
        WHERE userid = puserid;
    END IF;

    RETURN COALESCE(vok, FALSE);
END;
$$ LANGUAGE plpgsql;

-- =========================================================
-- UPDATEDAT TRIGGER FUNCTION
-- =========================================================
CREATE OR REPLACE FUNCTION setupdatedat()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updatedat = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
BEGIN
    CREATE TRIGGER trgschoolsupdatedat
    BEFORE UPDATE ON schools
    FOR EACH ROW EXECUTE FUNCTION setupdatedat();
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    CREATE TRIGGER trgusersupdatedat
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION setupdatedat();
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    CREATE TRIGGER trgteachersupdatedat
    BEFORE UPDATE ON teachers
    FOR EACH ROW EXECUTE FUNCTION setupdatedat();
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    CREATE TRIGGER trgstudentsupdatedat
    BEFORE UPDATE ON students
    FOR EACH ROW EXECUTE FUNCTION setupdatedat();
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    CREATE TRIGGER trgassignmentsupdatedat
    BEFORE UPDATE ON assignments
    FOR EACH ROW EXECUTE FUNCTION setupdatedat();
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- =========================================================
-- SAFETY DEFAULT REPAIRS FOR EXISTING TABLES
-- =========================================================
ALTER TABLE users
    ALTER COLUMN userid SET DEFAULT gen_random_uuid(),
    ALTER COLUMN createdat SET DEFAULT CURRENT_TIMESTAMP,
    ALTER COLUMN updatedat SET DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE schools
    ALTER COLUMN schoolid SET DEFAULT gen_random_uuid(),
    ALTER COLUMN createdat SET DEFAULT CURRENT_TIMESTAMP,
    ALTER COLUMN updatedat SET DEFAULT CURRENT_TIMESTAMP;

-- =========================================================
-- OPTIONAL SUPER ADMIN SEED
-- =========================================================
-- IMPORTANT:
-- Use a bcrypt hash generated in Node.js application code,
-- not PostgreSQL crypt(), for passwordhash if your login uses bcrypt.compare().
--
-- Example:
-- INSERT INTO users (
--     schoolid, role, email, mobilenumber, passwordhash,
--     firstname, lastname, emailverified, mobileverified, isactive
-- ) VALUES (
--     NULL,
--     'superadmin',
--     'admin@yourdomain.com',
--     '9999999999',
--     '$2b$10$replace_with_real_bcrypt_hash_from_node',
--     'Super',
--     'Admin',
--     TRUE,
--     TRUE,
--     TRUE
-- );