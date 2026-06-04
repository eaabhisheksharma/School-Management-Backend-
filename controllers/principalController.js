'use strict';

const { User, Class, Section, AcademicYear, Teacher, Student, Attendance, FeeInvoice, sequelize } = require('../models');
const { Op } = require('sequelize');
const logger = require('../utils/logger');
const bcrypt = require('bcryptjs');

const getPagination = (query) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
  return { page, limit, offset: (page - 1) * limit };
};

// ─── Dashboard ────────────────────────────────────────────────────

const getDashboard = async (req, res) => {
  try {
    const school_id = req.school_id;
    const section = req.query.section;

    if (section === 'activity') {
      return res.json({ success: true, data: [] });
    }
    if (section === 'events') {
      return res.json({ success: true, data: [] });
    }
    if (section === 'birthdays') {
      return res.json({ success: true, data: [] });
    }
    if (section === 'attendance') {
      const today = new Date().toISOString().slice(0, 10);
      const totalStudents = await Student.count({ where: { school_id, status: 'active' } });
      const presentToday = await Attendance.count({ where: { school_id, attendance_date: today, status: 'present' } });
      return res.json({
        success: true,
        data: { total_students: totalStudents, present_today: presentToday, absent_today: totalStudents - presentToday }
      });
    }
    if (section === 'fees') {
      const totalFees = await FeeInvoice.sum('total_amount', { where: { school_id } }) || 0;
      const paidFees = await FeeInvoice.sum('paid_amount', { where: { school_id } }) || 0;
      return res.json({
        success: true,
        data: { total_fees: totalFees, collected: paidFees, pending: totalFees - paidFees }
      });
    }

    const totalStudents = await Student.count({ where: { school_id, status: 'active' } });
    const totalTeachers = await Teacher.count({ where: { school_id, is_active: true } });
    const totalClasses = await Class.count({ where: { school_id } });
    const totalSections = await Section.count({ where: { school_id } });

    const today = new Date().toISOString().slice(0, 10);
    const presentToday = await Attendance.count({ where: { school_id, attendance_date: today, status: 'present' } });
    const todayAttendance = totalStudents > 0 ? Math.round((presentToday / totalStudents) * 100) : 0;

    const totalFees = await FeeInvoice.sum('total_amount', { where: { school_id } }) || 0;
    const paidFees = await FeeInvoice.sum('paid_amount', { where: { school_id } }) || 0;

    return res.json({
      success: true,
      data: {
        totalStudents,
        totalTeachers,
        totalClasses,
        totalSections,
        todayAttendance,
        feesCollected: paidFees,
        pendingFees: totalFees - paidFees,
        total_students: totalStudents,
        total_teachers: totalTeachers,
        total_classes: totalClasses,
        total_sections: totalSections
      }
    });
  } catch (error) {
    logger.error('getDashboard error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

// ─── School Profile ───────────────────────────────────────────────

const getSchool = async (req, res) => {
  try {
    const { School } = require('../models');
    const school = await School.findByPk(req.school_id);
    if (!school) return res.status(404).json({ success: false, error: 'School not found' });
    return res.json({ success: true, data: school });
  } catch (error) {
    logger.error('getSchool error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const updateSchool = async (req, res) => {
  try {
    const { School } = require('../models');
    const school = await School.findByPk(req.school_id);
    if (!school) return res.status(404).json({ success: false, error: 'School not found' });

    const allowedUpdates = [
      'school_name', 'phone', 'whatsapp_number', 'address', 'city', 'state',
      'country', 'pincode', 'academic_year_start_month', 'currency', 'timezone',
      'language', 'logo_url', 'primary_color', 'secondary_color'
    ];

    const updates = {};
    for (const field of allowedUpdates) {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    }

    if (!Object.keys(updates).length) {
      return res.status(400).json({ success: false, error: 'No valid fields to update' });
    }

    await school.update(updates);
    return res.json({ success: true, message: 'School updated', data: school });
  } catch (error) {
    logger.error('updateSchool error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

// ─── Teachers ─────────────────────────────────────────────────────

const getTeachers = async (req, res) => {
  try {
    const { page, limit, offset } = getPagination(req.query);
    const where = { school_id: req.school_id };

    if (req.query.status === 'active') where.is_active = true;
    else if (req.query.status === 'inactive') where.is_active = false;
    else if (req.query.is_active !== undefined) where.is_active = req.query.is_active === 'true';

    if (req.query.designation) where.designation = req.query.designation;
    if (req.query.department) where.department = req.query.department;

    const userWhere = {};
    if (req.query.search) {
      const search = `%${req.query.search}%`;
      userWhere[Op.or] = [
        { first_name: { [Op.iLike]: search } },
        { last_name: { [Op.iLike]: search } },
        { email: { [Op.iLike]: search } }
      ];
    }

    const includeUser = {
      model: User,
      as: 'user',
      attributes: ['user_id', 'first_name', 'last_name', 'email', 'mobile_number', 'gender', 'profile_picture_url'],
      ...(Object.keys(userWhere).length > 0 ? { where: userWhere } : {})
    };

    const { count, rows } = await Teacher.findAndCountAll({
      where,
      include: [includeUser],
      limit,
      offset,
      order: [['created_at', 'DESC']]
    });

    return res.json({ success: true, data: rows, pagination: { page, limit, total: count, pages: Math.ceil(count / limit) } });
  } catch (error) {
    logger.error('getTeachers error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const createTeacher = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const nameParts = (req.body.name || '').split(' ');
    const first_name = req.body.first_name || nameParts[0] || '';
    const last_name = req.body.last_name || nameParts.slice(1).join(' ') || '';
    const email = req.body.email;
    const mobile_number = req.body.mobile_number || req.body.phone;
    const password = req.body.password;
    const employee_id = req.body.employee_id || req.body.employeeId || `EMP${Date.now()}`;
    const qualification = req.body.qualification;
    const specialization = req.body.specialization;
    const experience_years = req.body.experience_years || req.body.experience;
    const joining_date = req.body.joining_date || req.body.joiningDate || new Date().toISOString().slice(0, 10);
    const employment_type = req.body.employment_type || req.body.employmentType || 'full-time';
    const designation = req.body.designation;
    const department = req.body.department;
    const salary = req.body.salary;
    const gender = req.body.gender;

    if (!first_name || !email) {
      await transaction.rollback();
      return res.status(400).json({ success: false, error: 'Missing required fields: name (or first_name), email' });
    }

    const existingUser = await User.findOne({ where: { email }, transaction });
    if (existingUser) {
      await transaction.rollback();
      return res.status(409).json({ success: false, error: 'Email already in use' });
    }

    const password_hash = await bcrypt.hash(password || 'Teacher@123', 10);

    const user = await User.create({
      school_id: req.school_id,
      role: 'teacher',
      first_name, last_name, email,
      mobile_number: mobile_number || null,
      password_hash,
      gender: gender || 'notspecified',
      is_active: true
    }, { transaction });

    const teacher = await Teacher.create({
      school_id: req.school_id,
      user_id: user.user_id,
      employee_id,
      qualification: qualification || null,
      specialization: specialization || null,
      experience_years: experience_years || 0,
      joining_date,
      employment_type: employment_type || 'full-time',
      designation: designation || null,
      department: department || null,
      salary: salary || null,
      is_active: true
    }, { transaction });

    await transaction.commit();
    return res.status(201).json({ success: true, message: 'Teacher created', data: { ...teacher.toJSON(), user: { user_id: user.user_id, first_name, last_name, email } } });
  } catch (error) {
    await transaction.rollback();
    logger.error('createTeacher error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const getTeacher = async (req, res) => {
  try {
    const teacher = await Teacher.findOne({
      where: { teacher_id: req.params.id, school_id: req.school_id },
      include: [{ model: User, as: 'user', attributes: ['user_id', 'first_name', 'last_name', 'email', 'mobile_number', 'gender', 'profile_picture_url', 'date_of_birth', 'address', 'city', 'state', 'pincode'] }]
    });
    if (!teacher) return res.status(404).json({ success: false, error: 'Teacher not found' });
    return res.json({ success: true, data: teacher });
  } catch (error) {
    logger.error('getTeacher error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const updateTeacher = async (req, res) => {
  try {
    const teacher = await Teacher.findOne({ where: { teacher_id: req.params.id, school_id: req.school_id } });
    if (!teacher) return res.status(404).json({ success: false, error: 'Teacher not found' });

    const body = req.body;
    const teacherUpdates = {};
    if (body.employee_id || body.employeeId) teacherUpdates.employee_id = body.employee_id || body.employeeId;
    if (body.qualification !== undefined) teacherUpdates.qualification = body.qualification;
    if (body.specialization !== undefined) teacherUpdates.specialization = body.specialization;
    if (body.experience_years !== undefined || body.experience !== undefined) teacherUpdates.experience_years = body.experience_years ?? body.experience;
    if (body.joining_date || body.joiningDate) teacherUpdates.joining_date = body.joining_date || body.joiningDate;
    if (body.employment_type || body.employmentType) teacherUpdates.employment_type = body.employment_type || body.employmentType;
    if (body.designation !== undefined) teacherUpdates.designation = body.designation;
    if (body.department !== undefined) teacherUpdates.department = body.department;
    if (body.salary !== undefined) teacherUpdates.salary = body.salary;
    if (body.is_active !== undefined) teacherUpdates.is_active = body.is_active;
    if (body.status === 'active') teacherUpdates.is_active = true;
    else if (body.status === 'inactive') teacherUpdates.is_active = false;
    if (Object.keys(teacherUpdates).length) await teacher.update(teacherUpdates);

    const userUpdates = {};
    const nameParts = (body.name || '').split(' ');
    if (body.first_name || nameParts[0]) userUpdates.first_name = body.first_name || nameParts[0];
    if (body.last_name || nameParts.length > 1) userUpdates.last_name = body.last_name || nameParts.slice(1).join(' ');
    if (body.email) userUpdates.email = body.email;
    if (body.mobile_number || body.phone) userUpdates.mobile_number = body.mobile_number || body.phone;
    if (body.gender) userUpdates.gender = body.gender;
    if (body.date_of_birth || body.dateOfBirth) userUpdates.date_of_birth = body.date_of_birth || body.dateOfBirth;
    if (body.address !== undefined) userUpdates.address = body.address;
    if (body.city !== undefined) userUpdates.city = body.city;
    if (body.state !== undefined) userUpdates.state = body.state;
    if (body.pincode !== undefined) userUpdates.pincode = body.pincode;
    if (Object.keys(userUpdates).length) {
      await User.update(userUpdates, { where: { user_id: teacher.user_id } });
    }

    return res.json({ success: true, message: 'Teacher updated', data: teacher });
  } catch (error) {
    logger.error('updateTeacher error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const deleteTeacher = async (req, res) => {
  try {
    const teacher = await Teacher.findOne({ where: { teacher_id: req.params.id, school_id: req.school_id } });
    if (!teacher) return res.status(404).json({ success: false, error: 'Teacher not found' });

    await teacher.update({ is_active: false });
    await User.update({ is_active: false }, { where: { user_id: teacher.user_id } });

    return res.json({ success: true, message: 'Teacher deactivated' });
  } catch (error) {
    logger.error('deleteTeacher error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

// ─── Students ─────────────────────────────────────────────────────

const getStudents = async (req, res) => {
  try {
    const { page, limit, offset } = getPagination(req.query);
    const where = { school_id: req.school_id };
    if (req.query.status) where.status = req.query.status;
    if (req.query.class_id || req.query.classId) where.class_id = req.query.class_id || req.query.classId;

    const userWhere = {};
    if (req.query.gender) userWhere.gender = req.query.gender;
    if (req.query.search) {
      const search = `%${req.query.search}%`;
      userWhere[Op.or] = [
        { first_name: { [Op.iLike]: search } },
        { last_name: { [Op.iLike]: search } },
        { email: { [Op.iLike]: search } }
      ];
    }

    const includeUser = {
      model: User,
      as: 'User',
      attributes: ['user_id', 'first_name', 'last_name', 'email', 'mobile_number', 'gender', 'profile_picture_url', 'date_of_birth'],
      ...(Object.keys(userWhere).length > 0 ? { where: userWhere } : {})
    };

    const { count, rows } = await Student.findAndCountAll({
      where,
      include: [includeUser],
      limit,
      offset,
      order: [['created_at', 'DESC']]
    });

    return res.json({ success: true, data: rows, pagination: { page, limit, total: count, pages: Math.ceil(count / limit) } });
  } catch (error) {
    logger.error('getStudents error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const createStudent = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const nameParts = (req.body.name || '').split(' ');
    const first_name = req.body.first_name || nameParts[0] || '';
    const last_name = req.body.last_name || nameParts.slice(1).join(' ') || '';
    const email = req.body.email;
    const mobile_number = req.body.mobile_number || req.body.phone;
    const password = req.body.password;
    const admission_number = req.body.admission_number || req.body.admissionNo || `ADM${Date.now()}`;
    const admission_date = req.body.admission_date || req.body.admissionDate || new Date().toISOString().slice(0, 10);
    const roll_number = req.body.roll_number || req.body.rollNo;
    const father_name = req.body.father_name || req.body.fatherName;
    const mother_name = req.body.mother_name || req.body.motherName;
    const guardian_name = req.body.guardian_name || req.body.guardianName;
    const guardian_phone = req.body.guardian_phone || req.body.guardianPhone;
    const guardian_email = req.body.guardian_email || req.body.guardianEmail;
    const blood_group = req.body.blood_group || req.body.bloodGroup;
    const gender = req.body.gender;
    const date_of_birth = req.body.date_of_birth || req.body.dateOfBirth;

    if (!first_name || !admission_number) {
      await transaction.rollback();
      return res.status(400).json({ success: false, error: 'Missing required fields: name (or first_name), admissionNo (or admission_number)' });
    }

    if (email) {
      const existingUser = await User.findOne({ where: { email }, transaction });
      if (existingUser) {
        await transaction.rollback();
        return res.status(409).json({ success: false, error: 'Email already in use' });
      }
    }

    const password_hash = await bcrypt.hash(password || 'Student@123', 10);

    const user = await User.create({
      school_id: req.school_id,
      role: 'student',
      first_name, last_name,
      email: email || `${admission_number.toLowerCase()}@student.local`,
      mobile_number: mobile_number || null,
      password_hash,
      gender: gender || 'notspecified',
      date_of_birth: date_of_birth || null,
      is_active: true
    }, { transaction });

    const student = await Student.create({
      school_id: req.school_id,
      user_id: user.user_id,
      admission_number,
      admission_date,
      roll_number: roll_number || null,
      father_name: father_name || null,
      mother_name: mother_name || null,
      guardian_name: guardian_name || null,
      guardian_phone: guardian_phone || null,
      guardian_email: guardian_email || null,
      blood_group: blood_group || null,
      status: 'active'
    }, { transaction });

    await transaction.commit();
    return res.status(201).json({ success: true, message: 'Student created', data: { ...student.toJSON(), user: { user_id: user.user_id, first_name, last_name, email: user.email } } });
  } catch (error) {
    await transaction.rollback();
    logger.error('createStudent error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const getStudent = async (req, res) => {
  try {
    const student = await Student.findOne({
      where: { student_id: req.params.id, school_id: req.school_id },
      include: [{ model: User, as: 'User', attributes: ['user_id', 'first_name', 'last_name', 'email', 'mobile_number', 'gender', 'profile_picture_url', 'date_of_birth', 'address', 'city', 'state', 'pincode'] }]
    });
    if (!student) return res.status(404).json({ success: false, error: 'Student not found' });
    return res.json({ success: true, data: student });
  } catch (error) {
    logger.error('getStudent error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const updateStudent = async (req, res) => {
  try {
    const student = await Student.findOne({ where: { student_id: req.params.id, school_id: req.school_id } });
    if (!student) return res.status(404).json({ success: false, error: 'Student not found' });

    const body = req.body;
    const studentUpdates = {};
    if (body.admission_number || body.admissionNo) studentUpdates.admission_number = body.admission_number || body.admissionNo;
    if (body.admission_date || body.admissionDate) studentUpdates.admission_date = body.admission_date || body.admissionDate;
    if (body.roll_number || body.rollNo) studentUpdates.roll_number = body.roll_number || body.rollNo;
    if (body.father_name || body.fatherName) studentUpdates.father_name = body.father_name || body.fatherName;
    if (body.mother_name || body.motherName) studentUpdates.mother_name = body.mother_name || body.motherName;
    if (body.guardian_name || body.guardianName) studentUpdates.guardian_name = body.guardian_name || body.guardianName;
    if (body.guardian_relation || body.guardianRelation) studentUpdates.guardian_relation = body.guardian_relation || body.guardianRelation;
    if (body.guardian_phone || body.guardianPhone) studentUpdates.guardian_phone = body.guardian_phone || body.guardianPhone;
    if (body.guardian_email || body.guardianEmail) studentUpdates.guardian_email = body.guardian_email || body.guardianEmail;
    if (body.blood_group || body.bloodGroup) studentUpdates.blood_group = body.blood_group || body.bloodGroup;
    if (body.medical_conditions || body.medicalConditions) studentUpdates.medical_conditions = body.medical_conditions || body.medicalConditions;
    if (body.emergency_contact_name || body.emergencyContact) studentUpdates.emergency_contact_name = body.emergency_contact_name || body.emergencyContact;
    if (body.emergency_contact_phone || body.emergencyPhone) studentUpdates.emergency_contact_phone = body.emergency_contact_phone || body.emergencyPhone;
    if (body.status !== undefined) studentUpdates.status = body.status;
    if (Object.keys(studentUpdates).length) await student.update(studentUpdates);

    const userUpdates = {};
    const nameParts = (body.name || '').split(' ');
    if (body.first_name || nameParts[0]) userUpdates.first_name = body.first_name || nameParts[0];
    if (body.last_name || nameParts.length > 1) userUpdates.last_name = body.last_name || nameParts.slice(1).join(' ');
    if (body.email) userUpdates.email = body.email;
    if (body.mobile_number || body.phone) userUpdates.mobile_number = body.mobile_number || body.phone;
    if (body.gender) userUpdates.gender = body.gender;
    if (body.date_of_birth || body.dateOfBirth) userUpdates.date_of_birth = body.date_of_birth || body.dateOfBirth;
    if (body.address !== undefined) userUpdates.address = body.address;
    if (body.city !== undefined) userUpdates.city = body.city;
    if (body.state !== undefined) userUpdates.state = body.state;
    if (body.pincode !== undefined) userUpdates.pincode = body.pincode;
    if (Object.keys(userUpdates).length) {
      await User.update(userUpdates, { where: { user_id: student.user_id } });
    }

    return res.json({ success: true, message: 'Student updated', data: student });
  } catch (error) {
    logger.error('updateStudent error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const deleteStudent = async (req, res) => {
  try {
    const student = await Student.findOne({ where: { student_id: req.params.id, school_id: req.school_id } });
    if (!student) return res.status(404).json({ success: false, error: 'Student not found' });

    await student.update({ status: 'inactive' });
    await User.update({ is_active: false }, { where: { user_id: student.user_id } });

    return res.json({ success: true, message: 'Student deactivated' });
  } catch (error) {
    logger.error('deleteStudent error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

// ─── Classes ──────────────────────────────────────────────────────

const getClasses = async (req, res) => {
  try {
    const where = { school_id: req.school_id };
    if (req.query.search) {
      where.class_name = { [Op.iLike]: `%${req.query.search}%` };
    }

    const classes = await Class.findAll({
      where,
      include: [{ model: Section, as: 'sections' }],
      order: [['display_order', 'ASC'], ['class_name', 'ASC']]
    });
    return res.json({ success: true, data: classes });
  } catch (error) {
    logger.error('getClasses error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const createClass = async (req, res) => {
  try {
    const class_name = req.body.class_name || req.body.name;
    const class_code = req.body.class_code || req.body.classCode || (class_name || '').toUpperCase().replace(/\s+/g, '_');
    const display_order = req.body.display_order || req.body.displayOrder || 0;

    if (!class_name) {
      return res.status(400).json({ success: false, error: 'class_name (or name) is required' });
    }

    const existing = await Class.findOne({ where: { school_id: req.school_id, class_code: class_code.trim().toUpperCase() } });
    if (existing) return res.status(409).json({ success: false, error: 'Class code already exists' });

    const cls = await Class.create({ school_id: req.school_id, class_name, class_code: class_code.trim().toUpperCase(), display_order });
    return res.status(201).json({ success: true, message: 'Class created', data: cls });
  } catch (error) {
    logger.error('createClass error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const getClass = async (req, res) => {
  try {
    const cls = await Class.findOne({
      where: { class_id: req.params.id, school_id: req.school_id },
      include: [{ model: Section, as: 'sections' }]
    });
    if (!cls) return res.status(404).json({ success: false, error: 'Class not found' });
    return res.json({ success: true, data: cls });
  } catch (error) {
    logger.error('getClass error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const updateClass = async (req, res) => {
  try {
    const cls = await Class.findOne({ where: { class_id: req.params.id, school_id: req.school_id } });
    if (!cls) return res.status(404).json({ success: false, error: 'Class not found' });

    const updates = {};
    if (req.body.class_name || req.body.name) updates.class_name = req.body.class_name || req.body.name;
    if (req.body.class_code || req.body.classCode) updates.class_code = req.body.class_code || req.body.classCode;
    if (req.body.display_order !== undefined || req.body.displayOrder !== undefined) {
      updates.display_order = req.body.display_order ?? req.body.displayOrder;
    }

    await cls.update(updates);
    return res.json({ success: true, message: 'Class updated', data: cls });
  } catch (error) {
    logger.error('updateClass error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const deleteClass = async (req, res) => {
  try {
    const cls = await Class.findOne({ where: { class_id: req.params.id, school_id: req.school_id } });
    if (!cls) return res.status(404).json({ success: false, error: 'Class not found' });

    const sectionCount = await Section.count({ where: { class_id: cls.class_id } });
    if (sectionCount > 0) {
      return res.status(400).json({ success: false, error: 'Cannot delete class with existing sections. Remove sections first.' });
    }

    await cls.destroy();
    return res.json({ success: true, message: 'Class deleted' });
  } catch (error) {
    logger.error('deleteClass error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

// ─── Sections ─────────────────────────────────────────────────────

const getSections = async (req, res) => {
  try {
    const where = { school_id: req.school_id };
    if (req.query.class_id) where.class_id = req.query.class_id;

    const sections = await Section.findAll({
      where,
      include: [
        { model: Class, as: 'class', attributes: ['class_id', 'class_name', 'class_code'] },
        { model: AcademicYear, as: 'academic_year', attributes: ['academic_year_id', 'year_name', 'is_current'] },
        { model: Teacher, as: 'class_teacher', include: [{ model: User, as: 'user', attributes: ['first_name', 'last_name'] }] }
      ],
      order: [['section_name', 'ASC']]
    });
    return res.json({ success: true, data: sections });
  } catch (error) {
    logger.error('getSections error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const createSection = async (req, res) => {
  try {
    const { class_id, academic_year_id, section_name, max_students, class_teacher_id } = req.body;
    if (!class_id || !academic_year_id || !section_name) {
      return res.status(400).json({ success: false, error: 'class_id, academic_year_id, and section_name are required' });
    }

    const cls = await Class.findOne({ where: { class_id, school_id: req.school_id } });
    if (!cls) return res.status(404).json({ success: false, error: 'Class not found' });

    const section = await Section.create({
      school_id: req.school_id,
      class_id,
      academic_year_id,
      section_name,
      max_students: max_students || 40,
      class_teacher_id: class_teacher_id || null
    });

    return res.status(201).json({ success: true, message: 'Section created', data: section });
  } catch (error) {
    logger.error('createSection error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const updateSection = async (req, res) => {
  try {
    const section = await Section.findOne({ where: { section_id: req.params.id, school_id: req.school_id } });
    if (!section) return res.status(404).json({ success: false, error: 'Section not found' });

    const allowed = ['section_name', 'max_students', 'class_teacher_id', 'class_id', 'academic_year_id'];
    const updates = {};
    for (const f of allowed) { if (req.body[f] !== undefined) updates[f] = req.body[f]; }

    await section.update(updates);
    return res.json({ success: true, message: 'Section updated', data: section });
  } catch (error) {
    logger.error('updateSection error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const deleteSection = async (req, res) => {
  try {
    const section = await Section.findOne({ where: { section_id: req.params.id, school_id: req.school_id } });
    if (!section) return res.status(404).json({ success: false, error: 'Section not found' });

    await section.destroy();
    return res.json({ success: true, message: 'Section deleted' });
  } catch (error) {
    logger.error('deleteSection error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

// ─── Academic Years ───────────────────────────────────────────────

const getAcademicYears = async (req, res) => {
  try {
    const years = await AcademicYear.findAll({
      where: { school_id: req.school_id },
      order: [['start_date', 'DESC']]
    });
    return res.json({ success: true, data: years });
  } catch (error) {
    logger.error('getAcademicYears error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const createAcademicYear = async (req, res) => {
  try {
    const { year_name, start_date, end_date, is_current } = req.body;
    if (!year_name || !start_date || !end_date) {
      return res.status(400).json({ success: false, error: 'year_name, start_date, and end_date are required' });
    }

    const year = await AcademicYear.create({
      school_id: req.school_id,
      year_name,
      start_date,
      end_date,
      is_current: is_current || false
    });

    return res.status(201).json({ success: true, message: 'Academic year created', data: year });
  } catch (error) {
    logger.error('createAcademicYear error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const updateAcademicYear = async (req, res) => {
  try {
    const year = await AcademicYear.findOne({ where: { academic_year_id: req.params.id, school_id: req.school_id } });
    if (!year) return res.status(404).json({ success: false, error: 'Academic year not found' });

    const allowed = ['year_name', 'start_date', 'end_date', 'is_current'];
    const updates = {};
    for (const f of allowed) { if (req.body[f] !== undefined) updates[f] = req.body[f]; }

    await year.update(updates);
    return res.json({ success: true, message: 'Academic year updated', data: year });
  } catch (error) {
    logger.error('updateAcademicYear error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

// ─── Notices (stub — no Notice model yet) ─────────────────────────

const getNotices = async (req, res) => {
  return res.json({ success: true, data: [] });
};

const createNotice = async (req, res) => {
  return res.status(501).json({ success: false, error: 'Notices module not yet implemented' });
};

const updateNotice = async (req, res) => {
  return res.status(501).json({ success: false, error: 'Notices module not yet implemented' });
};

const deleteNotice = async (req, res) => {
  return res.status(501).json({ success: false, error: 'Notices module not yet implemented' });
};

// ─── Fee Structures (stub — no FeeStructure model, only FeeInvoice) ──

const getFeeStructures = async (req, res) => {
  return res.json({ success: true, data: [] });
};

const createFeeStructure = async (req, res) => {
  return res.status(501).json({ success: false, error: 'Fee structures module not yet implemented' });
};

const updateFeeStructure = async (req, res) => {
  return res.status(501).json({ success: false, error: 'Fee structures module not yet implemented' });
};

const deleteFeeStructure = async (req, res) => {
  return res.status(501).json({ success: false, error: 'Fee structures module not yet implemented' });
};

module.exports = {
  getDashboard,
  getSchool,
  updateSchool,
  getTeachers,
  createTeacher,
  getTeacher,
  updateTeacher,
  deleteTeacher,
  getStudents,
  createStudent,
  getStudent,
  updateStudent,
  deleteStudent,
  getClasses,
  createClass,
  getClass,
  updateClass,
  deleteClass,
  getSections,
  createSection,
  updateSection,
  deleteSection,
  getAcademicYears,
  createAcademicYear,
  updateAcademicYear,
  getNotices,
  createNotice,
  updateNotice,
  deleteNotice,
  getFeeStructures,
  createFeeStructure,
  updateFeeStructure,
  deleteFeeStructure
};
